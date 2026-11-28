'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { getHospitalDeliveryRequests } from '@/app/actions/hospital-delivery-tracking'
import { getDonationHistory, scheduleDonationAppointment } from '@/app/actions/donor-donations'
import { getNetworkInventoryAvailability } from '@/app/actions/blood-inventory'
import { getBloodAlertsAnalyticsData, toggleBloodBankAlertAction } from '@/app/actions/blood-alerts-analytics'
import DashboardOverviewCharts from '@/components/dashboard-overview-charts'
import {
  Activity, ArrowRight, ArrowUpRight, CalendarDays, Check, Clock3, Droplets,
  Heart, Hospital, MapPin, PackageCheck, Plus, ShieldCheck, Truck, UsersRound,
} from 'lucide-react'

type Profile = 'donor' | 'hospital' | 'bloodBank'

export default function DashboardOverview({
  profile,
  name,
  onNavigate,
}: {
  profile: Profile
  name: string
  onNavigate: (section: string) => void
}) {
  if (profile === 'donor') return <DonorOverview name={name} onNavigate={onNavigate} />
  if (profile === 'hospital') return <HospitalOverview name={name} onNavigate={onNavigate} />
  return <BloodBankOverview name={name} onNavigate={onNavigate} />
}

function OverviewHeader({
  eyebrow,
  title,
  detail,
  icon: Icon,
}: {
  eyebrow: string
  title: string
  detail: string
  icon: typeof Heart
}) {
  return (
    <header className="dash-overview-header">
      <div>
        <p className="dash-eyebrow">
          <span />
          {eyebrow}
        </p>
        <h1>{title}</h1>
        <p>{detail}</p>
      </div>
      <span className="dash-header-icon">
        <Icon aria-hidden="true" />
      </span>
    </header>
  )
}

function Metric({
  label,
  value,
  detail,
  icon: Icon,
  tone = '',
}: {
  label: string
  value: string
  detail: string
  icon: typeof Heart
  tone?: string
}) {
  return (
    <article className="dash-overview-metric">
      <span className={`dash-metric-icon ${tone}`}>
        <Icon aria-hidden="true" />
      </span>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{detail}</small>
      </div>
    </article>
  )
}

function DonorOverview({ name, onNavigate }: { name: string; onNavigate: (section: string) => void }) {
  const { data: history, mutate } = useSWR('donor-donations', getDonationHistory)
  const [bookingBusy, setBookingBusy] = useState(false)
  const [bookingNote, setBookingNote] = useState('')
  const [impactOpen, setImpactOpen] = useState(false)

  const completedCount = history?.totalCompleted ?? 0
  const livesImpacted = history?.livesImpactedEstimate ?? completedCount * 3
  const upcoming = history?.upcomingAppointment ?? null
  const nextEligibleLabel = history?.nextEligibleDate
    ? new Date(history.nextEligibleDate) <= new Date()
      ? 'Eligible now'
      : new Date(history.nextEligibleDate).toLocaleDateString('en-US', { month: 'short', day: '2-digit' })
    : 'Eligible now'

  const handlePlanVisit = async () => {
    setBookingBusy(true)
    setBookingNote('')
    try {
      const nextWeek = new Date(Date.now() + 7 * 86_400_000)
      nextWeek.setHours(10, 30, 0, 0)
      const result = await scheduleDonationAppointment({
        centerName: 'Evergreen Community Blood Center',
        donationType: 'Whole blood',
        donationDate: nextWeek.toISOString(),
        notes: 'Booked from Donor Overview',
      })
      if (!result.ok) {
        setBookingNote(result.message)
        return
      }
      await mutate()
      setBookingNote('Appointment scheduled and saved.')
    } catch {
      setBookingNote('Could not schedule appointment.')
    } finally {
      setBookingBusy(false)
    }
  }

  return (
    <section className="dash-overview donor-overview" aria-label="Donor dashboard overview">
      <OverviewHeader
        eyebrow="YOUR DONOR DASHBOARD"
        title={`Good morning, ${(history?.profile?.name ?? name).split(' ')[0]}`}
        detail="A small act can make an extraordinary difference. Here’s your donor journey at a glance."
        icon={Heart}
      />
      <div className="dash-sample-note">
        Connected to PostgreSQL <span>•</span> Eligibility and donation timing are confirmed by your donation center.
      </div>
      <div className="dash-metric-grid">
        <Metric
          label="Donations made"
          value={String(completedCount)}
          detail={`You’ve helped up to ${livesImpacted} people`}
          icon={Droplets}
          tone="red"
        />
        <Metric label="Next eligible date" value={nextEligibleLabel} detail="Confirm with your center" icon={CalendarDays} />
        <Metric
          label="Donor status"
          value={history?.profile?.availability === 'unavailable' ? 'Paused' : 'Active'}
          detail="Profile synced with database"
          icon={ShieldCheck}
          tone="green"
        />
      </div>
      <DashboardOverviewCharts profile="donor" />
      <div className="dash-feature-grid donor-feature-grid">
        <section className="dash-overview-card donor-appointment">
          <div className="dash-card-topline">
            <span className="dash-card-icon">
              <CalendarDays />
            </span>
            <span className="dash-status-pill">{upcoming ? 'SCHEDULED' : 'UP NEXT'}</span>
          </div>
          <p className="dash-card-eyebrow">YOUR NEXT VISIT</p>
          <h2>{upcoming ? 'Upcoming visit scheduled' : 'Make your next donation count'}</h2>
          <p>
            {upcoming
              ? `Scheduled for ${new Date(upcoming.donationDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} at ${upcoming.centerName}.`
              : 'Your next donation window is open. Schedule a visit at your preferred center.'}
          </p>
          <div className="dash-appointment-location">
            <MapPin />
            <span>
              <strong>{upcoming?.centerName ?? 'Evergreen Community Blood Center'}</strong>
              <small>2.1 miles away · Whole blood donation</small>
            </span>
            <ArrowRight />
          </div>
          {bookingNote && <p className="dash-expanded-note">{bookingNote}</p>}
          <button
            className="dash-action-button"
            type="button"
            disabled={bookingBusy}
            onClick={() => (upcoming ? onNavigate('Donation history') : void handlePlanVisit())}
          >
            {upcoming ? (
              <>
                <Check /> View appointment
              </>
            ) : (
              <>
                Plan a visit <ArrowRight />
              </>
            )}
          </button>
        </section>
        <section className="dash-overview-card donor-impact">
          <div className="dash-section-title">
            <div>
              <p className="dash-card-eyebrow">YOUR IMPACT</p>
              <h2>Every donation matters</h2>
            </div>
            <Heart />
          </div>
          <div className="dash-impact-stat">
            <strong>{livesImpacted}</strong>
            <span>potential lives touched</span>
          </div>
          <div
            className="dash-impact-track"
            role="progressbar"
            aria-label="Progress toward five donations"
            aria-valuemin={0}
            aria-valuemax={5}
            aria-valuenow={Math.min(5, completedCount)}
          >
            <span style={{ width: `${Math.min(100, (completedCount / 5) * 100)}%` }} />
          </div>
          <div className="dash-impact-footer">
            <span>{completedCount} of 5 donations</span>
            <button type="button" onClick={() => setImpactOpen((open) => !open)} aria-expanded={impactOpen}>
              {impactOpen ? 'Hide details' : 'View your journey'} <ArrowRight />
            </button>
          </div>
          {impactOpen && (
            <p className="dash-expanded-note">
              Your donation count is loaded directly from PostgreSQL. Ask your center for official clinical verification.
            </p>
          )}
        </section>
      </div>
      <section className="dash-overview-card dash-donor-reminder">
        <span className="dash-reminder-icon">
          <Clock3 />
        </span>
        <div>
          <strong>Quick reminder</strong>
          <p>Eat well, stay hydrated, and follow your donation center’s preparation guidance before your visit.</p>
        </div>
        <button type="button" onClick={() => onNavigate('Eligibility Status')}>
          Check eligibility <ArrowRight />
        </button>
      </section>
    </section>
  )
}

const closedDeliveryStatuses = ['Received', 'Completed', 'Cancelled']

function useLiveRequests() {
  const { data, isLoading } = useSWR('hospital-delivery-requests', getHospitalDeliveryRequests, { refreshInterval: 10000 })
  const open = (data ?? []).filter((request) => !closedDeliveryStatuses.includes(request.deliveryStatus))
  const urgent = open.filter((request) => request.priority !== 'Routine')
  return { open, urgent, inTransit: open.filter((request) => request.deliveryStatus === 'Dispatched'), isLoading }
}

function HospitalOverview({ name, onNavigate }: { name: string; onNavigate: (section: string) => void }) {
  const [filter, setFilter] = useState<'All requests' | 'Needs attention'>('All requests')
  const { open, urgent, inTransit } = useLiveRequests()
  const { data: network } = useSWR('network-inventory-availability', getNetworkInventoryAvailability)
  const totalNetworkUnits = (network?.records ?? []).reduce((sum, row) => sum + row.units, 0)
  const centerCount = network?.centers.length ?? 4

  const requests = (filter === 'All requests' ? open : urgent).map((request) => ({
    id: `HR-${request.id.slice(0, 8).toUpperCase()}`,
    patient: request.bloodComponent,
    group: request.bloodGroup,
    units: `${request.requiredUnits} ${request.requiredUnits === 1 ? 'unit' : 'units'}`,
    urgency: request.priority === 'Emergency' ? 'Critical' : request.priority === 'Urgent' ? 'Urgent' : 'Routine',
    eta: request.deliveryStatus,
  }))

  return (
    <section className="dash-overview hospital-overview" aria-label="Hospital dashboard overview">
      <OverviewHeader
        eyebrow="HOSPITAL OPERATIONS"
        title="Care starts with readiness"
        detail={`${name} · Your blood supply and care coordination, all in one place.`}
        icon={Hospital}
      />
      <div className="dash-sample-note">
        Requests, deliveries, and network inventory are live in PostgreSQL <span>•</span> Confirm availability with your transfusion service.
      </div>
      <div className="dash-metric-grid">
        <Metric label="Open requests" value={String(open.length)} detail="Live from Blood Request tracking" icon={Activity} />
        <Metric label="Needs attention" value={String(urgent.length)} detail="Emergency or urgent requests" icon={Clock3} tone="red" />
        <Metric
          label="Available units"
          value={totalNetworkUnits.toLocaleString()}
          detail={`Live · across ${centerCount} connected centers`}
          icon={Droplets}
          tone="green"
        />
      </div>
      <DashboardOverviewCharts profile="hospital" />
      <section className="dash-overview-card dash-requests-card">
        <div className="dash-section-title request-title">
          <div>
            <p className="dash-card-eyebrow">CARE COORDINATION</p>
            <h2>Active blood requests</h2>
            <p>Prioritize requests and follow each delivery through to receipt.</p>
          </div>
          <button className="dash-action-button compact" type="button" onClick={() => onNavigate('Blood request')}>
            <Plus /> New request
          </button>
        </div>
        <div className="dash-filter-tabs" role="group" aria-label="Filter blood requests">
          {(['All requests', 'Needs attention'] as const).map((item) => (
            <button
              key={item}
              type="button"
              className={filter === item ? 'selected' : ''}
              aria-pressed={filter === item}
              onClick={() => setFilter(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <div className="dash-request-list">
          {requests.map((request) => (
            <article className="dash-request-row" key={request.id}>
              <span className={`dash-urgency-dot ${request.urgency.toLowerCase()}`} aria-hidden="true" />
              <div className="dash-request-patient">
                <strong>{request.patient}</strong>
                <small>
                  {request.id} · {request.urgency} priority
                </small>
              </div>
              <span className="dash-blood-type">
                {request.group}
                <small>{request.units}</small>
              </span>
              <span className="dash-request-status">
                <i />
                {request.eta}
              </span>
              <button className="dash-row-action" type="button" onClick={() => onNavigate('Delivery Request tracking')}>
                Track <ArrowRight />
              </button>
            </article>
          ))}
        </div>
        {requests.length === 0 && (
          <p className="dash-empty-state" role="status">
            {open.length === 0
              ? 'No open requests yet. Create a new request to get started.'
              : 'No requests match this filter. Try viewing all requests.'}
          </p>
        )}
      </section>
      <div className="dash-hospital-footer">
        <span>
          <Truck /> {inTransit.length} {inTransit.length === 1 ? 'delivery' : 'deliveries'} in transit
        </span>
        <button type="button" onClick={() => onNavigate('Delivery Request tracking')}>
          Track deliveries <ArrowRight />
        </button>
        <span>
          <UsersRound /> Live matching preferences active
        </span>
        <button type="button" onClick={() => onNavigate('Patient matching')}>
          Review matches <ArrowRight />
        </button>
      </div>
    </section>
  )
}

function BloodBankOverview({ name, onNavigate }: { name: string; onNavigate: (section: string) => void }) {
  const [range, setRange] = useState('7 days')
  const [stockFilter, setStockFilter] = useState('All groups')
  const { open } = useLiveRequests()
  const { data: alertsData, mutate: mutateAlerts } = useSWR('blood-alerts-analytics', getBloodAlertsAnalyticsData)

  const summary = alertsData?.inventorySummary ?? []
  const reviewedKeys = alertsData?.reviewedKeys ?? []
  const totalUnits = summary.reduce((sum, item) => sum + item.units, 0)
  const lowStock = summary.filter((stock) => stock.units < stock.reserve)
  const stockGroups = summary.map((item) => ({
    group: item.group,
    units: item.units,
    reserve: item.reserve,
    tone: item.units < item.reserve * 0.5 ? 'critical' : item.units < item.reserve ? 'low' : 'healthy',
  }))

  const bankPending = open.filter((request) => request.deliveryStatus === 'Pending')
  const visibleStock = (stockFilter === 'Needs restock' ? stockGroups.filter((item) => item.units < item.reserve) : stockGroups).slice(0, 4)

  const handleAcknowledge = async (group: string) => {
    await toggleBloodBankAlertAction({
      actionKind: 'low_stock_review',
      targetKey: group,
      bloodGroup: group,
    })
    await mutateAlerts()
  }

  return (
    <section className="dash-overview bloodbank-overview" aria-label="Blood bank dashboard overview">
      <OverviewHeader
        eyebrow="BLOOD BANK OPERATIONS"
        title="Supply, under control."
        detail={`${name} · A focused operational snapshot backed by live PostgreSQL inventory.`}
        icon={Droplets}
      />
      <div className="dash-sample-note">
        Live PostgreSQL inventory &amp; requests <span>•</span> Review all stock movements and clinical decisions in your source systems.
      </div>
      <div className="dash-metric-grid">
        <Metric label="Total units" value={totalUnits.toLocaleString()} detail="Available across tracked components" icon={PackageCheck} tone="green" />
        <Metric
          label="Below reserve"
          value={`${lowStock.length} groups`}
          detail={lowStock.length ? `${lowStock.map((g) => g.group).join(' and ')} need replenishment` : 'All groups above reserve'}
          icon={Activity}
          tone="red"
        />
        <Metric
          label="Requests to review"
          value={String(bankPending.length)}
          detail={`${bankPending.filter((request) => request.priority !== 'Routine').length} marked urgent · live`}
          icon={Hospital}
        />
      </div>
      <DashboardOverviewCharts profile="bloodBank" />
      <div className="dash-feature-grid bank-feature-grid">
        <section className="dash-overview-card dash-stock-card">
          <div className="dash-section-title">
            <div>
              <p className="dash-card-eyebrow">STOCK HEALTH</p>
              <h2>Inventory by blood group</h2>
            </div>
            <select aria-label="Filter inventory groups" value={stockFilter} onChange={(event) => setStockFilter(event.target.value)}>
              <option>All groups</option>
              <option>Needs restock</option>
            </select>
          </div>
          <div className="dash-stock-list">
            {visibleStock.map((item) => {
              const percent = item.reserve > 0 ? Math.min((item.units / item.reserve) * 100, 100) : 100
              return (
                <div className="dash-stock-row" key={item.group}>
                  <strong>{item.group}</strong>
                  <div
                    className="dash-stock-bar"
                    role="progressbar"
                    aria-label={`${item.group} stock against reserve`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.min(Math.round(percent), 100)}
                  >
                    <span className={item.tone} style={{ width: `${percent}%` }} />
                  </div>
                  <span className="dash-stock-count">
                    {item.units}
                    <small> / {item.reserve}</small>
                  </span>
                  <span className={`dash-stock-state ${item.tone}`}>{item.units < item.reserve ? 'Restock' : 'Healthy'}</span>
                </div>
              )
            })}
          </div>
          <button type="button" className="dash-text-action" onClick={() => onNavigate('Blood Inventory Management')}>
            Open inventory <ArrowRight />
          </button>
        </section>
        <section className="dash-overview-card dash-demand-card">
          <div className="dash-section-title">
            <div>
              <p className="dash-card-eyebrow">DEMAND PLANNING</p>
              <h2>Forecast outlook</h2>
            </div>
            <select aria-label="Forecast period" value={range} onChange={(event) => setRange(event.target.value)}>
              <option>7 days</option>
              <option>14 days</option>
              <option>30 days</option>
            </select>
          </div>
          <div className="dash-forecast-total">
            <strong>{range === '7 days' ? '1,107' : range === '14 days' ? '2,214' : '4,685'}</strong>
            <span>units projected</span>
            <ArrowUpRight />
          </div>
          <div className="dash-forecast-bars" aria-label={`Illustrative ${range} blood demand forecast`}>
            {[38, 54, 44, 68, 88, 72, 58].map((height, index) => (
              <span key={index} style={{ height: `${height}%` }} title={`Day ${index + 1}`} />
            ))}
          </div>
          <div className="dash-forecast-caption">
            <span>Mon</span>
            <span>Wed</span>
            <span>Fri</span>
            <span>Sun</span>
          </div>
          <p className="dash-demand-insight">
            <Activity /> Expected peak Friday <strong>· 173 units</strong>
          </p>
          <button type="button" className="dash-text-action" onClick={() => onNavigate('Demand forecast')}>
            Explore forecast <ArrowRight />
          </button>
        </section>
      </div>
      <section className="dash-overview-card dash-alerts-card">
        <div className="dash-section-title">
          <div>
            <p className="dash-card-eyebrow">ACTION CENTER</p>
            <h2>Priority alerts</h2>
          </div>
          <span className="dash-alert-count">{lowStock.filter((item) => !reviewedKeys.includes(item.group)).length} active</span>
        </div>
        <div className="dash-alert-list">
          {lowStock
            .filter((item) => !reviewedKeys.includes(item.group))
            .map((item) => (
              <div className="dash-alert-row" key={item.group}>
                <span className="dash-alert-mark">
                  <Activity />
                </span>
                <span>
                  <strong>{item.group} below reserve</strong>
                  <small>
                    {item.units} units on hand · target {item.reserve} · replenish soon
                  </small>
                </span>
                <button type="button" onClick={() => void handleAcknowledge(item.group)}>
                  Acknowledge <Check />
                </button>
              </div>
            ))}
          {lowStock.every((item) => reviewedKeys.includes(item.group)) && (
            <p className="dash-empty-state" role="status">
              All stock alerts acknowledged.
            </p>
          )}
        </div>
        <button type="button" className="dash-text-action" onClick={() => onNavigate('Alerts & Analytics')}>
          View all analytics <ArrowRight />
        </button>
      </section>
      <p className="dash-bank-footnote">
        <ShieldCheck /> Always follow local handling, traceability, and transfusion protocols.
      </p>
    </section>
  )
}
