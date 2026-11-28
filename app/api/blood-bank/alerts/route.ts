import {
  getBloodAlertsAnalyticsDataService,
  toggleBloodBankAlertActionService,
} from '@/lib/services/blood-bank'
import { jsonError, jsonOk, readJsonBody } from '@/lib/services/http'

export async function GET() {
  try {
    const data = await getBloodAlertsAnalyticsDataService()
    return jsonOk({ ok: true, ...data })
  } catch {
    return jsonError('Could not load blood bank alerts and analytics.', 500)
  }
}

export async function POST(request: Request) {
  const body = await readJsonBody(request)
  if (!body) return jsonError('Invalid JSON request body.', 400)

  const result = await toggleBloodBankAlertActionService({
    actionKind: body.actionKind,
    targetKey: body.targetKey,
    bloodGroup: body.bloodGroup,
    units: body.units,
  })
  if (!result.ok) return jsonError(result.message, 400)
  return jsonOk(result)
}
