import {
  addBloodExpiryRecordService,
  getBloodExpiryDataService,
  markExpiryAlertReviewedService,
  recordBloodUnitDisposalService,
} from '@/lib/services/blood-bank'
import { jsonError, jsonOk, readJsonBody } from '@/lib/services/http'

export async function GET() {
  try {
    const data = await getBloodExpiryDataService()
    return jsonOk({ ok: true, ...data })
  } catch {
    return jsonError('Could not load expiry records.', 500)
  }
}

export async function POST(request: Request) {
  const body = await readJsonBody(request)
  if (!body) return jsonError('Invalid JSON request body.', 400)

  const result = await addBloodExpiryRecordService({
    bloodGroup: body.bloodGroup,
    bloodComponent: body.bloodComponent,
    units: body.units,
    collectionDate: body.collectionDate,
    expiryDate: body.expiryDate,
    storageLocation: body.storageLocation,
  })
  if (!result.ok) return jsonError(result.message, 400)
  return jsonOk(result, 201)
}

export async function PATCH(request: Request) {
  const body = await readJsonBody(request)
  if (!body || typeof body.unitCode !== 'string') {
    return jsonError('Provide unitCode and operation.', 400)
  }

  if (body.operation === 'review-alert') {
    const result = await markExpiryAlertReviewedService(body.unitCode)
    if (!result.ok) return jsonError(result.message, 400)
    return jsonOk(result)
  }

  const result = await recordBloodUnitDisposalService(body.unitCode)
  if (!result.ok) return jsonError(result.message, 400)
  return jsonOk(result)
}
