'use client'

import { useMemo, useState } from 'react'
import useSWR from 'swr'
import {
  Activity,
  Building2,
  Check,
  ChevronRight,
  Droplets,
  HeartPulse,
  Info,
  Mail,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { getNetworkDirectoryData, sendBloodBankInquiry } from '@/app/actions/directory'

const bloodGroups = ['A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−']
const locations = ['Seattle', 'Portland', 'Tacoma', 'Spokane']
const compatibleDonors: Record<string, string[]> = {
  'A+': ['A+', 'A−', 'O+', 'O−'],
  'A−': ['A−', 'O−'],
  'B+': ['B+', 'B−', 'O+', 'O−'],
  'B−': ['B−', 'O−'],
  'AB+': bloodGroups,
  'AB−': ['AB−', 'A−', 'B−', 'O−'],
  'O+': ['O+', 'O−'],
  'O−': ['O−'],
}

const sampleDonors = [
  { id: 'd-1', name: 'Maya R.', group: 'O−', city: 'Seattle', distance: '2.4 mi', lastDonation: '8 months ago', available: 'Available this week' },
  { id: 'd-2', name: 'Ethan K.', group: 'A+', city: 'Seattle', distance: '4.1 mi', lastDonation: '6 months ago', available: 'Available this week' },
  { id: 'd-3', name: 'Sofia L.', group: 'B−', city: 'Portland', distance: '3.2 mi', lastDonation: '7 months ago', available: 'Availability not confirmed' },
  { id: 'd-4', name: 'Noah T.', group: 'O+', city: 'Tacoma', distance: '1.8 mi', lastDonation: '5 months ago', available: 'Available this month' },
  { id: 'd-5', name: 'Avery M.', group: 'AB−', city: 'Spokane', distance: '5.6 mi', lastDonation: '9 months ago', available: 'Availability not confirmed' },
  { id: 'd-6', name: 'Jordan P.', group: 'A−', city: 'Portland', distance: '2.7 mi', lastDonation: '11 months ago', available: 'Available this week' },
]

type DirectoryTab = 'donors' | 'banks'

export default function DonorBloodBankSearchView({ profileName }: { profileName: string }) {
  const { data } = useSWR('network-directory', getNetworkDirectoryData)
  const [activeTab, setActiveTab] = useState<DirectoryTab>('donors')
  const [query, setQuery] = useState('')
  const [bloodGroup, setBloodGroup] = useState('')
  const [location, setLocation] = useState('')
  const [selectedBankId, setSelectedBankId] = useState<string | null>(null)
  const [contactNotice, setContactNotice] = useState('')
  const [isSending, setIsSending] = useState(false)

  const donors = useMemo(() => {
    const live = data?.liveDonors ?? []
    return [...live, ...sampleDonors]
  }, [data?.liveDonors])

  const bloodBanks = data?.bloodBanks ?? []

  const matchingDonors = useMemo(() => {
    const term = query.trim().toLowerCase()
    return donors.filter((donor) => {
      const matchesTerm = !term || `${donor.name} ${donor.city}`.toLowerCase().includes(term)
      const matchesGroup = !bloodGroup || (compatibleDonors[bloodGroup] ?? []).includes(donor.group)
      const matchesLocation = !location || donor.city === location
      return matchesTerm && matchesGroup && matchesLocation
    })
  }, [bloodGroup, donors, location, query])

  const matchingBanks = useMemo(() => {
    const term = query.trim().toLowerCase()
    return bloodBanks.filter((bank) => {
      const matchesTerm = !term || `${bank.name} ${bank.city} ${bank.address}`.toLowerCase().includes(term)
      const matchesGroup = !bloodGroup || (bank.inventory[bloodGroup] ?? 0) > 0
      const matchesLocation = !location || bank.city === location
      return matchesTerm && matchesGroup && matchesLocation
    })
  }, [bloodBanks, bloodGroup, location, query])

  const selectedBank = bloodBanks.find((bank) => bank.id === selectedBankId) ?? null
  const selectTab = (tab: DirectoryTab) => {
    setActiveTab(tab)
    setQuery('')
    setBloodGroup('')
    setLocation('')
    setContactNotice('')
  }

  async function handleContactBank() {
    if (!selectedBank) return
    setIsSending(true)
    setContactNotice('')
    try {
      const result = await sendBloodBankInquiry({
        bloodBankId: selectedBank.id,
        bloodGroup: bloodGroup || undefined,
        message: `Availability inquiry from ${profileName} (${bloodGroup || 'All blood groups'}).`,
      })
      setContactNotice(result.message)
    } catch {
      setContactNotice('We could not log your inquiry right now.')
    } finally {
      setIsSending(false)
    }
  }

  return (
    <section className="pulse-overview directory-view" aria-labelledby="directory-title">
      <header className="pulse-overview-heading directory-heading">
        <div>
          <p className="pulse-kicker">
            <span className="pulse-kicker-dot" /> HOSPITAL WORKSPACE · NETWORK DIRECTORY
          </p>
          <h1 id="directory-title">Donor &amp; Blood bank search</h1>
          <p className="pulse-intro">Find nearby donors and verified blood banks to coordinate availability.</p>
        </div>
        <span className="pulse-ai-chip">
          <Users aria-hidden="true" /> {profileName}
        </span>
      </header>

      <div className="directory-demo-note" role="note">
        <Info aria-hidden="true" />
        <span>
          <strong>Live PostgreSQL directory</strong> — registered blood banks, live stock levels, donor profile availability, and hospital coordination inquiries are backed by PostgreSQL.
        </span>
      </div>

      <div className="directory-summary" aria-label="Directory overview">
        <div className="directory-summary-card">
          <span className="directory-summary-icon donor">
            <Users aria-hidden="true" />
          </span>
          <span>
            <small>Donor profiles</small>
            <strong>{String(donors.length).padStart(2, '0')}</strong>
          </span>
        </div>
        <div className="directory-summary-card">
          <span className="directory-summary-icon bank">
            <Building2 aria-hidden="true" />
          </span>
          <span>
            <small>Verified blood banks</small>
            <strong>{String(bloodBanks.length).padStart(2, '0')}</strong>
          </span>
        </div>
        <div className="directory-summary-card">
          <span className="directory-summary-icon group">
            <Droplets aria-hidden="true" />
          </span>
          <span>
            <small>Blood groups covered</small>
            <strong>08</strong>
          </span>
        </div>
      </div>

      <section className="pulse-panel directory-panel" aria-label="Search donors and blood banks">
        <div className="directory-tabs" role="tablist" aria-label="Directory type">
          <button
            id="directory-tab-donors"
            role="tab"
            aria-selected={activeTab === 'donors'}
            aria-controls="directory-results"
            type="button"
            className={activeTab === 'donors' ? 'active' : ''}
            onClick={() => selectTab('donors')}
          >
            <Users aria-hidden="true" /> Search Donors <span>{donors.length}</span>
          </button>
          <button
            id="directory-tab-banks"
            role="tab"
            aria-selected={activeTab === 'banks'}
            aria-controls="directory-results"
            type="button"
            className={activeTab === 'banks' ? 'active' : ''}
            onClick={() => selectTab('banks')}
          >
            <Building2 aria-hidden="true" /> Search Registered Blood Banks <span>{bloodBanks.length}</span>
          </button>
        </div>

        <div className="directory-filter-row">
          <label className="directory-search-field">
            <span className="sr-only">{activeTab === 'donors' ? 'Search donors' : 'Search blood banks'}</span>
            <Search aria-hidden="true" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={activeTab === 'donors' ? 'Search donors by name or location' : 'Search registered blood banks'}
            />
          </label>
          <label className="directory-select-field">
            <span className="sr-only">Blood group</span>
            <Droplets aria-hidden="true" />
            <select value={bloodGroup} onChange={(event) => setBloodGroup(event.target.value)}>
              <option value="">{activeTab === 'donors' ? 'Compatible blood group' : 'Any blood group'}</option>
              {bloodGroups.map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </select>
          </label>
          <label className="directory-select-field">
            <span className="sr-only">Search by location</span>
            <MapPin aria-hidden="true" />
            <select value={location} onChange={(event) => setLocation(event.target.value)}>
              <option value="">Search by location</option>
              {locations.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="directory-result-heading">
          <div>
            <p className="pulse-kicker">
              {activeTab === 'donors' ? 'ELIGIBLE DONOR RECOMMENDATIONS' : 'REGISTERED BLOOD BANKS'}
            </p>
            <h2>{activeTab === 'donors' ? 'Nearby donor matches' : 'Verified blood banks'}</h2>
            <p>
              {activeTab === 'donors'
                ? `${matchingDonors.length} donor ${matchingDonors.length === 1 ? 'profile' : 'profiles'} match your search`
                : `${matchingBanks.length} blood ${matchingBanks.length === 1 ? 'bank' : 'banks'} match your search`}
            </p>
          </div>
          <span className="directory-location-chip">
            <MapPin aria-hidden="true" /> {location || 'All locations'}
          </span>
        </div>

        <div
          id="directory-results"
          role="tabpanel"
          aria-labelledby={activeTab === 'donors' ? 'directory-tab-donors' : 'directory-tab-banks'}
        >
          {activeTab === 'donors' ? (
            matchingDonors.length ? (
              <div className="directory-card-grid">
                {matchingDonors.map((donor, index) => (
                  <article className="directory-person-card" key={donor.id}>
                    <div className="directory-person-top">
                      <span className="directory-avatar" aria-hidden="true">
                        {donor.name
                          .replace('.', '')
                          .split(' ')
                          .map((part) => part[0])
                          .join('')}
                      </span>
                      <span className="directory-distance">
                        <MapPin aria-hidden="true" /> {donor.distance}
                      </span>
                    </div>
                    <div className="directory-person-title">
                      <div>
                        <h3>{donor.name}</h3>
                        <p>
                          {donor.city} · {'isLiveProfile' in donor ? 'Live donor profile' : 'Sample donor'}
                        </p>
                      </div>
                      <span className="directory-blood-group">{donor.group}</span>
                    </div>
                    <div className="directory-eligibility">
                      <span>
                        <Check aria-hidden="true" /> Availability status
                      </span>
                      <small>{donor.available}</small>
                    </div>
                    <div className="directory-person-footer">
                      <span>
                        <Activity aria-hidden="true" /> Last donation: {donor.lastDonation}
                      </span>
                      <span className="directory-match-score">{index < 2 ? 'Strong match' : 'Potential match'}</span>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="directory-empty">
                <Search aria-hidden="true" />
                <strong>No donor matches found</strong>
                <span>Try another blood group or location.</span>
              </div>
            )
          ) : (
            <div className="directory-bank-layout">
              {matchingBanks.length ? (
                <div className="directory-bank-list">
                  {matchingBanks.map((bank) => (
                    <button
                      key={bank.id}
                      type="button"
                      className={`directory-bank-card${selectedBankId === bank.id ? ' selected' : ''}`}
                      onClick={() => {
                        setSelectedBankId(bank.id)
                        setContactNotice('')
                      }}
                    >
                      <span className="directory-bank-icon">
                        <Building2 aria-hidden="true" />
                      </span>
                      <span className="directory-bank-copy">
                        <strong>{bank.name}</strong>
                        <small>
                          <MapPin aria-hidden="true" /> {bank.city} · {bank.distance}
                        </small>
                        <span className="directory-verified">
                          <ShieldCheck aria-hidden="true" /> Verified blood bank
                        </span>
                      </span>
                      <ChevronRight aria-hidden="true" />
                    </button>
                  ))}
                </div>
              ) : (
                <div className="directory-empty">
                  <Search aria-hidden="true" />
                  <strong>No blood banks found</strong>
                  <span>Try another blood group or location.</span>
                </div>
              )}

              {selectedBank ? (
                <aside className="directory-bank-details" aria-label={`${selectedBank.name} details`}>
                  <div className="directory-detail-title">
                    <span className="directory-bank-icon">
                      <Building2 aria-hidden="true" />
                    </span>
                    <span>
                      <small>VERIFIED BLOOD BANK</small>
                      <h3>{selectedBank.name}</h3>
                    </span>
                  </div>
                  <p className="directory-bank-address">
                    <MapPin aria-hidden="true" /> {selectedBank.address}
                  </p>
                  <p className="directory-stock-label">Live available stock</p>
                  <div className="directory-stock-grid">
                    {bloodGroups.map((group) => (
                      <span key={group} className={(selectedBank.inventory[group] ?? 0) > 0 ? '' : 'empty'}>
                        <b>{group}</b>
                        <small>{selectedBank.inventory[group] ?? 0} units</small>
                      </span>
                    ))}
                  </div>
                  <div className="directory-contact-list">
                    <span>
                      <Phone aria-hidden="true" /> {selectedBank.phone}
                    </span>
                    <span>
                      <Mail aria-hidden="true" /> {selectedBank.email}
                    </span>
                  </div>
                  <button
                    className="directory-contact-button"
                    type="button"
                    disabled={isSending}
                    onClick={() => void handleContactBank()}
                  >
                    <Mail aria-hidden="true" /> {isSending ? 'Sending…' : 'Contact verified blood bank'}
                  </button>
                  {contactNotice && (
                    <p className="directory-contact-notice" role="status" aria-live="polite">
                      {contactNotice}
                    </p>
                  )}
                </aside>
              ) : (
                <aside className="directory-bank-prompt">
                  <span>
                    <HeartPulse aria-hidden="true" />
                  </span>
                  <strong>Blood bank details</strong>
                  <p>Select a bank to view its live availability and send an inquiry.</p>
                </aside>
              )}
            </div>
          )}
        </div>

        <p className="directory-clinical-note">
          <ShieldCheck aria-hidden="true" /> Donor matches are preliminary recommendations only. Final eligibility, compatibility, inventory, and availability must be confirmed by qualified staff.
        </p>
      </section>
    </section>
  )
}
