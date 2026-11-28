import {
  getOpenRequestsForDonorsService,
  respondToHospitalRequestService,
  withdrawHospitalRequestResponseService,
} from '@/lib/services/donor'
import { jsonError, jsonOk, readJsonBody } from '@/lib/services/http'

export async function GET() {
  try {
    const requests = await getOpenRequestsForDonorsService()
    return jsonOk({ ok: true, requests })
  } catch {
    return jsonError('Could not load open requests for donors.', 500)
  }
}

export async function POST(request: Request) {
  const body = await readJsonBody(request)
  if (!body || typeof body.requestId !== 'string') {
    return jsonError('Provide a valid requestId.', 400)
  }

  const result = await respondToHospitalRequestService(body.requestId)
  if (!result.ok) return jsonError(result.message, 400)
  return jsonOk({ ok: true })
}

export async function DELETE(request: Request) {
  const body = await readJsonBody(request)
  if (!body || typeof body.requestId !== 'string') {
    return jsonError('Provide a valid requestId.', 400)
  }

  const result = await withdrawHospitalRequestResponseService(body.requestId)
  if (!result.ok) return jsonError(result.message, 400)
  return jsonOk({ ok: true })
}
