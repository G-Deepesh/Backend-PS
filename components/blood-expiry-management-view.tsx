'use client'

import { useMemo, useState } from 'react'
import useSWR from 'swr'
import {
  AlertTriangle,
  Bell,
  BellOff,
  CalendarClock,
  Check,
  Clock3,
  Droplets,
  FileClock,
  PackageCheck,
  ShieldAlert,
  Trash2,
} from 'lucide-react'
import {
  getBloodExpiryData,
  markExpiryAlertReviewed,
  recordBloodUnitDisposal,
} from '@/app/actions/blood-expiry'

type RecordFilter = 'all' | 'soon' | 'expired' | 'disposed'

type ExpiryRecord = {
  id: string
  group: string
  component: string
  units: number
  collectionDate: string
  expiryDate: string
  location: string
  status: 'Active' | 'Disposed'
  alertReviewed: boolean
}

function isoToday() {
  return new Date().toISOString().slice(0, 10)
}

function daysUntil(date: string) {
  const target = new Date(`${date}T00:00:00Z`).getTime()
  const today = new Date(`${isoToday()}T00:00:00Z`).getTime()
  return Math.round((target - today) / 86_400_000)
}

function formatDate(date: string) {
  const [year, month, day] = date.split('-').map(Number)
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, day)),
  )
}

function expiryStatus(record: ExpiryRecord) {
  if (record.status === 'Disposed') return 'Disposed'
  const days = daysUntil(record.expiryDate)
  if (days < 0) return 'Expired'
  if (days <= 7) return 'Expiring soon'
  return 'On track'
}

function expiryCountdown(record: ExpiryRecord) {
  const days = daysUntil(record.expiryDate)
  if (days < 0) return `${Math.abs(days)} ${Math.abs(days) === 1 ? 'day' : 'days'} overdue`
  if (days === 0) return 'Expires today'
  if (days === 1) return '1 day left'
  return `${days} days left`
}

export default function BloodExpiryManagementView({ profileName }: { profileName: string }) {
  const { data, mutate } = useSWR('blood-expiry-data', getBloodExpiryData)
  const [filter, setFilter] = useState<RecordFilter>('all')
  const [message, setMessage] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  const records = data?.records ?? []
  const disposals = data?.disposals ?? []

  const activeRecords = useMemo(() => records.filter((record) => record.status === 'Active'), [records])
  const soonRecords = activeRecords.filter((record) => {
    const days = daysUntil(record.expiryDate)
    return days >= 0 && days <= 7
  })
  const expiredRecords = activeRecords.filter((record) => daysUntil(record.expiryDate) < 0)
  const soonUnits = soonRecords.reduce((sum, record) => sum + record.units, 0)
  const expiredUnits = expiredRecords.reduce((sum, record) => sum + record.units, 0)
  const totalUnits = activeRecords.reduce((sum, record) => sum + record.units, 0)

  const sortedRecords = [...records].sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))
  const visibleRecords = sortedRecords.filter((record) => {
    const disposed = record.status === 'Disposed'
    const status = expiryStatus(record)
    if (filter === 'disposed') return disposed
    if (filter === 'soon') return !disposed && status === 'Expiring soon'
    if (filter === 'expired') return !disposed && status === 'Expired'
    return !disposed
  })

  const alerts = activeRecords
    .filter((record) => {
      const days = daysUntil(record.expiryDate)
      return (days < 0 || days <= 7) && !record.alertReviewed
    })

  async function handleRecordDisposal(record: ExpiryRecord) {
    setBusyId(record.id)
    setMessage('')
    try {
      const result = await recordBloodUnitDisposal(record.id)
      if (!result.ok) {
        setMessage(result.message)
        return
      }
      await mutate()
      setMessage(`Disposal recorded for ${record.id} (${result.disposalCode}).`)
    } catch {
      setMessage('Could not record disposal right now.')
    } finally {
      setBusyId(null)
    }
  }

  async function handleDismissAlert(record: ExpiryRecord) {
    setBusyId(record.id)
    setMessage('')
    try {
      const result = await markExpiryAlertReviewed(record.id)
      if (!result.ok) {
        setMessage(result.message)
        return
      }
      await mutate()
      setMessage(`Expiry alert for ${record.id} marked as reviewed.`)
    } catch {
      setMessage('Could not update alert status.')
    } finally {
      setBusyId(null)
    }
  }

  const filters: { value: RecordFilter; label: string; count: number }[] = [
    { value: 'all', label: 'All Expiry Records', count: activeRecords.length },
    { value: 'soon', label: 'Expiring Soon', count: soonRecords.length },
    { value: 'expired', label: 'Expired Units', count: expiredRecords.length },
    { value: 'disposed', label: 'Disposal Records', count: disposals.length },
  ]

  return (
    <section className="pulse-overview blood-expiry-management" aria-labelledby="blood-expiry-title">
      <header className="pulse-overview-heading">
        <div>
          <p className="pulse-kicker">
            <span className="pulse-kicker-dot" /> BLOOD BANK OPERATIONS
          </p>
          <h1 id="blood-expiry-title">Expiry Management</h1>
          <p className="pulse-intro">Track blood-unit shelf life, review expiry alerts, and record safe disposal.</p>
        </div>
        <span className="pulse-ai-chip">
          <Droplets aria-hidden="true" /> {profileName}
        </span>
      </header>

      <div className="pulse-demo-note" role="note">
        <span className="pulse-demo-badge">Live PostgreSQL</span> Expiry records, reviewed alerts, and disposal logs persist in PostgreSQL.
      </div>

      <section className="expiry-summary" aria-label="Expiry summary">
        <article className="expiry-summary-card">
          <span className="expiry-summary-icon neutral">
            <FileClock aria-hidden="true" />
          </span>
          <span>
            <small>All expiry records</small>
            <strong>{activeRecords.length}</strong>
            <em>{totalUnits.toLocaleString()} active units tracked</em>
          </span>
        </article>
        <article className="expiry-summary-card">
          <span className="expiry-summary-icon soon">
            <Clock3 aria-hidden="true" />
          </span>
          <span>
            <small>Expiring soon · next 7 days</small>
            <strong>{soonUnits}</strong>
            <em>{soonRecords.length} unit lots to review</em>
          </span>
        </article>
        <article className="expiry-summary-card">
          <span className="expiry-summary-icon expired">
            <AlertTriangle aria-hidden="true" />
          </span>
          <span>
            <small>Expired units</small>
            <strong>{expiredUnits}</strong>
            <em>{expiredRecords.length} lots awaiting disposal</em>
          </span>
        </article>
        <article className="expiry-summary-card">
          <span className="expiry-summary-icon disposed">
            <PackageCheck aria-hidden="true" />
          </span>
          <span>
            <small>Disposal records</small>
            <strong>{disposals.length}</strong>
            <em>Recorded quality actions</em>
          </span>
        </article>
      </section>

      <section className="expiry-section" aria-labelledby="expiry-tracking-title">
        <div className="expiry-section-heading">
          <div>
            <p className="pulse-kicker">DATE MONITOR</p>
            <h2 id="expiry-tracking-title">Expiry Date Tracking</h2>
            <p>Upcoming milestones sorted by nearest expiry date.</p>
          </div>
          <span className="expiry-date-chip">
            <CalendarClock aria-hidden="true" /> {formatDate(isoToday())}
          </span>
        </div>
        <div className="expiry-timeline">
          {sortedRecords
            .filter((record) => record.status === 'Active' && daysUntil(record.expiryDate) >= 0)
            .slice(0, 5)
            .map((record) => {
              const days = daysUntil(record.expiryDate)
              return (
                <article className={`expiry-timeline-item${days <= 7 ? ' soon' : ''}`} key={record.id}>
                  <span className="expiry-timeline-dot" />
                  <div className="expiry-timeline-copy">
                    <strong>
                      {record.group} · {record.component}
                    </strong>
                    <span>
                      {record.id} · {record.units} {record.units === 1 ? 'unit' : 'units'}
                    </span>
                  </div>
                  <time dateTime={record.expiryDate}>{formatDate(record.expiryDate)}</time>
                  <span className={`expiry-countdown${days <= 7 ? ' soon' : ''}`}>{expiryCountdown(record)}</span>
                </article>
              )
            })}
        </div>
      </section>

      <section className="expiry-section" aria-labelledby="expiry-records-title">
        <div className="expiry-section-heading">
          <div>
            <p className="pulse-kicker">UNIT-LEVEL REGISTER</p>
            <h2 id="expiry-records-title">Blood Unit-wise Expiry Details</h2>
            <p>Open a view for all records, near-term expiry, expired stock, or completed disposal.</p>
          </div>
        </div>
        <div className="expiry-filter-tabs" role="group" aria-label="Filter expiry records">
          {filters.map((item) => (
            <button
              key={item.value}
              type="button"
              className={filter === item.value ? 'active' : ''}
              aria-pressed={filter === item.value}
              onClick={() => setFilter(item.value)}
            >
              {item.label}
              <span>{item.count}</span>
            </button>
          ))}
        </div>
        <div className="expiry-table-wrap">
          <table className="expiry-table">
            <thead>
              <tr>
                <th scope="col">Unit ID</th>
                <th scope="col">Blood group</th>
                <th scope="col">Component</th>
                <th scope="col">Units</th>
                <th scope="col">Collected</th>
                <th scope="col">Expiry date</th>
                <th scope="col">Storage location</th>
                <th scope="col">Status</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {visibleRecords.map((record) => {
                const disposed = record.status === 'Disposed'
                const status = expiryStatus(record)
                return (
                  <tr key={record.id}>
                    <th scope="row">
                      <span className="expiry-unit-id">{record.id}</span>
                    </th>
                    <td>
                      <span className="blood-group-mark">{record.group}</span>
                    </td>
                    <td>{record.component}</td>
                    <td>{record.units}</td>
                    <td>{formatDate(record.collectionDate)}</td>
                    <td>
                      <strong>{formatDate(record.expiryDate)}</strong>
                      <small className="expiry-date-countdown">
                        {disposed ? 'Disposal recorded' : expiryCountdown(record)}
                      </small>
                    </td>
                    <td>{record.location}</td>
                    <td>
                      <span className={`expiry-status ${status.toLowerCase().replaceAll(' ', '-')}`}>{status}</span>
                    </td>
                    <td>
                      {status === 'Expired' ? (
                        <button
                          type="button"
                          className="expiry-dispose-button"
                          disabled={busyId === record.id}
                          onClick={() => void handleRecordDisposal(record)}
                          aria-label={`Record disposal for ${record.id}`}
                        >
                          <Trash2 aria-hidden="true" /> Record disposal
                        </button>
                      ) : disposed ? (
                        <span className="expiry-action-complete">
                          <Check aria-hidden="true" /> Recorded
                        </span>
                      ) : (
                        <span className="expiry-no-action">—</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {visibleRecords.length === 0 && <p className="expiry-empty">No records in this view.</p>}
        </div>
      </section>

      {message && (
        <p className="expiry-feedback" role="status">
          {message}
        </p>
      )}

      <section className="expiry-lower-grid" aria-label="Expiry alerts and disposal records">
        <section className="expiry-section" aria-labelledby="expiry-alerts-title">
          <div className="expiry-section-heading">
            <div>
              <p className="pulse-kicker">REVIEW QUEUE</p>
              <h2 id="expiry-alerts-title">Expiry Alerts</h2>
              <p>Lots that expire within 7 days or are already expired.</p>
            </div>
            <span className="expiry-alert-count">
              <Bell aria-hidden="true" /> {alerts.length} active
            </span>
          </div>
          {alerts.length ? (
            <div className="expiry-alert-list">
              {alerts.map((record) => {
                const expired = daysUntil(record.expiryDate) < 0
                return (
                  <article className={`expiry-alert-item${expired ? ' expired' : ''}`} key={record.id}>
                    <span className="expiry-alert-icon">
                      {expired ? <ShieldAlert aria-hidden="true" /> : <Bell aria-hidden="true" />}
                    </span>
                    <div className="expiry-alert-copy">
                      <strong>{expired ? 'Expired stock requires review' : 'Unit expiry approaching'}</strong>
                      <span>
                        {record.group} · {record.component} · {record.id} · {record.units}{' '}
                        {record.units === 1 ? 'unit' : 'units'}
                      </span>
                      <small>
                        {expired
                          ? expiryCountdown(record)
                          : `Expires ${formatDate(record.expiryDate)} · ${expiryCountdown(record)}`}
                      </small>
                    </div>
                    <button
                      type="button"
                      className="expiry-dismiss-button"
                      disabled={busyId === record.id}
                      onClick={() => void handleDismissAlert(record)}
                      aria-label={`Mark alert for ${record.id} as reviewed`}
                    >
                      <BellOff aria-hidden="true" />
                      <span>Review</span>
                    </button>
                  </article>
                )
              })}
            </div>
          ) : (
            <p className="expiry-empty">No active expiry alerts.</p>
          )}
        </section>

        <section className="expiry-section" aria-labelledby="disposal-records-title">
          <div className="expiry-section-heading">
            <div>
              <p className="pulse-kicker">QUALITY LOG</p>
              <h2 id="disposal-records-title">Disposal Records</h2>
              <p>Expired stock recorded for removal from inventory.</p>
            </div>
            <span className="expiry-date-chip">
              <PackageCheck aria-hidden="true" /> {disposals.length} records
            </span>
          </div>
          {disposals.length ? (
            <div className="expiry-disposal-list">
              {disposals.map((record) => (
                <article className="expiry-disposal-row" key={record.id}>
                  <span className="expiry-disposal-icon">
                    <PackageCheck aria-hidden="true" />
                  </span>
                  <div className="expiry-disposal-copy">
                    <strong>{record.product}</strong>
                    <span>
                      {record.units} {record.units === 1 ? 'unit' : 'units'} · {formatDate(record.disposedDate)}
                    </span>
                    <small>{record.reason}</small>
                  </div>
                  <span className="expiry-disposal-id">{record.id}</span>
                </article>
              ))}
            </div>
          ) : (
            <p className="expiry-empty">Disposal actions will appear here after expired units are recorded.</p>
          )}
        </section>
      </section>
    </section>
  )
}
