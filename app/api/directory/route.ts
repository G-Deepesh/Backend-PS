import {
  getNetworkDirectoryDataService,
  sendBloodBankInquiryService,
} from '@/lib/services/blood-bank'
import { jsonError, jsonOk, readJsonBody } from '@/lib/services/http'

export async function GET() {
  try {
    const data = await getNetworkDirectoryDataService()
    return jsonOk({ ok: true, ...data })
  } catch {
    return jsonError('Could not load network directory.', 500)
  }
}

export async function POST(request: Request) {
  const body = await readJsonBody(request)
  if (!body) return jsonError('Invalid JSON request body.', 400)

  const result = await sendBloodBankInquiryService({
    bloodBankId: body.bloodBankId,
    bloodGroup: body.bloodGroup,
    message: body.message,
  })
  if (!result.ok) return jsonError(result.message, 400)
  return jsonOk(result, 201)
}
