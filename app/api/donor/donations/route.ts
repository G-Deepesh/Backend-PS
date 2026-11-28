import {
  cancelDonationAppointmentService,
  getDonationHistoryService,
  scheduleDonationAppointmentService,
} from '@/lib/services/donor'
import { jsonError, jsonOk, readJsonBody } from '@/lib/services/http'

export async function GET() {
  try {
    const history = await getDonationHistoryService()
    return jsonOk({ ok: true, ...history })
  } catch {
    return jsonError('Could not load donation history.', 500)
  }
}

export async function POST(request: Request) {
  const body = await readJsonBody(request)
  if (!body) return jsonError('Invalid JSON request body.', 400)

  const result = await scheduleDonationAppointmentService({
    centerName: body.centerName,
    donationType: body.donationType,
    donationDate: body.donationDate,
    notes: body.notes,
  })
  if (!result.ok) return jsonError(result.message, 400)
  return jsonOk(result, 201)
}

export async function DELETE(request: Request) {
  const body = await readJsonBody(request)
  if (!body || typeof body.appointmentId !== 'string') {
    return jsonError('Provide a valid appointmentId.', 400)
  }

  const result = await cancelDonationAppointmentService(body.appointmentId)
  if (!result.ok) return jsonError(result.message, 400)
  return jsonOk({ ok: true })
}
