import {
  createHospitalBloodRequestService,
  getHospitalDeliveryRequestsService,
} from '@/lib/services/hospital'
import { jsonError, jsonOk, readJsonBody } from '@/lib/services/http'

export async function GET() {
  try {
    const requests = await getHospitalDeliveryRequestsService()
    return jsonOk({ ok: true, requests })
  } catch {
    return jsonError('Could not load hospital blood requests.', 500)
  }
}

export async function POST(request: Request) {
  const body = await readJsonBody(request)
  if (!body) return jsonError('Invalid JSON request body.', 400)

  const result = await createHospitalBloodRequestService({
    bloodGroup: body.bloodGroup,
    bloodComponent: body.bloodComponent,
    requiredUnits: body.requiredUnits,
    requiredAt: body.requiredAt,
    priority: body.priority,
  })

  if (!result.ok) return jsonError(result.message, 400)
  return jsonOk(result, 201)
}
