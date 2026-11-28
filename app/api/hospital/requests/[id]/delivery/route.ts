import { updateHospitalDeliveryStatusService } from '@/lib/services/hospital'
import { jsonError, jsonOk, readJsonBody } from '@/lib/services/http'

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params
  const body = await readJsonBody(request)
  if (!body || typeof body.status !== 'string') {
    return jsonError('Provide a valid delivery status.', 400)
  }

  const result = await updateHospitalDeliveryStatusService(id, body.status)
  if (!result.ok) return jsonError(result.message, 400)
  return jsonOk({ ok: true, requestId: id, status: body.status })
}
