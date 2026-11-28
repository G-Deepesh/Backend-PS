'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { BellRing, CalendarDays, CheckCircle2, Clock3, History, Mail, MessageCircle, Smartphone } from 'lucide-react'
import {
  getDonorNotificationsData,
  markDonorNotificationRead,
  updateDonorNotificationPreferences,
} from '@/app/actions/donor-notifications'

type PreferenceKey = 'email' | 'whatsapp' | 'inApp' | 'emergency' | 'appointmentReminder' | 'donationReminder'
type Preferences = Record<PreferenceKey, boolean>

const defaultPreferences: Preferences = {
  email: true,
  whatsapp: false,
  inApp: true,
  emergency: true,
  appointmentReminder: true,
  donationReminder: false,
}

function formatNotificationTime(iso: string) {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function getCategoryIcon(category: string) {
  if (category === 'appointment') return CalendarDays
  if (category === 'emergency') return BellRing
  return CheckCircle2
}

export default function NotificationsView({ profileName }: { profileName: string }) {
  const { data, mutate } = useSWR('donor-notifications', getDonorNotificationsData)
  const [feedback, setFeedback] = useState('')
  const [savingKey, setSavingKey] = useState<PreferenceKey | null>(null)
  const preferences = data?.preferences ?? defaultPreferences
  const notifications = data?.notifications ?? []

  const togglePreference = async (key: PreferenceKey) => {
    setSavingKey(key)
    setFeedback('')
    const nextValue = !preferences[key]
    try {
      const result = await updateDonorNotificationPreferences({ [key]: nextValue })
      if (!result.ok) {
        setFeedback(result.message)
        return
      }
      await mutate()
      setFeedback('Notification preferences saved.')
    } catch {
      setFeedback('Could not update notification preferences.')
    } finally {
      setSavingKey(null)
    }
  }

  const markRead = async (notificationId: string) => {
    await markDonorNotificationRead(notificationId)
    await mutate()
  }

  return (
    <section className="pulse-overview notifications-view" aria-labelledby="notifications-title">
      <header className="pulse-overview-heading">
        <div>
          <p className="pulse-kicker">
            <span className="pulse-kicker-dot" /> DONOR SERVICES · UPDATES
          </p>
          <h1 id="notifications-title">Notifications</h1>
          <p className="pulse-intro">Choose which updates you would like to see and review recent notification activity.</p>
        </div>
        <span className="pulse-ai-chip">
          <BellRing aria-hidden="true" /> {profileName}
        </span>
      </header>

      {feedback && (
        <p className="delivery-feedback" role="status" aria-live="polite">
          {feedback}
        </p>
      )}

      <div className="notifications-grid">
        <section className="pulse-panel notification-panel" aria-labelledby="notification-preferences-title">
          <div className="pulse-section-heading">
            <div>
              <p className="pulse-kicker">HELP &amp; SUPPORT</p>
              <h2 id="notification-preferences-title">Donation Notification Preferences</h2>
              <p>Choose how Pulse Share sends donor updates and reminders.</p>
            </div>
          </div>
          <div className="notification-toggle-list">
            <PreferenceToggle
              icon={Mail}
              label="Email notifications"
              description="Pulse Share updates about blood requests, donation reminders, and appointments by email."
              enabled={preferences.email}
              disabled={savingKey === 'email'}
              onToggle={() => void togglePreference('email')}
            />
            <PreferenceToggle
              icon={MessageCircle}
              label="WhatsApp notifications"
              description="Pulse Share updates about blood requests, donation reminders, and appointments via WhatsApp."
              enabled={preferences.whatsapp}
              disabled={savingKey === 'whatsapp'}
              onToggle={() => void togglePreference('whatsapp')}
            />
            <PreferenceToggle
              icon={Smartphone}
              label="In-app notifications"
              description="Updates shown in your Pulse Share notification center."
              enabled={preferences.inApp}
              disabled={savingKey === 'inApp'}
              onToggle={() => void togglePreference('inApp')}
            />
          </div>
        </section>

        <section className="pulse-panel notification-panel" aria-labelledby="emergency-alerts-title">
          <div className="pulse-section-heading">
            <div>
              <p className="pulse-kicker">TIME-SENSITIVE UPDATES</p>
              <h2 id="emergency-alerts-title">Emergency Alerts</h2>
              <p>Control alerts for urgent nearby hospital requests.</p>
            </div>
          </div>
          <div className="notification-toggle-list">
            <PreferenceToggle
              icon={BellRing}
              label="Emergency request alerts"
              description="Alerts when hospitals submit Urgent or Emergency blood requests."
              enabled={preferences.emergency}
              disabled={savingKey === 'emergency'}
              onToggle={() => void togglePreference('emergency')}
            />
          </div>
          <div className="pulse-match-callout">
            <BellRing aria-hidden="true" />
            <span>
              <strong>Synced with hospital alerts</strong>
              <small>New Urgent or Emergency hospital requests automatically appear in your notification feed.</small>
            </span>
          </div>
        </section>

        <section className="pulse-panel notification-panel" aria-labelledby="donation-reminders-title">
          <div className="pulse-section-heading">
            <div>
              <p className="pulse-kicker">PLAN AHEAD</p>
              <h2 id="donation-reminders-title">Donation Reminders</h2>
              <p>Choose which reminders appear in your dashboard.</p>
            </div>
          </div>
          <div className="notification-toggle-list">
            <PreferenceToggle
              icon={CalendarDays}
              label="Appointment reminders"
              description="A reminder to review upcoming appointment details."
              enabled={preferences.appointmentReminder}
              disabled={savingKey === 'appointmentReminder'}
              onToggle={() => void togglePreference('appointmentReminder')}
            />
            <PreferenceToggle
              icon={Clock3}
              label="General donation reminders"
              description="Occasional prompts to check with your donation center."
              enabled={preferences.donationReminder}
              disabled={savingKey === 'donationReminder'}
              onToggle={() => void togglePreference('donationReminder')}
            />
          </div>
        </section>

        <section className="pulse-panel notification-panel" aria-labelledby="notification-history-title">
          <div className="pulse-section-heading">
            <div>
              <p className="pulse-kicker">RECENT ACTIVITY</p>
              <h2 id="notification-history-title">Notification History</h2>
              <p>Live notification feed stored in PostgreSQL.</p>
            </div>
            <span className="notification-history-count">
              <History aria-hidden="true" /> {notifications.length}
            </span>
          </div>
          <ul className="notification-history-list">
            {notifications.map((item) => {
              const Icon = getCategoryIcon(item.category)
              return (
                <li
                  className="notification-history-item"
                  key={item.id}
                  onClick={() => {
                    if (!item.isRead) void markRead(item.id)
                  }}
                >
                  <span className="notification-history-icon">
                    <Icon aria-hidden="true" />
                  </span>
                  <span className="notification-history-copy">
                    <strong>
                      {item.title} {!item.isRead ? '· Unread' : ''}
                    </strong>
                    <small>{item.detail}</small>
                    <time dateTime={item.createdAt}>{formatNotificationTime(item.createdAt)}</time>
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      </div>
    </section>
  )
}

type PreferenceToggleProps = {
  icon: typeof Mail
  label: string
  description: string
  enabled: boolean
  disabled?: boolean
  onToggle: () => void
}

function PreferenceToggle({ icon: Icon, label, description, enabled, disabled, onToggle }: PreferenceToggleProps) {
  return (
    <div className="notification-toggle-row">
      <span className="notification-toggle-icon">
        <Icon aria-hidden="true" />
      </span>
      <span className="notification-toggle-copy">
        <strong>{label}</strong>
        <small>{description}</small>
      </span>
      <button
        type="button"
        className={`notification-switch ${enabled ? 'enabled' : ''}`}
        role="switch"
        aria-checked={enabled}
        aria-label={label}
        disabled={disabled}
        onClick={onToggle}
      >
        <span />
      </button>
    </div>
  )
}
