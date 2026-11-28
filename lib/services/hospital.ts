import { and, count, desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { ensureSeeded } from '@/lib/db/seed'
import {
  donorNotifications,
  donorRequestResponses,
  hospitalAlertPreferences,
  hospitalBloodRequests,
  hospitalDeliveryTracking,
} from '@/lib/db/schema'
import { isBloodComponent, isBloodGroup, isRequestPriority } from '@/lib/hospital-blood-request-options'
import { type DeliveryStatus } from '@/lib/hospital-delivery-statuses'
import {
  isDeliveryStatus,
  isHospitalAlertType,
  isUuid,
  parseIntInRange,
  type HospitalAlertType,
} from '@/lib/services/validation'

export const HOSPITAL_WORKSPACE_USER_ID = 'hospital-workspace'
const DONOR_WORKSPACE_ID = 'donor-workspace'

export type SavedHospitalBloodRequest = {
  id: string
  bloodGroup: string
  bloodComponent: string
  requiredUnits: number
  requiredAt: string
  priority: string
  status: string
  createdAt: string
}

export async function createHospitalBloodRequestService(input: {
  bloodGroup: unknown
  bloodComponent: unknown
  requiredUnits: unknown
  requiredAt: unknown
  priority: unknown
}): Promise<{ ok: true; request: SavedHospitalBloodRequest } | { ok: false; message: string }> {
  const bloodGroup = typeof input.bloodGroup === 'string' ? input.bloodGroup.trim() : ''
  const bloodComponent = typeof input.bloodComponent === 'string' ? input.bloodComponent.trim() : ''
  const priority = typeof input.priority === 'string' ? input.priority.trim() : ''

  if (!isBloodGroup(bloodGroup)) {
    return { ok: false, message: 'Choose a valid blood group.' }
  }

  if (!isBloodComponent(bloodComponent)) {
    return { ok: false, message: 'Choose a valid blood component.' }
  }

  const requiredUnits = parseIntInRange(input.requiredUnits, 1, 10000)
  if (requiredUnits === null) {
    return { ok: false, message: 'Enter a whole number of units between 1 and 10,000.' }
  }

  const requiredAtValue = typeof input.requiredAt === 'string' ? input.requiredAt.trim() : ''
  const requiredAt = new Date(requiredAtValue)
  if (!requiredAtValue || Number.isNaN(requiredAt.getTime()) || requiredAt.getTime() <= Date.now()) {
    return { ok: false, message: 'Choose a required date and time in the future.' }
  }

  if (!isRequestPriority(priority)) {
    return { ok: false, message: 'Choose a valid priority level.' }
  }

  try {
    await ensureSeeded()

    const [createdRequest] = await db
      .insert(hospitalBloodRequests)
      .values({
        userId: HOSPITAL_WORKSPACE_USER_ID,
        bloodGroup,
        bloodComponent,
        requiredUnits,
        requiredAt,
        priority,
      })
      .returning({
        id: hospitalBloodRequests.id,
        bloodGroup: hospitalBloodRequests.bloodGroup,
        bloodComponent: hospitalBloodRequests.bloodComponent,
        requiredUnits: hospitalBloodRequests.requiredUnits,
        requiredAt: hospitalBloodRequests.requiredAt,
        priority: hospitalBloodRequests.priority,
        status: hospitalBloodRequests.status,
        createdAt: hospitalBloodRequests.createdAt,
      })

    if (!createdRequest) {
      return { ok: false, message: 'We could not confirm the saved request. Please try again.' }
    }

    if (priority === 'Emergency' || priority === 'Urgent') {
      try {
        await db.insert(donorNotifications).values({
          donorId: DONOR_WORKSPACE_ID,
          title: `${priority} ${bloodGroup} blood request`,
          detail: `Hospital workspace requested ${requiredUnits} ${requiredUnits === 1 ? 'unit' : 'units'} of ${bloodComponent} (HR-${createdRequest.id.slice(0, 8).toUpperCase()}).`,
          category: 'emergency',
          isRead: false,
        })
      } catch {
        // Non-blocking notification log
      }
    }

    return {
      ok: true,
      request: {
        ...createdRequest,
        requiredAt: createdRequest.requiredAt.toISOString(),
        createdAt: createdRequest.createdAt.toISOString(),
      },
    }
  } catch {
    return { ok: false, message: 'We could not save your request. Please try again in a moment.' }
  }
}

export async function getHospitalDeliveryRequestsService() {
  await ensureSeeded()

  const [responseCounts, rows] = await Promise.all([
    db
      .select({ requestId: donorRequestResponses.requestId, total: count() })
      .from(donorRequestResponses)
      .groupBy(donorRequestResponses.requestId),
    db
      .select({
        id: hospitalBloodRequests.id,
        bloodGroup: hospitalBloodRequests.bloodGroup,
        bloodComponent: hospitalBloodRequests.bloodComponent,
        requiredUnits: hospitalBloodRequests.requiredUnits,
        requiredAt: hospitalBloodRequests.requiredAt,
        priority: hospitalBloodRequests.priority,
        requestStatus: hospitalBloodRequests.status,
        createdAt: hospitalBloodRequests.createdAt,
        deliveryStatus: hospitalDeliveryTracking.deliveryStatus,
        deliveryUpdatedAt: hospitalDeliveryTracking.updatedAt,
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
  ])

  const responseCountByRequest = new Map(responseCounts.map((row) => [row.requestId, Number(row.total)]))

  return rows.map((request) => ({
    ...request,
    deliveryStatus: (request.deliveryStatus ?? 'Pending') as DeliveryStatus,
    requiredAt: request.requiredAt.toISOString(),
    createdAt: request.createdAt.toISOString(),
    deliveryUpdatedAt: request.deliveryUpdatedAt?.toISOString() ?? null,
    donorResponses: responseCountByRequest.get(request.id) ?? 0,
  }))
}

export async function updateHospitalDeliveryStatusService(requestId: string, status: string) {
  if (!isUuid(requestId)) {
    return { ok: false as const, message: 'Choose a valid request.' }
  }

  if (!isDeliveryStatus(status)) {
    return { ok: false as const, message: 'Choose a valid delivery status.' }
  }

  await ensureSeeded()

  const [request] = await db
    .select({ id: hospitalBloodRequests.id })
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
      .insert(hospitalDeliveryTracking)
      .values({
        userId: HOSPITAL_WORKSPACE_USER_ID,
        requestId,
        deliveryStatus: status,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [hospitalDeliveryTracking.userId, hospitalDeliveryTracking.requestId],
        set: {
          deliveryStatus: status,
          updatedAt: new Date(),
        },
      })

    return { ok: true as const }
  } catch {
    return { ok: false as const, message: 'We could not update this delivery status. Please try again.' }
  }
}

export async function getHospitalMatchingDashboardDataService() {
  await ensureSeeded()

  const [preferenceRows, requests] = await Promise.all([
    db
      .select({ alertType: hospitalAlertPreferences.alertType, enabled: hospitalAlertPreferences.enabled })
      .from(hospitalAlertPreferences)
      .where(eq(hospitalAlertPreferences.userId, HOSPITAL_WORKSPACE_USER_ID)),
    db
      .select({
        id: hospitalBloodRequests.id,
        bloodGroup: hospitalBloodRequests.bloodGroup,
        bloodComponent: hospitalBloodRequests.bloodComponent,
        requiredUnits: hospitalBloodRequests.requiredUnits,
        requiredAt: hospitalBloodRequests.requiredAt,
        priority: hospitalBloodRequests.priority,
        requestStatus: hospitalBloodRequests.status,
        deliveryStatus: hospitalDeliveryTracking.deliveryStatus,
        createdAt: hospitalBloodRequests.createdAt,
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
      .orderBy(desc(hospitalBloodRequests.createdAt))
      .limit(100),
  ])

  const preferenceMap = new Map(preferenceRows.map(({ alertType, enabled }) => [alertType, enabled]))

  return {
    preferences: {
      nearby_donors: preferenceMap.get('nearby_donors') ?? false,
      nearby_blood_banks: preferenceMap.get('nearby_blood_banks') ?? false,
    },
    requests: requests.map(({ requestStatus, deliveryStatus, ...request }) => ({
      ...request,
      status: deliveryStatus ?? requestStatus,
      requiredAt: request.requiredAt.toISOString(),
      createdAt: request.createdAt.toISOString(),
    })),
  }
}

export async function updateHospitalAlertPreferenceService(alertType: string, enabled: boolean) {
  if (!isHospitalAlertType(alertType) || typeof enabled !== 'boolean') {
    return { ok: false as const, message: 'Choose a valid notification preference.' }
  }

  try {
    await ensureSeeded()
    await db
      .insert(hospitalAlertPreferences)
      .values({
        userId: HOSPITAL_WORKSPACE_USER_ID,
        alertType: alertType as HospitalAlertType,
        enabled,
      })
      .onConflictDoUpdate({
        target: [hospitalAlertPreferences.userId, hospitalAlertPreferences.alertType],
        set: { enabled, updatedAt: new Date() },
      })

    return { ok: true as const }
  } catch {
    return { ok: false as const, message: 'We could not save this notification preference. Please try again.' }
  }
}
