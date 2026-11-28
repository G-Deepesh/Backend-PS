import {
  getDonorNotificationsDataService,
  markDonorNotificationReadService,
  updateDonorNotificationPreferencesService,
} from '@/lib/services/donor'
import { jsonError, jsonOk, readJsonBody } from '@/lib/services/http'

export async function GET() {
  try {
    const data = await getDonorNotificationsDataService()
    return jsonOk({ ok: true, ...data })
  } catch {
    return jsonError('Could not load donor notifications.', 500)
  }
}

export async function PUT(request: Request) {
  const body = await readJsonBody(request)
  if (!body) return jsonError('Invalid JSON request body.', 400)

  const result = await updateDonorNotificationPreferencesService(body)
  if (!result.ok) return jsonError(result.message, 400)
  return jsonOk(result)
}

export async function PATCH(request: Request) {
  const body = await readJsonBody(request)
  if (!body || typeof body.notificationId !== 'string') {
    return jsonError('Provide notificationId.', 400)
  }

  const result = await markDonorNotificationReadService(body.notificationId)
  if (!result.ok) return jsonError(result.message, 400)
  return jsonOk({ ok: true })
}
