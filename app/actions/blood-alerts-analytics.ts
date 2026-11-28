'use server'

import { revalidatePath } from 'next/cache'
import {
  getBloodAlertsAnalyticsDataService,
  toggleBloodBankAlertActionService,
} from '@/lib/services/blood-bank'

export async function getBloodAlertsAnalyticsData() {
  return getBloodAlertsAnalyticsDataService()
}

export async function toggleBloodBankAlertAction(input: {
  actionKind: 'low_stock_review' | 'replenishment_draft' | 'transfer_request'
  targetKey: string
  bloodGroup: string
  units?: number
}) {
  const result = await toggleBloodBankAlertActionService(input)
  if (result.ok) revalidatePath('/')
  return result
}
