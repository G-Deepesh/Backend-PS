import {
  getHospitalMatchingDashboardDataService,
  updateHospitalAlertPreferenceService,
} from '@/lib/services/hospital'
import { jsonError, jsonOk, readJsonBody } from '@/lib/services/http'

export async function GET() {
  try {
    const data = await getHospitalMatchingDashboardDataService()
    return jsonOk({ ok: true, ...data })
  } catch {
    return jsonError('Could not load hospital matching dashboard data.', 500)
  }
}

export async function PUT(request: Request) {
  const body = await readJsonBody(request)
  if (!body || typeof body.alertType !== 'string' || typeof body.enabled !== 'boolean') {
    return jsonError('Provide alertType and enabled boolean.', 400)
  }

  const result = await updateHospitalAlertPreferenceService(body.alertType, body.enabled)
  if (!result.ok) return jsonError(result.message, 400)
  return jsonOk({ ok: true, alertType: body.alertType, enabled: body.enabled })
}
