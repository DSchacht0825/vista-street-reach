import { timingSafeEqual } from 'crypto'
import { createAdminClient } from '@/lib/supabase/admin'

// GeoJSON feed of outreach encounters for the City of Vista's GIS (ArcGIS "Add layer from URL").
// Auth: ?key=<GIS_FEED_KEY> (ArcGIS URL layers can't send headers).
// Optional filters: ?start=YYYY-MM-DD&end=YYYY-MM-DD (inclusive, Pacific time).

export const dynamic = 'force-dynamic'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
}

function keyOk(given: string | null) {
  const expected = process.env.GIS_FEED_KEY
  if (!expected || !given) return false
  const a = Buffer.from(given)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

type EncounterRow = {
  id: string
  service_date: string
  latitude: number
  longitude: number
  outreach_location: string | null
  service_types: string[] | null
  placement_made: boolean | null
  placement_location: string | null
  placement_location_other: string | null
  persons: { client_id: string } | { client_id: string }[] | null
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

// Pacific-time midnight for a YYYY-MM-DD date, as an ISO timestamp.
function pacificMidnight(date: string) {
  const guess = new Date(`${date}T08:00:00Z`)
  const offset = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    timeZoneName: 'shortOffset',
  })
    .formatToParts(guess)
    .find(p => p.type === 'timeZoneName')!
    .value.replace('GMT', '') // e.g. "-8"
  const hours = -Number(offset || 0)
  return new Date(`${date}T${String(hours).padStart(2, '0')}:00:00Z`).toISOString()
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS })
}

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams
  if (!keyOk(params.get('key'))) {
    return Response.json({ error: 'Unauthorized' }, { status: 401, headers: CORS })
  }

  const start = params.get('start')
  const end = params.get('end')
  if ((start && !DATE_RE.test(start)) || (end && !DATE_RE.test(end))) {
    return Response.json({ error: 'start/end must be YYYY-MM-DD' }, { status: 400, headers: CORS })
  }

  const supabase = createAdminClient()
  const rows: EncounterRow[] = []
  const PAGE = 1000
  for (let from = 0; ; from += PAGE) {
    let q = supabase
      .from('encounters')
      .select(
        'id, service_date, latitude, longitude, outreach_location, service_types, placement_made, placement_location, placement_location_other, persons(client_id)'
      )
      .order('service_date', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + PAGE - 1)
    if (start) q = q.gte('service_date', pacificMidnight(start))
    if (end) {
      const next = new Date(`${end}T12:00:00Z`)
      next.setUTCDate(next.getUTCDate() + 1)
      q = q.lt('service_date', pacificMidnight(next.toISOString().slice(0, 10)))
    }
    const { data, error } = await q
    if (error) {
      return Response.json({ error: error.message }, { status: 500, headers: CORS })
    }
    rows.push(...((data ?? []) as unknown as EncounterRow[]))
    if (!data || data.length < PAGE) break
  }

  const features = rows
    .filter(e => Number.isFinite(e.latitude) && Number.isFinite(e.longitude) && (e.latitude !== 0 || e.longitude !== 0))
    .map(e => {
      const person = Array.isArray(e.persons) ? e.persons[0] : e.persons
      return {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [e.longitude, e.latitude] },
        properties: {
          encounter_id: e.id,
          client_id: person?.client_id ?? null,
          service_date: e.service_date,
          location: e.outreach_location ?? null,
          service_types: (e.service_types ?? []).join('; '),
          placement_made: !!e.placement_made,
          placement_location:
            e.placement_location === 'Other' && e.placement_location_other
              ? e.placement_location_other
              : e.placement_location ?? null,
        },
      }
    })

  return Response.json(
    { type: 'FeatureCollection', features },
    { headers: { ...CORS, 'Cache-Control': 'no-store' } }
  )
}
