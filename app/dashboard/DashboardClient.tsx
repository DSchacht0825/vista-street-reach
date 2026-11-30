'use client'

import { useEffect, useMemo, useState } from 'react'
import { computeDashboardStats } from '@/lib/dashboardStats'
import Link from 'next/link'
import { format } from 'date-fns'
import MetricsGrid from '@/components/MetricsGrid'
import EncounterHeatMap from '@/components/EncounterHeatMap'
import CustomReportBuilder from '@/components/CustomReportBuilder'
import ProgramExitsSection from '@/components/ProgramExitsSection'
import MonthlyFlowCard from '@/components/MonthlyFlowCard'
import ExportButton from '@/components/ExportButton'

interface Person {
  id: string
  client_id: string
  first_name: string
  last_name: string
  nickname?: string | null
  date_of_birth: string
  gender: string
  race: string
  ethnicity: string
  sexual_orientation?: string | null
  living_situation: string
  length_of_time_homeless?: string | null
  veteran_status: boolean
  chronic_homeless: boolean
  enrollment_date: string
  case_manager?: string | null
  referral_source?: string | null
  disability_status?: boolean
  disability_type?: string | null
  exit_date?: string | null
  exit_destination?: string | null
  exit_notes?: string | null
  phone_number?: string | null
  income_amount?: number | null
  how_came_to_vista?: string | null
  time_in_vista?: string | null
  preferred_language?: string | null
}

interface Encounter {
  id?: string
  service_date: string
  person_id: string
  outreach_location: string
  latitude: number
  longitude: number
  outreach_worker: string
  language_preference?: string | null
  co_occurring_mh_sud: boolean
  co_occurring_type?: string | null
  mat_referral: boolean
  mat_type?: string | null
  mat_provider?: string | null
  detox_referral: boolean
  detox_provider?: string | null
  fentanyl_test_strips_count?: number | null
  harm_reduction_education: boolean
  transportation_provided: boolean
  shower_trailer: boolean
  other_services?: string | null
  placement_made?: boolean
  placement_location?: string | null
  placement_location_other?: string | null
  refused_shelter?: boolean
  refused_services?: boolean
  shelter_unavailable?: boolean
  high_utilizer_contact?: boolean
  case_management_notes?: string | null
  support_services?: string[]
  service_types?: string[]
  placement_detox_name?: string | null
  naloxone_distributed?: boolean
}

interface StatusChange {
  id: string
  person_id: string
  change_type: 'exit' | 'return_to_active'
  change_date: string
  exit_destination?: string | null
  notes?: string | null
  created_by?: string | null
  created_at: string
}

interface Location {
  latitude: number
  longitude: number
  date: string
}

interface RecentPerson {
  id: string
  first_name: string
  last_name: string
  last_contact?: string | null
}

interface ExitedPerson {
  id: string
  first_name: string
  last_name: string
  exit_date?: string | null
  exit_destination?: string | null
}

interface DashboardClientProps {
  initialStartDate: string
  initialEndDate: string
  dateRangeText: string
  metrics: {
    unduplicatedIndividuals: number
    totalInteractions: number
    totalEncounters: number
    matDetoxReferrals: number
    coOccurringConditions: number
    fentanylTestStrips: number
    transportationProvided: number
    exitsFromHomelessness: number
    naloxoneDistributed: number
    placementsMade: number
    showerTrailer: number
    harmReduction: number
    caseManagement: number
    refusedShelter: number
    refusedServices: number
    shelterUnavailable: number
    highUtilizerEncounters: number
    highUtilizerPeople: number
    // Support services
    birthCertificate: number
    ssCard: number
    foodStamps: number
    mediCal: number
    foodProvided: number
    phoneAssistance: number
    // Placement breakdown
    bridgeHousing: number
    familyReunification: number
    detoxPlacements: number
  }
  demographics: {
    byGender: Record<string, number>
    byRace: Record<string, number>
    byEthnicity: Record<string, number>
    byLanguage: Record<string, number>
    veterans: number
    chronicallyHomeless: number
    withPhone: number
    withIncome: number
    totalIncome: number
  }
  serviceTypes: {
    caseManagement: number
    harmReduction: number
    matReferrals: number
    detoxReferrals: number
    naloxone: number
    transportation: number
    showerTrailer: number
  }
  serviceTypeBreakdown: Record<string, number>
  matByProvider: Record<string, number>
  detoxByProvider: Record<string, number>
  placementsByLocation: Record<string, number>
  detoxPlacementDetails: Record<string, number>
  howCameToVistaBreakdown: Record<string, number>
  timeInVistaBreakdown: Record<string, number>
  locations: Location[]
  allPersons: Person[]
  allEncounters: Encounter[]
  filteredPersons: Person[]
  filteredEncounters: Encounter[]
  statusChanges: StatusChange[]
  activeClients: number
  inactiveClients: number
  fellOffClients: number
  exitedClients: number
  totalContacts: number
  recentlyContacted: RecentPerson[]
  personsWithExits: ExitedPerson[]
}

type DashboardView = Pick<
  DashboardClientProps,
  | 'dateRangeText'
  | 'metrics'
  | 'demographics'
  | 'serviceTypes'
  | 'serviceTypeBreakdown'
  | 'matByProvider'
  | 'detoxByProvider'
  | 'placementsByLocation'
  | 'detoxPlacementDetails'
  | 'howCameToVistaBreakdown'
  | 'timeInVistaBreakdown'
  | 'locations'
  | 'filteredPersons'
  | 'filteredEncounters'
  | 'personsWithExits'
>

export default function DashboardClient({
  initialStartDate,
  initialEndDate,
  dateRangeText: serverDateRangeText,
  metrics: serverMetrics,
  demographics: serverDemographics,
  serviceTypes: serverServiceTypes,
  serviceTypeBreakdown: serverServiceTypeBreakdown,
  matByProvider: serverMatByProvider,
  detoxByProvider: serverDetoxByProvider,
  placementsByLocation: serverPlacementsByLocation,
  detoxPlacementDetails: serverDetoxPlacementDetails,
  howCameToVistaBreakdown: serverHowCameToVistaBreakdown,
  timeInVistaBreakdown: serverTimeInVistaBreakdown,
  locations: serverLocations,
  allPersons,
  allEncounters,
  filteredPersons: serverFilteredPersons,
  filteredEncounters: serverFilteredEncounters,
  statusChanges,
  activeClients,
  inactiveClients,
  fellOffClients,
  exitedClients,
  totalContacts,
  recentlyContacted,
  personsWithExits: serverPersonsWithExits,
}: DashboardClientProps) {
  const [startDate, setStartDate] = useState(initialStartDate)
  const [endDate, setEndDate] = useState(initialEndDate)
  const [appliedStart, setAppliedStart] = useState(initialStartDate)
  const [appliedEnd, setAppliedEnd] = useState(initialEndDate)
  const [showReportBuilder, setShowReportBuilder] = useState(false)
  const [filterError, setFilterError] = useState('')

  // If the server hands us a different range (full page load / navigation), follow it
  useEffect(() => {
    setStartDate(initialStartDate)
    setEndDate(initialEndDate)
    setAppliedStart(initialStartDate)
    setAppliedEnd(initialEndDate)
  }, [initialStartDate, initialEndDate])

  // The date filter is computed here in the browser from the full data set,
  // so changing the range updates every number instantly with no server round trip.
  const view: DashboardView = useMemo(() => {
    if (appliedStart === initialStartDate && appliedEnd === initialEndDate) {
      return {
        dateRangeText: serverDateRangeText,
        metrics: serverMetrics,
        demographics: serverDemographics,
        serviceTypes: serverServiceTypes,
        serviceTypeBreakdown: serverServiceTypeBreakdown,
        matByProvider: serverMatByProvider,
        detoxByProvider: serverDetoxByProvider,
        placementsByLocation: serverPlacementsByLocation,
        detoxPlacementDetails: serverDetoxPlacementDetails,
        howCameToVistaBreakdown: serverHowCameToVistaBreakdown,
        timeInVistaBreakdown: serverTimeInVistaBreakdown,
        locations: serverLocations,
        filteredPersons: serverFilteredPersons,
        filteredEncounters: serverFilteredEncounters,
        personsWithExits: serverPersonsWithExits,
      }
    }
    return computeDashboardStats(allPersons, allEncounters, appliedStart, appliedEnd)
  }, [
    appliedStart, appliedEnd, initialStartDate, initialEndDate, allPersons, allEncounters,
    serverDateRangeText, serverMetrics, serverDemographics, serverServiceTypes,
    serverServiceTypeBreakdown, serverMatByProvider, serverDetoxByProvider,
    serverPlacementsByLocation, serverDetoxPlacementDetails, serverHowCameToVistaBreakdown,
    serverTimeInVistaBreakdown, serverLocations, serverFilteredPersons,
    serverFilteredEncounters, serverPersonsWithExits,
  ])
  const {
    dateRangeText,
    metrics,
    demographics,
    serviceTypes,
    serviceTypeBreakdown,
    matByProvider,
    detoxByProvider,
    placementsByLocation,
    detoxPlacementDetails,
    howCameToVistaBreakdown,
    timeInVistaBreakdown,
    locations,
    filteredPersons,
    filteredEncounters,
    personsWithExits,
  } = view

  // Keep the address bar shareable/refreshable without triggering a server fetch
  const updateUrl = (start: string, end: string) => {
    const params = new URLSearchParams()
    if (start) params.set('start_date', start)
    if (end) params.set('end_date', end)
    const query = params.toString()
    try {
      window.history.replaceState(window.history.state, '', query ? `/dashboard?${query}` : '/dashboard')
    } catch {
      // URL update is cosmetic; the filter has already been applied
    }
  }

  const handleApplyFilter = () => {
    if (startDate && endDate && startDate > endDate) {
      setFilterError('Start date must be on or before the end date.')
      return
    }
    setFilterError('')
    setAppliedStart(startDate)
    setAppliedEnd(endDate)
    updateUrl(startDate, endDate)
  }

  const handleClearFilter = () => {
    setStartDate('')
    setEndDate('')
    setFilterError('')
    setAppliedStart('')
    setAppliedEnd('')
    updateUrl('', '')
  }

  const avgContacts = allPersons.length > 0
    ? Math.round(totalContacts / allPersons.length * 10) / 10
    : 0

  return (
    <>
      {/* Date Range Filter */}
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              End Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          <button
            onClick={handleApplyFilter}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
          >
            Apply Filter
          </button>
          {(appliedStart || appliedEnd) && (
            <button
              onClick={handleClearFilter}
              className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors font-medium"
            >
              Clear
            </button>
          )}
        </div>
        {filterError && (
          <p className="mt-3 text-sm text-red-600 font-medium">{filterError}</p>
        )}
        {dateRangeText && (
          <p className="mt-3 text-sm text-blue-600 font-medium">{dateRangeText}</p>
        )}
      </div>

      {/* Quick Summary Cards */}
      <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-lg shadow-lg p-6 mb-6 border-2 border-blue-200">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center">
            <svg
              className="w-6 h-6 text-blue-600 mr-2"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
            <h3 className="text-xl font-bold text-gray-900">
              Quick Summary
            </h3>
          </div>
          <ExportButton
            persons={filteredPersons}
            encounters={filteredEncounters}
            dateRange={dateRangeText || 'All Time'}
          />
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <div className="bg-white rounded-lg p-4 shadow text-center border-2 border-green-500">
            <p className="text-3xl font-bold text-green-700">{activeClients}</p>
            <p className="text-sm font-semibold text-green-800 mt-1">Active By-Name List</p>
            <p className="text-xs text-gray-500">Contacted in last 90 days</p>
          </div>

          <div className="bg-white rounded-lg p-4 shadow text-center">
            <p className="text-3xl font-bold text-blue-600">{metrics.unduplicatedIndividuals}</p>
            <p className="text-sm text-gray-600 mt-1">Clients Served</p>
            <p className="text-xs text-gray-500">In date range</p>
          </div>

          <div className="bg-white rounded-lg p-4 shadow text-center">
            <p className="text-3xl font-bold text-green-600">{metrics.totalInteractions}</p>
            <p className="text-sm text-gray-600 mt-1">Service Interactions</p>
            <p className="text-xs text-gray-500">Across {metrics.totalEncounters} encounters</p>
          </div>

          <div className="bg-white rounded-lg p-4 shadow text-center">
            <p className="text-3xl font-bold text-teal-600">{metrics.exitsFromHomelessness}</p>
            <p className="text-sm text-gray-600 mt-1">Program Exits</p>
            <p className="text-xs text-gray-500">Clients exited from program</p>
          </div>

          <div className="bg-white rounded-lg p-4 shadow text-center">
            <p className="text-3xl font-bold text-purple-600">{metrics.placementsMade}</p>
            <p className="text-sm text-gray-600 mt-1">Placements Made</p>
            <p className="text-xs text-gray-500">Housing placements</p>
          </div>

          <div className="bg-white rounded-lg p-4 shadow text-center">
            <p className="text-3xl font-bold text-indigo-600">{metrics.transportationProvided}</p>
            <p className="text-sm text-gray-600 mt-1">Transportation</p>
            <p className="text-xs text-gray-500">Rides provided</p>
          </div>

          <div className="bg-white rounded-lg p-4 shadow text-center">
            <p className="text-3xl font-bold text-orange-600">{metrics.matDetoxReferrals}</p>
            <p className="text-sm text-gray-600 mt-1">Total Referrals</p>
            <p className="text-xs text-gray-500">MAT & Detox combined</p>
          </div>
        </div>

        {/* Shelter Status Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
          <div className="bg-white rounded-lg p-4 shadow text-center border-l-4 border-gray-700">
            <p className="text-3xl font-bold text-gray-700">{metrics.refusedServices}</p>
            <p className="text-sm text-gray-600 mt-1">Refused Services</p>
            <p className="text-xs text-gray-500">Client refused all help</p>
          </div>

          <div className="bg-white rounded-lg p-4 shadow text-center border-l-4 border-red-500">
            <p className="text-3xl font-bold text-red-600">{metrics.refusedShelter}</p>
            <p className="text-sm text-gray-600 mt-1">Refused Shelter</p>
            <p className="text-xs text-gray-500">Declined placement only</p>
          </div>

          <div className="bg-white rounded-lg p-4 shadow text-center border-l-4 border-orange-500">
            <p className="text-3xl font-bold text-orange-600">{metrics.shelterUnavailable}</p>
            <p className="text-sm text-gray-600 mt-1">Shelter Unavailable</p>
            <p className="text-xs text-gray-500">No beds available</p>
          </div>

          <div className="bg-white rounded-lg p-4 shadow text-center border-l-4 border-purple-500">
            <p className="text-3xl font-bold text-purple-600">{demographics.chronicallyHomeless}</p>
            <p className="text-sm text-gray-600 mt-1">Chronic Homeless</p>
            <p className="text-xs text-gray-500">From client records</p>
          </div>
        </div>

        {/* High Utilizer Row */}
        <div className="grid grid-cols-2 gap-4 mt-4">
          <div className="bg-white rounded-lg p-4 shadow text-center border-l-4 border-yellow-500">
            <p className="text-3xl font-bold text-yellow-600">{metrics.highUtilizerPeople}</p>
            <p className="text-sm text-gray-600 mt-1">High Utilizer People</p>
            <p className="text-xs text-gray-500">Unique individuals</p>
          </div>

          <div className="bg-white rounded-lg p-4 shadow text-center border-l-4 border-yellow-300">
            <p className="text-3xl font-bold text-yellow-500">{metrics.highUtilizerEncounters}</p>
            <p className="text-sm text-gray-600 mt-1">High Utilizer Encounters</p>
            <p className="text-xs text-gray-500">Total interactions</p>
          </div>
        </div>

        {/* Support Services Row */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mt-4">
          <div className="bg-white rounded-lg p-4 shadow text-center border-l-4 border-blue-500">
            <p className="text-3xl font-bold text-blue-600">{metrics.birthCertificate}</p>
            <p className="text-sm text-gray-600 mt-1">Birth Certificate</p>
            <p className="text-xs text-gray-500">Assistance provided</p>
          </div>

          <div className="bg-white rounded-lg p-4 shadow text-center border-l-4 border-indigo-500">
            <p className="text-3xl font-bold text-indigo-600">{metrics.ssCard}</p>
            <p className="text-sm text-gray-600 mt-1">Social Security Card</p>
            <p className="text-xs text-gray-500">Assistance provided</p>
          </div>

          <div className="bg-white rounded-lg p-4 shadow text-center border-l-4 border-green-500">
            <p className="text-3xl font-bold text-green-600">{metrics.foodStamps}</p>
            <p className="text-sm text-gray-600 mt-1">CalFresh/Food Stamps</p>
            <p className="text-xs text-gray-500">Enrollment help</p>
          </div>

          <div className="bg-white rounded-lg p-4 shadow text-center border-l-4 border-teal-500">
            <p className="text-3xl font-bold text-teal-600">{metrics.mediCal}</p>
            <p className="text-sm text-gray-600 mt-1">Medi-Cal</p>
            <p className="text-xs text-gray-500">Enrollment help</p>
          </div>

          <div className="bg-white rounded-lg p-4 shadow text-center border-l-4 border-amber-500">
            <p className="text-3xl font-bold text-amber-600">{metrics.foodProvided}</p>
            <p className="text-sm text-gray-600 mt-1">Food/Meals</p>
            <p className="text-xs text-gray-500">Provided to clients</p>
          </div>

          <div className="bg-white rounded-lg p-4 shadow text-center border-l-4 border-cyan-500">
            <p className="text-3xl font-bold text-cyan-600">{metrics.phoneAssistance}</p>
            <p className="text-sm text-gray-600 mt-1">Phone Assistance</p>
            <p className="text-xs text-gray-500">Phone help provided</p>
          </div>
        </div>

        {/* Special Placements Row */}
        {(metrics.bridgeHousing > 0 || metrics.familyReunification > 0 || metrics.detoxPlacements > 0) && (
          <div className="grid grid-cols-3 gap-4 mt-4">
            <div className="bg-white rounded-lg p-4 shadow text-center border-l-4 border-purple-500">
              <p className="text-3xl font-bold text-purple-600">{metrics.bridgeHousing}</p>
              <p className="text-sm text-gray-600 mt-1">Bridge Housing</p>
              <p className="text-xs text-gray-500">Transitional placements</p>
            </div>

            <div className="bg-white rounded-lg p-4 shadow text-center border-l-4 border-pink-500">
              <p className="text-3xl font-bold text-pink-600">{metrics.familyReunification}</p>
              <p className="text-sm text-gray-600 mt-1">Family Reunification</p>
              <p className="text-xs text-gray-500">Reconnected with family</p>
            </div>

            <div className="bg-white rounded-lg p-4 shadow text-center border-l-4 border-teal-500">
              <p className="text-3xl font-bold text-teal-600">{metrics.detoxPlacements}</p>
              <p className="text-sm text-gray-600 mt-1">Detox Placements</p>
              <p className="text-xs text-gray-500">Treatment facilities</p>
            </div>
          </div>
        )}

        {/* Detox Placement Details */}
        {Object.keys(detoxPlacementDetails).length > 0 && (
          <div className="bg-white rounded-lg shadow p-4 mt-4">
            <h4 className="text-md font-semibold mb-3 text-teal-700">Detox Placements by Facility</h4>
            <div className="space-y-2">
              {Object.entries(detoxPlacementDetails)
                .sort(([, a], [, b]) => b - a)
                .map(([facility, count]) => (
                  <div key={facility} className="flex justify-between items-center bg-teal-50 px-3 py-2 rounded">
                    <span className="text-gray-700">{facility}</span>
                    <span className="font-semibold text-teal-600">{count}</span>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* By-Name List Monthly Flow */}
      <MonthlyFlowCard allPersons={allPersons} allEncounters={allEncounters} statusChanges={statusChanges} />

      {/* Referral Breakdown */}
      {(Object.keys(matByProvider).length > 0 || Object.keys(detoxByProvider).length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold mb-4 text-purple-700">MAT Referrals by Provider</h3>
            {Object.keys(matByProvider).length > 0 ? (
              <div className="space-y-2">
                {Object.entries(matByProvider)
                  .sort(([, a], [, b]) => b - a)
                  .map(([provider, count]) => (
                    <div key={provider} className="flex justify-between items-center bg-purple-50 px-3 py-2 rounded">
                      <span className="text-gray-700">{provider}</span>
                      <span className="font-semibold text-purple-600">{count}</span>
                    </div>
                  ))}
              </div>
            ) : (
              <p className="text-gray-500 italic">No MAT referrals in this period</p>
            )}
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold mb-4 text-red-700">Detox Referrals by Provider</h3>
            {Object.keys(detoxByProvider).length > 0 ? (
              <div className="space-y-2">
                {Object.entries(detoxByProvider)
                  .sort(([, a], [, b]) => b - a)
                  .map(([provider, count]) => (
                    <div key={provider} className="flex justify-between items-center bg-red-50 px-3 py-2 rounded">
                      <span className="text-gray-700">{provider}</span>
                      <span className="font-semibold text-red-600">{count}</span>
                    </div>
                  ))}
              </div>
            ) : (
              <p className="text-gray-500 italic">No detox referrals in this period</p>
            )}
          </div>
        </div>
      )}

      {/* Placements by Location */}
      {Object.keys(placementsByLocation).length > 0 && (
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <div className="flex items-center mb-4">
            <svg className="w-6 h-6 text-green-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
            <h3 className="text-lg font-semibold text-gray-900">Placements by Location</h3>
            <span className="ml-3 text-2xl font-bold text-green-600">
              {metrics.placementsMade} total placements
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {Object.entries(placementsByLocation)
              .sort(([, a], [, b]) => b - a)
              .map(([location, count]) => (
                <div key={location} className="bg-green-50 px-4 py-3 rounded-lg">
                  <span className="text-gray-700">{location}</span>
                  <span className="float-right font-bold text-green-600">{count}</span>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* How Came to Vista Breakdown */}
      {Object.keys(howCameToVistaBreakdown).length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center mb-4">
              <svg className="w-6 h-6 text-indigo-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <h3 className="text-lg font-semibold text-gray-900">How Clients Came to Vista</h3>
            </div>
            <div className="space-y-2">
              {Object.entries(howCameToVistaBreakdown)
                .sort(([, a], [, b]) => b - a)
                .map(([source, count]) => (
                  <div key={source} className="flex justify-between items-center bg-indigo-50 px-4 py-3 rounded-lg">
                    <span className="text-gray-700">{source}</span>
                    <span className="font-bold text-indigo-600">{count}</span>
                  </div>
                ))}
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center mb-4">
              <svg className="w-6 h-6 text-purple-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h3 className="text-lg font-semibold text-gray-900">How Long in Vista</h3>
            </div>
            <div className="space-y-2">
              {Object.entries(timeInVistaBreakdown)
                .sort(([, a], [, b]) => b - a)
                .map(([time, count]) => (
                  <div key={time} className="flex justify-between items-center bg-purple-50 px-4 py-3 rounded-lg">
                    <span className="text-gray-700">{time}</span>
                    <span className="font-bold text-purple-600">{count}</span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Clickable Metrics Grid */}
      <div className="mb-6">
        <h3 className="text-xl font-bold text-gray-900 mb-4">Detailed Metrics</h3>
        <MetricsGrid
          metrics={metrics}
          persons={filteredPersons}
          encounters={filteredEncounters}
          demographics={demographics}
        />
      </div>

      {/* Service Interaction Types */}
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <h3 className="text-lg font-semibold mb-4">Service Interaction Types</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
          <div className="text-center p-4 bg-blue-50 rounded-lg">
            <p className="text-2xl font-bold text-blue-600">{serviceTypes.caseManagement}</p>
            <p className="text-sm text-gray-600 mt-1">Case Management</p>
          </div>
          <div className="text-center p-4 bg-green-50 rounded-lg">
            <p className="text-2xl font-bold text-green-600">{serviceTypes.harmReduction}</p>
            <p className="text-sm text-gray-600 mt-1">Harm Reduction</p>
          </div>
          <div className="text-center p-4 bg-purple-50 rounded-lg">
            <p className="text-2xl font-bold text-purple-600">{serviceTypes.matReferrals}</p>
            <p className="text-sm text-gray-600 mt-1">MAT Referrals</p>
          </div>
          <div className="text-center p-4 bg-red-50 rounded-lg">
            <p className="text-2xl font-bold text-red-600">{serviceTypes.detoxReferrals}</p>
            <p className="text-sm text-gray-600 mt-1">Detox Referrals</p>
          </div>
          <div className="text-center p-4 bg-orange-50 rounded-lg">
            <p className="text-2xl font-bold text-orange-600">{serviceTypes.naloxone}</p>
            <p className="text-sm text-gray-600 mt-1">Naloxone</p>
          </div>
          <div className="text-center p-4 bg-indigo-50 rounded-lg">
            <p className="text-2xl font-bold text-indigo-600">{serviceTypes.transportation}</p>
            <p className="text-sm text-gray-600 mt-1">Transportation</p>
          </div>
          <div className="text-center p-4 bg-teal-50 rounded-lg">
            <p className="text-2xl font-bold text-teal-600">{serviceTypes.showerTrailer}</p>
            <p className="text-sm text-gray-600 mt-1">Shower Trailer</p>
          </div>
        </div>

        {/* Interaction Types Breakdown (from service_types multi-select) */}
        {Object.keys(serviceTypeBreakdown).length > 0 && (
          <div className="mt-6 pt-6 border-t border-gray-200">
            <h4 className="text-md font-semibold mb-4 text-indigo-700 flex items-center">
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
              </svg>
              Interaction Types per Encounter
            </h4>
            <p className="text-sm text-gray-500 mb-1">
              A single interaction can carry more than one type (e.g. a case management
              visit that also included transportation), so the counts below add up to more
              than the total encounter count.
            </p>
            <p className="text-sm text-gray-500 mb-4">
              What does reconcile to {metrics.totalEncounters.toLocaleString()} total encounters:{' '}
              <span className="font-medium text-gray-700">
                {(metrics.totalEncounters - (serviceTypeBreakdown['Not categorized'] || 0)).toLocaleString()}
              </span>{' '}
              have at least one type recorded, and{' '}
              <span className="font-medium text-gray-700">
                {(serviceTypeBreakdown['Not categorized'] || 0).toLocaleString()}
              </span>{' '}
              are &quot;Not categorized.&quot;
            </p>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {Object.entries(serviceTypeBreakdown)
                .sort(([, a], [, b]) => b - a)
                .map(([type, count]) => (
                  <div
                    key={type}
                    className={`px-4 py-3 rounded-lg ${type === 'Not categorized' ? 'bg-gray-100' : 'bg-indigo-50'}`}
                  >
                    <span className="text-gray-700 text-sm">{type}</span>
                    <span className={`float-right font-bold ${type === 'Not categorized' ? 'text-gray-500' : 'text-indigo-600'}`}>
                      {count}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* Program Exits Section */}
      <ProgramExitsSection persons={filteredPersons} />

      {/* Demographics Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 mb-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-4">Gender Distribution</h3>
          <dl className="space-y-2">
            {Object.entries(demographics.byGender)
              .sort(([, a], [, b]) => b - a)
              .map(([gender, count]) => (
                <div key={gender} className="flex justify-between items-center">
                  <dt className="text-gray-600">{gender}</dt>
                  <dd className="font-medium">
                    {count}{' '}
                    <span className="text-gray-400 text-sm">
                      ({Math.round((count / filteredPersons.length) * 100)}%)
                    </span>
                  </dd>
                </div>
              ))}
          </dl>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-4">Race Distribution</h3>
          <dl className="space-y-2">
            {Object.entries(demographics.byRace)
              .sort(([, a], [, b]) => b - a)
              .slice(0, 8)
              .map(([race, count]) => (
                <div key={race} className="flex justify-between items-center">
                  <dt className="text-gray-600">{race}</dt>
                  <dd className="font-medium">
                    {count}{' '}
                    <span className="text-gray-400 text-sm">
                      ({Math.round((count / filteredPersons.length) * 100)}%)
                    </span>
                  </dd>
                </div>
              ))}
          </dl>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-4">Preferred Language</h3>
          <dl className="space-y-2">
            {Object.entries(demographics.byLanguage)
              .sort(([, a], [, b]) => b - a)
              .map(([language, count]) => (
                <div key={language} className="flex justify-between items-center">
                  <dt className={language === 'Not specified' ? 'text-gray-400' : 'text-gray-600'}>{language}</dt>
                  <dd className="font-medium">
                    {count}{' '}
                    <span className="text-gray-400 text-sm">
                      ({Math.round((count / filteredPersons.length) * 100)}%)
                    </span>
                  </dd>
                </div>
              ))}
          </dl>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-4">Special Populations</h3>
          <dl className="space-y-3">
            <div className="flex justify-between items-center bg-blue-50 px-4 py-3 rounded-lg">
              <dt className="text-gray-700 font-medium">Veterans</dt>
              <dd className="font-bold text-blue-600 text-xl">{demographics.veterans}</dd>
            </div>
            <div className="flex justify-between items-center bg-red-50 px-4 py-3 rounded-lg">
              <dt className="text-gray-700 font-medium">Chronically Homeless</dt>
              <dd className="font-bold text-red-600 text-xl">{demographics.chronicallyHomeless}</dd>
            </div>
            <div className="flex justify-between items-center bg-emerald-50 px-4 py-3 rounded-lg">
              <dt className="text-gray-700 font-medium">With Phone Number</dt>
              <dd className="font-bold text-emerald-600 text-xl">{demographics.withPhone}</dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Contact Activity & Client Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-4">Client Status Overview</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center p-4 bg-green-50 rounded-lg">
              <p className="text-2xl font-bold text-green-600">{activeClients}</p>
              <p className="text-sm text-gray-600 mt-1">Active</p>
              <p className="text-xs text-gray-500">Last 90 days</p>
            </div>
            <div className="text-center p-4 bg-red-50 rounded-lg border-2 border-red-200">
              <p className="text-2xl font-bold text-red-600">{fellOffClients}</p>
              <p className="text-sm text-gray-600 mt-1">Fell Off</p>
              <p className="text-xs text-gray-500">Last 90 days</p>
            </div>
            <div className="text-center p-4 bg-orange-50 rounded-lg">
              <p className="text-2xl font-bold text-orange-600">{inactiveClients}</p>
              <p className="text-sm text-gray-600 mt-1">Inactive</p>
              <p className="text-xs text-gray-500">90+ days total</p>
            </div>
            <div className="text-center p-4 bg-teal-50 rounded-lg">
              <p className="text-2xl font-bold text-teal-600">{exitedClients}</p>
              <p className="text-sm text-gray-600 mt-1">Exited</p>
              <p className="text-xs text-gray-500">Program exits</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-4">Contact Activity</h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="text-center p-4 bg-blue-50 rounded-lg">
              <p className="text-2xl font-bold text-blue-600">{totalContacts.toLocaleString()}</p>
              <p className="text-sm text-gray-600 mt-1">Total Contacts</p>
            </div>
            <div className="text-center p-4 bg-indigo-50 rounded-lg">
              <p className="text-2xl font-bold text-indigo-600">{avgContacts}</p>
              <p className="text-sm text-gray-600 mt-1">Avg per Client</p>
            </div>
          </div>
        </div>
      </div>

      {/* Heat Map */}
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <h3 className="text-lg font-semibold mb-4">
          Service Interaction Heat Map
          {dateRangeText && <span className="text-sm font-normal text-gray-500 ml-2">({locations.length} locations)</span>}
        </h3>
        <EncounterHeatMap key={`map-${appliedStart}-${appliedEnd}`} locations={locations} />
      </div>

      {/* Recently Contacted & Program Exits Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center">
            <span className="w-3 h-3 bg-green-500 rounded-full mr-2"></span>
            Recently Contacted Clients
            <span className="ml-2 text-sm font-normal text-gray-500">
              ({recentlyContacted.length})
            </span>
          </h3>
          <div className="max-h-64 overflow-y-auto">
            {recentlyContacted.length > 0 ? (
              <ul className="space-y-2">
                {recentlyContacted
                  .sort((a, b) => {
                    if (!a.last_contact) return 1
                    if (!b.last_contact) return -1
                    return new Date(b.last_contact).getTime() - new Date(a.last_contact).getTime()
                  })
                  .slice(0, 10)
                  .map((person) => (
                    <li key={person.id} className="flex justify-between items-center py-2 border-b border-gray-100">
                      <Link href={`/client/${person.id}`} className="text-blue-600 hover:underline">
                        {person.first_name} {person.last_name}
                      </Link>
                      <span className="text-sm text-gray-500">
                        {person.last_contact && format(new Date(person.last_contact), 'MMM dd')}
                      </span>
                    </li>
                  ))}
              </ul>
            ) : (
              <p className="text-gray-500 italic">No recent contacts</p>
            )}
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center">
            <span className="w-3 h-3 bg-teal-500 rounded-full mr-2"></span>
            Recent Program Exits
            <span className="ml-2 text-sm font-normal text-gray-500">
              ({personsWithExits.length})
            </span>
          </h3>
          <div className="max-h-64 overflow-y-auto">
            {personsWithExits.length > 0 ? (
              <ul className="space-y-2">
                {personsWithExits
                  .sort((a, b) => {
                    if (!a.exit_date) return 1
                    if (!b.exit_date) return -1
                    return new Date(b.exit_date).getTime() - new Date(a.exit_date).getTime()
                  })
                  .slice(0, 10)
                  .map((person) => (
                    <li key={person.id} className="flex justify-between items-center py-2 border-b border-gray-100">
                      <div>
                        <Link href={`/client/${person.id}`} className="text-blue-600 hover:underline">
                          {person.first_name} {person.last_name}
                        </Link>
                        {person.exit_destination && (
                          <p className="text-xs text-gray-500">{person.exit_destination}</p>
                        )}
                      </div>
                      <span className="text-sm text-gray-500">
                        {person.exit_date && format(new Date(person.exit_date), 'MMM dd')}
                      </span>
                    </li>
                  ))}
              </ul>
            ) : (
              <p className="text-gray-500 italic">No program exits in this period</p>
            )}
          </div>
        </div>
      </div>

      {/* Custom Report Builder Toggle */}
      <div className="bg-gradient-to-br from-indigo-50 to-purple-50 rounded-lg shadow-lg p-6 mb-6 border-2 border-indigo-200">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center">
            <svg
              className="w-6 h-6 text-indigo-600 mr-2"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
            <h3 className="text-xl font-bold text-gray-900">Custom Report Builder</h3>
          </div>
          <button
            onClick={() => setShowReportBuilder(!showReportBuilder)}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium"
          >
            {showReportBuilder ? 'Hide Report Builder' : 'Open Report Builder'}
          </button>
        </div>

        {showReportBuilder && (
          <CustomReportBuilder
            persons={allPersons}
            encounters={allEncounters}
            statusChanges={statusChanges}
          />
        )}
      </div>
    </>
  )
}
