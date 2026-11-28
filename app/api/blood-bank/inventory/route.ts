import {
  addBloodInventoryUnitsService,
  getBloodInventoryDashboardService,
  getNetworkInventoryAvailabilityService,
  updateBloodInventoryStockService,
} from '@/lib/services/blood-bank'
import { jsonError, jsonOk, readJsonBody } from '@/lib/services/http'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    if (searchParams.get('scope') === 'network') {
      const network = await getNetworkInventoryAvailabilityService()
      return jsonOk({ ok: true, ...network })
    }

    const dashboard = await getBloodInventoryDashboardService()
    return jsonOk({ ok: true, ...dashboard })
  } catch {
    return jsonError('Could not load blood inventory.', 500)
  }
}

export async function POST(request: Request) {
  const body = await readJsonBody(request)
  if (!body) return jsonError('Invalid JSON request body.', 400)

  const result = await addBloodInventoryUnitsService({
    bloodGroup: body.bloodGroup,
    bloodComponent: body.bloodComponent,
    units: body.units,
    initialStatus: body.initialStatus,
  })
  if (!result.ok) return jsonError(result.message, 400)
  return jsonOk(result, 201)
}

export async function PATCH(request: Request) {
  const body = await readJsonBody(request)
  if (!body) return jsonError('Invalid JSON request body.', 400)

  const result = await updateBloodInventoryStockService({
    bloodGroup: body.bloodGroup,
    bloodComponent: body.bloodComponent,
    action: body.action,
    units: body.units,
  })
  if (!result.ok) return jsonError(result.message, 400)
  return jsonOk(result)
}
