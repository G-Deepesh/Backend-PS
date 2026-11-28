'use client'

import useSWR from 'swr'
import { BellRing, ClipboardCheck, ShieldCheck, CalendarDays, Clock3, BookOpen } from 'lucide-react'
import { getDonationHistory } from '@/app/actions/donor-donations'
import { getDonorNotificationsData } from '@/app/actions/donor-notifications'

type EligibilityStatusViewProps = {
  profileName: string
}

export default function EligibilityStatusView({ profileName }: EligibilityStatusViewProps) {
  const { data: history } = useSWR('donor-donations', getDonationHistory)
  const { data: notifData } = useSWR('donor-notifications', getDonorNotificationsData)

  const nextEligible = history?.nextEligibleDate ? new Date(history.nextEligibleDate) : null
  const isEligibleNow = !nextEligible || nextEligible.getTime() <= Date.now()
  const nextDateText = nextEligible
    ? isEligibleNow
      ? 'Eligible now'
      : nextEligible.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : 'Eligible now'

  const notificationsEnabled = Boolean(notifData?.preferences.email || notifData?.preferences.inApp)

  const eligibilityCards = [
    {
      label: 'Current Eligibility Status',
      value: isEligibleNow ? 'Pre-screen ready' : 'Waiting interval',
      note: 'Final clinical eligibility is confirmed by donation-center staff.',
      icon: ShieldCheck,
      tone: 'green',
    },
    {
      label: 'Next Possible Donation Date',
      value: nextDateText,
      note: 'Calculated using standard 56-day whole blood interval.',
      icon: CalendarDays,
      tone: 'blue',
    },
    {
      label: 'Recorded Donations',
      value: String(history?.totalCompleted ?? 0),
      note: history?.profile?.bloodGroup
        ? `Blood group ${history.profile.bloodGroup} on profile`
        : 'Set your blood group in Donor Profile',
      icon: Clock3,
      tone: 'amber',
    },
    {
      label: 'Eligibility Guidelines',
      value: '56-day interval',
      note: 'Requirements vary by location and donation type.',
      icon: BookOpen,
      tone: 'red',
    },
  ]

  return (
    <section className="pulse-overview" aria-labelledby="eligibility-status-title">
      <header className="pulse-overview-heading">
        <div>
          <p className="pulse-kicker">
            <span className="pulse-kicker-dot" /> DONOR SERVICES · ELIGIBILITY
          </p>
          <h1 id="eligibility-status-title">Eligibility Status</h1>
          <p className="pulse-intro">
            Review your live donation interval and confirm your personal status with your donation center.
          </p>
        </div>
        <span className="pulse-ai-chip">
          <ShieldCheck aria-hidden="true" /> {history?.profile?.name ?? profileName}
        </span>
      </header>

      <div className="pulse-demo-note" role="note">
        <span className="pulse-demo-badge">Guidance</span> Personal eligibility and donation timing must be confirmed by donation-center staff.
      </div>

      <section className="pulse-metric-grid" aria-label="Eligibility overview">
        {eligibilityCards.map(({ label, value, note, icon: Icon, tone }) => (
          <article className="pulse-metric-card" key={label}>
            <div className="pulse-metric-top">
              <span>{label}</span>
              <span className={`pulse-metric-icon ${tone}`}>
                <Icon aria-hidden="true" />
              </span>
            </div>
            <strong className="pulse-metric-value">{value}</strong>
            <div className="pulse-metric-foot">
              <span>{note}</span>
            </div>
          </article>
        ))}
      </section>

      <div className="pulse-insight-grid">
        <section className="pulse-panel" aria-labelledby="health-declaration-title">
          <div className="pulse-section-heading">
            <div>
              <p className="pulse-kicker">BEFORE EACH VISIT</p>
              <h2 id="health-declaration-title">Health Declaration</h2>
              <p>Complete the current screening process provided by your donation center.</p>
            </div>
          </div>
          <div className="pulse-match-callout">
            <ClipboardCheck aria-hidden="true" />
            <span>
              <strong>Share health changes with staff</strong>
              <small>Answer screening questions accurately and discuss any health concerns directly with the donation-center team.</small>
            </span>
          </div>
        </section>

        <section className="pulse-panel" aria-labelledby="eligibility-notifications-title">
          <div className="pulse-section-heading">
            <div>
              <p className="pulse-kicker">STAY INFORMED</p>
              <h2 id="eligibility-notifications-title">Eligibility Notifications</h2>
              <p>Managed via your PostgreSQL notification preferences.</p>
            </div>
          </div>
          <div className="pulse-match-callout">
            <BellRing aria-hidden="true" />
            <span>
              <strong>{notificationsEnabled ? 'Notifications active' : 'Notifications paused'}</strong>
              <small>
                {notificationsEnabled
                  ? 'Appointment and donation reminders are enabled in your Notifications settings.'
                  : 'Enable email or in-app alerts in Notifications to receive eligibility reminders.'}
              </small>
            </span>
          </div>
        </section>
      </div>
    </section>
  )
}
