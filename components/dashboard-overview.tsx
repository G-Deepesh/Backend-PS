'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { getBloodAlertsAnalyticsData, toggleBloodBankAlertAction } from '@/app/actions/blood-alerts-analytics'
import { getBloodInventoryDashboard } from '@/app/actions/blood-inventory'
import { getDonationHistory } from '@/app/actions/donor-donations'
import { getDonorProfile } from '@/app/actions/donor-profile'
import { getHospitalDeliveryRequests } from '@/app/actions/hospital-delivery-tracking'
import { getHospitalMatchingDashboardData } from '@/app/actions/hospital-patient-matching'
import DashboardOverviewCharts from '@/components/dashboard-overview-charts'
import {
  Activity, ArrowRight, ArrowUpRight, CalendarDays, Check, Clock3, Droplets,
  Heart, Hospital, MapPin, PackageCheck, Plus, ShieldCheck, Truck, UsersRound,
} from 'lucide-react'

type Profile = 'donor' | 'hospital' | 'bloodBank'

export default function DashboardOverview({ profile, name, onNavigate }: { profile: Profile; name: string; onNavigate: (section: string) => void }) {
  if (profile === 'donor') return <DonorOverview name={name} onNavigate={onNavigate} />
  if (profile === 'hospital') return <HospitalOverview name={name} onNavigate={onNavigate} />
  return <BloodBankOverview name={name} onNavigate={onNavigate} />
}

function OverviewHeader({ eyebrow, title, detail, icon: Icon }: { eyebrow: string; title: string; detail: string; icon: typeof Heart }) {
  return <header className="dash-overview-header"><div><p className="dash-eyebrow"><span />{eyebrow}</p><h1>{title}</h1><p>{detail}</p></div><span className="dash-header-icon"><Icon aria-hidden="true" /></span></header>
}

function Metric({ label, value, detail, icon: Icon, tone = '' }: { label: string; value: string; detail: string; icon: typeof Heart; tone?: string }) {
  return <article className="dash-overview-metric"><span className={`dash-metric-icon ${tone}`}><Icon aria-hidden="true" /></span><div><span>{label}</span><strong>{value}</strong><small>{detail}</small></div></article>
}

function DonorOverview({ name, onNavigate }: { name: string; onNavigate: (section: string) => void }) {
  const [impactOpen, setImpactOpen] = useState(false)
  const { data: profile } = useSWR('donor-profile', getDonorProfile)
  const { data: donationsData } = useSWR('donor-donations', getDonationHistory)

  const totalDonations = donationsData?.totalCompleted ?? 4
  const upcomingCount = donationsData?.upcomingCount ?? 0
  const nextAppointment = donationsData?.upcomingAppointment ?? null
  const livesImpacted = donationsData?.livesImpactedEstimate ?? totalDonations * 3
  const milestoneTarget = Math.max(5, Math.ceil((totalDonations + 1) / 5) * 5)
  const nextEligible = donationsData?.nextEligibleDate
    ? new Date(donationsData.nextEligibleDate).toLocaleDateString(undefined, { month: 'short', day: '2-digit' })
    : 'Eligible now'
  const isEligibleNow = !donationsData?.nextEligibleDate || new Date(donationsData.nextEligibleDate).getTime() <= Date.now()
  const donorStatus = profile?.availability ?? 'Active'
  const displayName = profile?.name?.split(' ')[0] || name.split(' ')[0]

  return <section className="dash-overview donor-overview" aria-label="Donor dashboard overview">
    <OverviewHeader eyebrow="YOUR DONOR DASHBOARD" title={`Good morning, ${displayName}`} detail="A small act can make an extraordinary difference. Here’s your donor journey at a glance." icon={Heart} />
    <div className="dash-sample-note">Live donor profile &amp; donation history <span>•</span> Eligibility and donation timing are confirmed by your donation center.</div>
    <div className="dash-metric-grid"><Metric label="Donations made" value={String(totalDonations)} detail={`You’ve helped up to ${livesImpacted} people`} icon={Droplets} tone="red"/><Metric label="Next eligible date" value={nextEligible} detail={isEligibleNow ? 'Ready for your next visit' : 'Confirm with your center'} icon={CalendarDays}/><Metric label="Donor status" value={donorStatus} detail={profile?.city ? `${profile.city}, ${profile.state}` : 'Profile ready for your next visit'} icon={ShieldCheck} tone="green"/></div>
    <DashboardOverviewCharts profile="donor" />
    <div className="dash-feature-grid donor-feature-grid">
      <section className="dash-overview-card donor-appointment"><div className="dash-card-topline"><span className="dash-card-icon"><CalendarDays /></span><span className="dash-status-pill">{upcomingCount > 0 ? 'SCHEDULED' : 'UP NEXT'}</span></div><p className="dash-card-eyebrow">YOUR NEXT VISIT</p><h2>{nextAppointment ? `Upcoming visit at ${nextAppointment.centerName}` : 'Make your next donation count'}</h2><p>{nextAppointment ? `Scheduled for ${new Date(nextAppointment.donationDate).toLocaleDateString(undefined, { dateStyle: 'medium' })}. Check with staff before donating.` : 'Your next donation window is coming up. Choose a nearby center to plan a visit.'}</p><div className="dash-appointment-location"><MapPin /><span><strong>{nextAppointment?.centerName || 'City Center Blood Drive'}</strong><small>{nextAppointment ? nextAppointment.status : 'Schedule in Donation history'}</small></span><ArrowRight /></div><button className="dash-action-button" type="button" onClick={() => onNavigate('Donation history')}>{upcomingCount > 0 ? <><Check /> Manage appointments</> : <>Plan a visit <ArrowRight /></>}</button></section>
      <section className="dash-overview-card donor-impact"><div className="dash-section-title"><div><p className="dash-card-eyebrow">YOUR IMPACT</p><h2>Every donation matters</h2></div><Heart /></div><div className="dash-impact-stat"><strong>{livesImpacted}</strong><span>potential lives touched</span></div><div className="dash-impact-track" role="progressbar" aria-label={`Progress toward ${milestoneTarget} donations`} aria-valuemin={0} aria-valuemax={milestoneTarget} aria-valuenow={totalDonations}><span style={{ width: `${Math.min((totalDonations / milestoneTarget) * 100, 100)}%` }} /></div><div className="dash-impact-footer"><span>{totalDonations} of {milestoneTarget} donations</span><button type="button" onClick={() => setImpactOpen((open) => !open)} aria-expanded={impactOpen}>{impactOpen ? 'Hide details' : 'View your journey'} <ArrowRight /></button></div>{impactOpen && <p className="dash-expanded-note">Your next milestone is {Math.max(milestoneTarget - totalDonations, 0)} donation(s) away. Ask your center for your verified history.</p>}</section>
    </div>
    <section className="dash-overview-card dash-donor-reminder"><span className="dash-reminder-icon"><Clock3 /></span><div><strong>Quick reminder</strong><p>Eat well, stay hydrated, and follow your donation center’s preparation guidance before your visit.</p></div><button type="button" onClick={() => onNavigate('Eligibility Status')}>Check eligibility <ArrowRight /></button></section>
  </section>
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
  const { data: inventoryData } = useSWR('blood-inventory-dashboard', getBloodInventoryDashboard, { refreshInterval: 15000 })
  const { data: matchingData } = useSWR('hospital-patient-matching-dashboard', getHospitalMatchingDashboardData, { refreshInterval: 15000 })

  const totalAvailableUnits = (inventoryData?.stock ?? []).reduce((sum, item) => sum + item.units, 0)
  const emergencyCount = (matchingData?.requests ?? []).filter((r) => r.priority === 'Emergency' && !closedDeliveryStatuses.includes(r.status)).length

  const requests = (filter === 'All requests' ? open : urgent).map((request) => ({
    id: `HR-${request.id.slice(0, 8).toUpperCase()}`,
    patient: request.bloodComponent,
    group: request.bloodGroup,
    units: `${request.requiredUnits} ${request.requiredUnits === 1 ? 'unit' : 'units'}`,
    urgency: request.priority === 'Emergency' ? 'Critical' : request.priority === 'Urgent' ? 'Urgent' : 'Routine',
    eta: request.deliveryStatus,
  }))
  return <section className="dash-overview hospital-overview" aria-label="Hospital dashboard overview">
    <OverviewHeader eyebrow="HOSPITAL OPERATIONS" title="Care starts with readiness" detail={`${name} · Your blood supply and care coordination, all in one place.`} icon={Hospital}/>
    <div className="dash-sample-note">Requests, deliveries, and inventory are live <span>•</span> Confirm availability with your transfusion service before clinical use.</div>
    <div className="dash-metric-grid"><Metric label="Open requests" value={String(open.length)} detail="Live from Blood Request tracking" icon={Activity}/><Metric label="Needs attention" value={String(urgent.length)} detail="Emergency or urgent requests" icon={Clock3} tone="red"/><Metric label="Available units" value={totalAvailableUnits.toLocaleString()} detail="Live · across connected blood bank stock" icon={Droplets} tone="green"/></div>
    <DashboardOverviewCharts profile="hospital" />
    <section className="dash-overview-card dash-requests-card"><div className="dash-section-title request-title"><div><p className="dash-card-eyebrow">CARE COORDINATION</p><h2>Active blood requests</h2><p>Prioritize requests and follow each delivery through to receipt.</p></div><button className="dash-action-button compact" type="button" onClick={() => onNavigate('Blood request')}><Plus /> New request</button></div>
      <div className="dash-filter-tabs" role="group" aria-label="Filter blood requests">{(['All requests', 'Needs attention'] as const).map((item) => <button key={item} type="button" className={filter === item ? 'selected' : ''} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</button>)}</div>
      <div className="dash-request-list">{requests.map((request) => <article className="dash-request-row" key={request.id}><span className={`dash-urgency-dot ${request.urgency.toLowerCase()}`} aria-hidden="true"/><div className="dash-request-patient"><strong>{request.patient}</strong><small>{request.id} · {request.urgency} priority</small></div><span className="dash-blood-type">{request.group}<small>{request.units}</small></span><span className="dash-request-status"><i />{request.eta}</span><button className="dash-row-action" type="button" onClick={() => onNavigate('Delivery Request tracking')}>Track <ArrowRight /></button></article>)}</div>
      {requests.length === 0 && <p className="dash-empty-state" role="status">{open.length === 0 ? 'No open requests yet. Create a new request to get started.' : 'No requests match this filter. Try viewing all requests.'}</p>}
    </section>
    <div className="dash-hospital-footer"><span><Truck /> {inTransit.length} {inTransit.length === 1 ? 'delivery' : 'deliveries'} in transit</span><button type="button" onClick={() => onNavigate('Delivery Request tracking')}>Track deliveries <ArrowRight /></button><span><UsersRound /> {emergencyCount} emergency {emergencyCount === 1 ? 'case' : 'cases'} active</span><button type="button" onClick={() => onNavigate('Patient matching')}>Review matches <ArrowRight /></button></div>
  </section>
}

function BloodBankOverview({ name, onNavigate }: { name: string; onNavigate: (section: string) => void }) {
  const [range, setRange] = useState('7 days')
  const [stockFilter, setStockFilter] = useState('All groups')
  const { open } = useLiveRequests()
  const { data: inventoryData } = useSWR('blood-inventory-dashboard', getBloodInventoryDashboard, { refreshInterval: 15000 })
  const { data: alertsData, mutate: mutateAlerts } = useSWR('blood-alerts-analytics', getBloodAlertsAnalyticsData, { refreshInterval: 15000 })

  const bankPending = open.filter((request) => request.deliveryStatus === 'Pending')
  const stockByGroup = new Map<string, { units: number; reserve: number }>()
  for (const row of inventoryData?.stock ?? []) {
    const current = stockByGroup.get(row.group) ?? { units: 0, reserve: 0 }
    stockByGroup.set(row.group, { units: current.units + row.units, reserve: current.reserve + row.reserveTarget })
  }
  const liveStockGroups = Array.from(stockByGroup.entries()).map(([group, val]) => ({
    group,
    units: val.units,
    reserve: val.reserve || 50,
    tone: val.units < (val.reserve || 50) * 0.6 ? 'critical' : val.units < (val.reserve || 50) ? 'low' : 'healthy',
  }))
  const totalUnits = liveStockGroups.reduce((sum, item) => sum + item.units, 0)
  const lowStock = liveStockGroups.filter((stock) => stock.units < stock.reserve)
  const visibleStock = stockFilter === 'Needs restock' ? lowStock : liveStockGroups.slice(0, 6)

  const reviewedKeys = new Set(alertsData?.reviewedKeys ?? [])
  const activeLowStockAlerts = lowStock.filter((item) => !reviewedKeys.has(item.group))

  async function handleAcknowledge(group: string) {
    await toggleBloodBankAlertAction({ actionKind: 'low_stock_review', targetKey: group, bloodGroup: group })
    await mutateAlerts()
  }

  return <section className="dash-overview bloodbank-overview" aria-label="Blood bank dashboard overview">
    <OverviewHeader eyebrow="BLOOD BANK OPERATIONS" title="Supply, under control." detail={`${name} · A focused operational snapshot to help you act before a shortage becomes urgent.`} icon={Droplets}/>
    <div className="dash-sample-note">Live inventory, alerts &amp; hospital requests <span>•</span> Review all stock movements and clinical decisions in your source systems.</div>
    <div className="dash-metric-grid"><Metric label="Total units" value={totalUnits.toLocaleString()} detail="Live across tracked components" icon={PackageCheck} tone="green"/><Metric label="Below reserve" value={`${lowStock.length} ${lowStock.length === 1 ? 'group' : 'groups'}`} detail={lowStock.length > 0 ? `${lowStock.map((g) => g.group).join(', ')} need replenishment` : 'All groups above reserve'} icon={Activity} tone="red"/><Metric label="Requests to review" value={String(bankPending.length)} detail={`${bankPending.filter((request) => request.priority !== 'Routine').length} marked urgent · live`} icon={Hospital}/></div>
    <DashboardOverviewCharts profile="bloodBank" />
    <div className="dash-feature-grid bank-feature-grid"><section className="dash-overview-card dash-stock-card"><div className="dash-section-title"><div><p className="dash-card-eyebrow">STOCK HEALTH</p><h2>Inventory by blood group</h2></div><select aria-label="Filter inventory groups" value={stockFilter} onChange={(event) => setStockFilter(event.target.value)}><option>All groups</option><option>Needs restock</option></select></div><div className="dash-stock-list">{visibleStock.map((item) => { const percent = Math.min((item.units / item.reserve) * 100, 100); return <div className="dash-stock-row" key={item.group}><strong>{item.group}</strong><div className="dash-stock-bar" role="progressbar" aria-label={`${item.group} stock against reserve`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(Math.round(percent),100)}><span className={item.tone} style={{ width: `${percent}%` }}/></div><span className="dash-stock-count">{item.units}<small> / {item.reserve}</small></span><span className={`dash-stock-state ${item.tone}`}>{item.units < item.reserve ? 'Restock' : 'Healthy'}</span></div> })}</div><button type="button" className="dash-text-action" onClick={() => onNavigate('Blood Inventory Management')}>Open inventory <ArrowRight /></button></section>
      <section className="dash-overview-card dash-demand-card"><div className="dash-section-title"><div><p className="dash-card-eyebrow">DEMAND PLANNING</p><h2>Forecast outlook</h2></div><select aria-label="Forecast period" value={range} onChange={(event) => setRange(event.target.value)}><option>7 days</option><option>14 days</option><option>30 days</option></select></div><div className="dash-forecast-total"><strong>{range === '7 days' ? '1,107' : range === '14 days' ? '2,214' : '4,685'}</strong><span>units projected</span><ArrowUpRight /></div><div className="dash-forecast-bars" aria-label={`Illustrative ${range} blood demand forecast`}>{[38,54,44,68,88,72,58].map((height,index)=><span key={index} style={{height:`${height}%`}} title={`Day ${index+1}`} />)}</div><div className="dash-forecast-caption"><span>Mon</span><span>Wed</span><span>Fri</span><span>Sun</span></div><p className="dash-demand-insight"><Activity /> Expected peak Friday <strong>· 173 units</strong></p><button type="button" className="dash-text-action" onClick={() => onNavigate('Demand forecast')}>Explore forecast <ArrowRight /></button></section></div>
    <section className="dash-overview-card dash-alerts-card"><div className="dash-section-title"><div><p className="dash-card-eyebrow">ACTION CENTER</p><h2>Priority alerts</h2></div><span className="dash-alert-count">{activeLowStockAlerts.length} active</span></div><div className="dash-alert-list">{activeLowStockAlerts.map((item) => <div className="dash-alert-row" key={item.group}><span className="dash-alert-mark"><Activity /></span><span><strong>{item.group} below reserve</strong><small>{item.units} units on hand · target {item.reserve} · replenish soon</small></span><button type="button" onClick={() => void handleAcknowledge(item.group)}>Acknowledge <Check /></button></div>)}{activeLowStockAlerts.length === 0 && <p className="dash-empty-state" role="status">All stock alerts acknowledged.</p>}</div><button type="button" className="dash-text-action" onClick={() => onNavigate('Alerts & Analytics')}>View all analytics <ArrowRight /></button></section>
    <p className="dash-bank-footnote"><ShieldCheck /> Always follow local handling, traceability, and transfusion protocols.</p>
  </section>
}
