import { and, desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { ensureSeeded } from '@/lib/db/seed'
import {
  bloodBanks,
  donationRecords,
  donorNotificationPreferences,
  donorNotifications,
  donorProfiles,
  donorRequestResponses,
  hospitalBloodRequests,
  hospitalDeliveryTracking,
} from '@/lib/db/schema'
import { isBloodGroup } from '@/lib/hospital-blood-request-options'
import {
  isDonationType,
  isDonorAvailability,
  isUuid,
  normalizeText,
  type DonorAvailability,
} from '@/lib/services/validation'

export const DONOR_WORKSPACE_ID = 'donor-workspace'
const HOSPITAL_WORKSPACE_USER_ID = 'hospital-workspace'
const CLOSED_DELIVERY_STATUSES = ['Received', 'Completed', 'Cancelled']

export type DonorProfileDTO = {
  donorId: string
  name: string
  dateOfBirth: string
  bloodGroup: string
  email: string
  phone: string
  address: string
  city: string
  state: string
  postalCode: string
  aadhaarLast4: string
  aadhaarStatus: string
  availability: DonorAvailability
  photoDataUrl: string
  updatedAt: string
}

export type DonorNotificationPreferencesDTO = {
  email: boolean
  whatsapp: boolean
  inApp: boolean
  emergency: boolean
  appointmentReminder: boolean
  donationReminder: boolean
}

export async function getDonorProfileService(): Promise<DonorProfileDTO> {
  await ensureSeeded()

  const [profile] = await db
    .select()
    .from(donorProfiles)
    .where(eq(donorProfiles.donorId, DONOR_WORKSPACE_ID))
    .limit(1)

  if (!profile) {
    const [created] = await db
      .insert(donorProfiles)
      .values({ donorId: DONOR_WORKSPACE_ID, name: 'Alex Morgan' })
      .returning()
    return {
      donorId: created.donorId,
      name: created.name,
      dateOfBirth: created.dateOfBirth,
      bloodGroup: created.bloodGroup,
      email: created.email,
      phone: created.phone,
      address: created.address,
      city: created.city,
      state: created.state,
      postalCode: created.postalCode,
      aadhaarLast4: created.aadhaarLast4,
      aadhaarStatus: created.aadhaarStatus,
      availability: (created.availability as DonorAvailability) ?? 'available',
      photoDataUrl: created.photoDataUrl,
      updatedAt: created.updatedAt.toISOString(),
    }
  }

  return {
    donorId: profile.donorId,
    name: profile.name,
    dateOfBirth: profile.dateOfBirth,
    bloodGroup: profile.bloodGroup,
    email: profile.email,
    phone: profile.phone,
    address: profile.address,
    city: profile.city,
    state: profile.state,
    postalCode: profile.postalCode,
    aadhaarLast4: profile.aadhaarLast4,
    aadhaarStatus: profile.aadhaarStatus,
    availability: (profile.availability as DonorAvailability) ?? 'available',
    photoDataUrl: profile.photoDataUrl,
    updatedAt: profile.updatedAt.toISOString(),
  }
}

export async function saveDonorProfileService(input: {
  name: unknown
  dateOfBirth?: unknown
  bloodGroup?: unknown
  email?: unknown
  phone?: unknown
  address?: unknown
  city?: unknown
  state?: unknown
  postalCode?: unknown
  photoDataUrl?: unknown
}) {
  const name = normalizeText(input.name, 120)
  if (!name) {
    return { ok: false as const, message: 'Enter your full name before saving.' }
  }

  const bloodGroup = normalizeText(input.bloodGroup, 10)
  if (bloodGroup && !isBloodGroup(bloodGroup)) {
    return { ok: false as const, message: 'Choose a valid blood group.' }
  }

  const dateOfBirth = normalizeText(input.dateOfBirth, 20)
  if (dateOfBirth && !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
    return { ok: false as const, message: 'Enter a valid date of birth.' }
  }

  const photoDataUrl = typeof input.photoDataUrl === 'string' && input.photoDataUrl.length <= 700_000
    ? input.photoDataUrl
    : undefined

  await ensureSeeded()

  try {
    const [updated] = await db
      .insert(donorProfiles)
      .values({
        donorId: DONOR_WORKSPACE_ID,
        name,
        dateOfBirth,
        bloodGroup,
        email: normalizeText(input.email, 160),
        phone: normalizeText(input.phone, 40),
        address: normalizeText(input.address, 250),
        city: normalizeText(input.city, 100),
        state: normalizeText(input.state, 100),
        postalCode: normalizeText(input.postalCode, 20),
        ...(photoDataUrl !== undefined ? { photoDataUrl } : {}),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: donorProfiles.donorId,
        set: {
          name,
          dateOfBirth,
          bloodGroup,
          email: normalizeText(input.email, 160),
          phone: normalizeText(input.phone, 40),
          address: normalizeText(input.address, 250),
          city: normalizeText(input.city, 100),
          state: normalizeText(input.state, 100),
          postalCode: normalizeText(input.postalCode, 20),
          ...(photoDataUrl !== undefined ? { photoDataUrl } : {}),
          updatedAt: new Date(),
        },
      })
      .returning()

    return {
      ok: true as const,
      profile: {
        donorId: updated.donorId,
        name: updated.name,
        dateOfBirth: updated.dateOfBirth,
        bloodGroup: updated.bloodGroup,
        email: updated.email,
        phone: updated.phone,
        address: updated.address,
        city: updated.city,
        state: updated.state,
        postalCode: updated.postalCode,
        aadhaarLast4: updated.aadhaarLast4,
        aadhaarStatus: updated.aadhaarStatus,
        availability: (updated.availability as DonorAvailability) ?? 'available',
        photoDataUrl: updated.photoDataUrl,
        updatedAt: updated.updatedAt.toISOString(),
      },
    }
  } catch {
    return { ok: false as const, message: 'We could not save your donor profile. Please try again.' }
  }
}

export async function verifyDonorAadhaarFormatService(aadhaarNumber: unknown) {
  const digits = typeof aadhaarNumber === 'string' ? aadhaarNumber.trim() : ''
  if (!/^\d{12}$/.test(digits)) {
    return {
      ok: false as const,
      aadhaarStatus: 'Not verified',
      message: 'Not verified. Enter exactly 12 digits; letters are not accepted.',
    }
  }

  await ensureSeeded()
  const aadhaarLast4 = digits.slice(-4)

  try {
    await db
      .insert(donorProfiles)
      .values({
        donorId: DONOR_WORKSPACE_ID,
        aadhaarLast4,
        aadhaarStatus: 'Format accepted',
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: donorProfiles.donorId,
        set: {
          aadhaarLast4,
          aadhaarStatus: 'Format accepted',
          updatedAt: new Date(),
        },
      })

    return {
      ok: true as const,
      aadhaarLast4,
      aadhaarStatus: 'Format accepted',
      message: `Format accepted (ending in ${aadhaarLast4}). Identity verification is confirmed by your center.`,
    }
  } catch {
    return {
      ok: false as const,
      aadhaarStatus: 'Not verified',
      message: 'We could not update Aadhaar status right now.',
    }
  }
}

export async function updateDonorAvailabilityService(availability: unknown) {
  if (typeof availability !== 'string' || !isDonorAvailability(availability)) {
    return { ok: false as const, message: 'Choose either available or unavailable.' }
  }

  await ensureSeeded()

  try {
    const [updated] = await db
      .insert(donorProfiles)
      .values({
        donorId: DONOR_WORKSPACE_ID,
        availability,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: donorProfiles.donorId,
        set: { availability, updatedAt: new Date() },
      })
      .returning({ availability: donorProfiles.availability })

    return { ok: true as const, availability: updated.availability as DonorAvailability }
  } catch {
    return { ok: false as const, message: 'We could not update your availability. Please try again.' }
  }
}

export async function getDonationHistoryService() {
  await ensureSeeded()

  const [profile, rows, banks] = await Promise.all([
    getDonorProfileService(),
    db
      .select()
      .from(donationRecords)
      .where(eq(donationRecords.donorId, DONOR_WORKSPACE_ID))
      .orderBy(desc(donationRecords.donationDate)),
    db.select({ id: bloodBanks.id, name: bloodBanks.name, city: bloodBanks.city }).from(bloodBanks),
  ])

  const completed = rows.filter((row) => row.status === 'Completed')
  const scheduled = rows
    .filter((row) => row.status === 'Scheduled')
    .sort((a, b) => a.donationDate.getTime() - b.donationDate.getTime())

  const lastCompleted = completed[0] ?? null
  const nextEligibleDate = lastCompleted
    ? new Date(lastCompleted.donationDate.getTime() + 56 * 86_400_000)
    : null

  return {
    profile,
    totalCompleted: completed.length,
    upcomingCount: scheduled.length,
    livesImpactedEstimate: completed.length * 3,
    nextEligibleDate: nextEligibleDate ? nextEligibleDate.toISOString() : null,
    upcomingAppointment: scheduled[0]
      ? {
          id: scheduled[0].id,
          recordCode: scheduled[0].recordCode,
          centerName: scheduled[0].centerName,
          donationType: scheduled[0].donationType,
          donationDate: scheduled[0].donationDate.toISOString(),
          status: scheduled[0].status,
          notes: scheduled[0].notes,
        }
      : null,
    scheduledAppointments: scheduled.map((row) => ({
      id: row.id,
      recordCode: row.recordCode,
      centerName: row.centerName,
      donationType: row.donationType,
      donationDate: row.donationDate.toISOString(),
      status: row.status,
      notes: row.notes,
    })),
    completedDonations: completed.map((row) => ({
      id: row.id,
      recordCode: row.recordCode,
      centerName: row.centerName,
      donationType: row.donationType,
      units: row.units,
      donationDate: row.donationDate.toISOString(),
      status: row.status,
      notes: row.notes,
    })),
    centers: banks,
  }
}

export async function scheduleDonationAppointmentService(input: {
  centerName: unknown
  donationType: unknown
  donationDate: unknown
  notes?: unknown
}) {
  const centerName = normalizeText(input.centerName, 160) || 'Evergreen Community Blood Center'
  const donationType = typeof input.donationType === 'string' && isDonationType(input.donationType)
    ? input.donationType
    : 'Whole blood'
  const dateString = typeof input.donationDate === 'string' ? input.donationDate.trim() : ''
  const donationDate = dateString ? new Date(dateString) : new Date(Date.now() + 7 * 86_400_000)

  if (Number.isNaN(donationDate.getTime()) || donationDate.getTime() <= Date.now()) {
    return { ok: false as const, message: 'Choose a future date and time for your appointment.' }
  }

  await ensureSeeded()

  try {
    const banks = await db.select().from(bloodBanks)
    const matchedBank = banks.find((bank) => bank.name.toLowerCase() === centerName.toLowerCase()) ?? banks[0]
    const recordCode = String(Math.floor(1000 + Math.random() * 9000))

    const [created] = await db
      .insert(donationRecords)
      .values({
        recordCode,
        donorId: DONOR_WORKSPACE_ID,
        bloodBankId: matchedBank?.id ?? null,
        centerName: matchedBank?.name ?? centerName,
        donationType,
        units: 1,
        status: 'Scheduled',
        donationDate,
        notes: normalizeText(input.notes, 200) || 'Scheduled via Donor dashboard',
      })
      .returning()

    await db.insert(donorNotifications).values({
      donorId: DONOR_WORKSPACE_ID,
      title: 'Donation appointment scheduled',
      detail: `${donationType} visit at ${created.centerName} on ${donationDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`,
      category: 'appointment',
      isRead: false,
    })

    return {
      ok: true as const,
      appointment: {
        id: created.id,
        recordCode: created.recordCode,
        centerName: created.centerName,
        donationType: created.donationType,
        donationDate: created.donationDate.toISOString(),
        status: created.status,
        notes: created.notes,
      },
    }
  } catch {
    return { ok: false as const, message: 'We could not schedule this appointment. Please try again.' }
  }
}

export async function cancelDonationAppointmentService(appointmentId: string) {
  if (!isUuid(appointmentId)) {
    return { ok: false as const, message: 'Choose a valid appointment.' }
  }

  await ensureSeeded()

  try {
    const [updated] = await db
      .update(donationRecords)
      .set({ status: 'Cancelled' })
      .where(
        and(
          eq(donationRecords.id, appointmentId),
          eq(donationRecords.donorId, DONOR_WORKSPACE_ID),
          eq(donationRecords.status, 'Scheduled'),
        ),
      )
      .returning({ id: donationRecords.id })

    if (!updated) {
      return { ok: false as const, message: 'Scheduled appointment not found.' }
    }

    return { ok: true as const }
  } catch {
    return { ok: false as const, message: 'We could not cancel this appointment.' }
  }
}

export async function getDonorNotificationsDataService() {
  await ensureSeeded()

  const [prefRow, notifications] = await Promise.all([
    db
      .select()
      .from(donorNotificationPreferences)
      .where(eq(donorNotificationPreferences.donorId, DONOR_WORKSPACE_ID))
      .limit(1),
    db
      .select()
      .from(donorNotifications)
      .where(eq(donorNotifications.donorId, DONOR_WORKSPACE_ID))
      .orderBy(desc(donorNotifications.createdAt))
      .limit(25),
  ])

  const prefs = prefRow[0]

  return {
    preferences: {
      email: prefs?.email ?? true,
      whatsapp: prefs?.whatsapp ?? false,
      inApp: prefs?.inApp ?? true,
      emergency: prefs?.emergency ?? true,
      appointmentReminder: prefs?.appointmentReminder ?? true,
      donationReminder: prefs?.donationReminder ?? false,
    } satisfies DonorNotificationPreferencesDTO,
    notifications: notifications.map((item) => ({
      id: item.id,
      title: item.title,
      detail: item.detail,
      category: item.category,
      isRead: item.isRead,
      createdAt: item.createdAt.toISOString(),
    })),
  }
}

export async function updateDonorNotificationPreferencesService(
  patch: Partial<Record<keyof DonorNotificationPreferencesDTO, unknown>>,
) {
  await ensureSeeded()

  const current = await getDonorNotificationsDataService()
  const next: DonorNotificationPreferencesDTO = {
    email: typeof patch.email === 'boolean' ? patch.email : current.preferences.email,
    whatsapp: typeof patch.whatsapp === 'boolean' ? patch.whatsapp : current.preferences.whatsapp,
    inApp: typeof patch.inApp === 'boolean' ? patch.inApp : current.preferences.inApp,
    emergency: typeof patch.emergency === 'boolean' ? patch.emergency : current.preferences.emergency,
    appointmentReminder:
      typeof patch.appointmentReminder === 'boolean'
        ? patch.appointmentReminder
        : current.preferences.appointmentReminder,
    donationReminder:
      typeof patch.donationReminder === 'boolean'
        ? patch.donationReminder
        : current.preferences.donationReminder,
  }

  try {
    await db
      .insert(donorNotificationPreferences)
      .values({
        donorId: DONOR_WORKSPACE_ID,
        ...next,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: donorNotificationPreferences.donorId,
        set: {
          ...next,
          updatedAt: new Date(),
        },
      })

    return { ok: true as const, preferences: next }
  } catch {
    return { ok: false as const, message: 'We could not save notification preferences.' }
  }
}

export async function markDonorNotificationReadService(notificationId: string) {
  if (!isUuid(notificationId)) {
    return { ok: false as const, message: 'Invalid notification ID.' }
  }

  await ensureSeeded()

  try {
    await db
      .update(donorNotifications)
      .set({ isRead: true })
      .where(and(eq(donorNotifications.id, notificationId), eq(donorNotifications.donorId, DONOR_WORKSPACE_ID)))
    return { ok: true as const }
  } catch {
    return { ok: false as const, message: 'Could not update notification.' }
  }
}

export async function getOpenRequestsForDonorsService() {
  await ensureSeeded()

  const [rows, responses] = await Promise.all([
    db
      .select({
        id: hospitalBloodRequests.id,
        bloodGroup: hospitalBloodRequests.bloodGroup,
        bloodComponent: hospitalBloodRequests.bloodComponent,
        requiredUnits: hospitalBloodRequests.requiredUnits,
        requiredAt: hospitalBloodRequests.requiredAt,
        priority: hospitalBloodRequests.priority,
        createdAt: hospitalBloodRequests.createdAt,
        deliveryStatus: hospitalDeliveryTracking.deliveryStatus,
      })
      .from(hospitalBloodRequests)
      .leftJoin(
        hospitalDeliveryTracking,
        and(
          eq(hospitalDeliveryTracking.requestId, hospitalBloodRequests.id),
          eq(hospitalDeliveryTracking.userId, HOSPITAL_WORKSPACE_USER_ID),
        ),
      )
      .where(eq(hospitalBloodRequests.userId, HOSPITAL_WORKSPACE_USER_ID))
      .orderBy(desc(hospitalBloodRequests.createdAt)),
    db
      .select({ requestId: donorRequestResponses.requestId })
      .from(donorRequestResponses)
      .where(eq(donorRequestResponses.donorId, DONOR_WORKSPACE_ID)),
  ])

  const respondedIds = new Set(responses.map((response) => response.requestId))

  return rows
    .filter((row) => !CLOSED_DELIVERY_STATUSES.includes(row.deliveryStatus ?? 'Pending'))
    .map((row) => ({
      id: row.id,
      bloodGroup: row.bloodGroup,
      bloodComponent: row.bloodComponent,
      requiredUnits: row.requiredUnits,
      priority: row.priority,
      requiredAt: row.requiredAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
      hasResponded: respondedIds.has(row.id),
    }))
}

export async function respondToHospitalRequestService(requestId: string) {
  if (!isUuid(requestId)) {
    return { ok: false as const, message: 'Choose a valid request.' }
  }

  await ensureSeeded()

  const [request] = await db
    .select({
      id: hospitalBloodRequests.id,
      bloodGroup: hospitalBloodRequests.bloodGroup,
      bloodComponent: hospitalBloodRequests.bloodComponent,
    })
    .from(hospitalBloodRequests)
    .where(
      and(
        eq(hospitalBloodRequests.id, requestId),
        eq(hospitalBloodRequests.userId, HOSPITAL_WORKSPACE_USER_ID),
      ),
    )
    .limit(1)

  if (!request) {
    return { ok: false as const, message: 'That request could not be found.' }
  }

  try {
    await db
      .insert(donorRequestResponses)
      .values({ donorId: DONOR_WORKSPACE_ID, requestId })
      .onConflictDoNothing({ target: [donorRequestResponses.donorId, donorRequestResponses.requestId] })

    await db.insert(donorNotifications).values({
      donorId: DONOR_WORKSPACE_ID,
      title: `Response sent for ${request.bloodGroup} request`,
      detail: `Hospital notified of your response for ${request.bloodComponent} (HR-${request.id.slice(0, 8).toUpperCase()}).`,
      category: 'system',
      isRead: false,
    })

    return { ok: true as const }
  } catch {
    return { ok: false as const, message: 'We could not record your response. Please try again.' }
  }
}

export async function withdrawHospitalRequestResponseService(requestId: string) {
  if (!isUuid(requestId)) {
    return { ok: false as const, message: 'Choose a valid request.' }
  }

  await ensureSeeded()

  try {
    await db
      .delete(donorRequestResponses)
      .where(
        and(
          eq(donorRequestResponses.requestId, requestId),
          eq(donorRequestResponses.donorId, DONOR_WORKSPACE_ID),
        ),
      )
    return { ok: true as const }
  } catch {
    return { ok: false as const, message: 'We could not update your response. Please try again.' }
  }
}
