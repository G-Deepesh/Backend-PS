import {
  getDonorProfileService,
  saveDonorProfileService,
  updateDonorAvailabilityService,
  verifyDonorAadhaarFormatService,
} from '@/lib/services/donor'
import { jsonError, jsonOk, readJsonBody } from '@/lib/services/http'

export async function GET() {
  try {
    const profile = await getDonorProfileService()
    return jsonOk({ ok: true, profile })
  } catch {
    return jsonError('Could not load donor profile.', 500)
  }
}

export async function PUT(request: Request) {
  const body = await readJsonBody(request)
  if (!body) return jsonError('Invalid JSON request body.', 400)

  const result = await saveDonorProfileService(body as Parameters<typeof saveDonorProfileService>[0])
  if (!result.ok) return jsonError(result.message, 400)
  return jsonOk(result)
}

export async function PATCH(request: Request) {
  const body = await readJsonBody(request)
  if (!body) return jsonError('Invalid JSON request body.', 400)

  if (typeof body.aadhaarNumber === 'string') {
    const result = await verifyDonorAadhaarFormatService(body.aadhaarNumber)
    if (!result.ok) return jsonError(result.message, 400)
    return jsonOk(result)
  }

  if (typeof body.availability === 'string') {
    const result = await updateDonorAvailabilityService(body.availability)
    if (!result.ok) return jsonError(result.message, 400)
    return jsonOk(result)
  }

  return jsonError('Specify availability or aadhaarNumber to update.', 400)
}
