'use server'

import { revalidatePath } from 'next/cache'
import {
  getHospitalMatchingDashboardDataService,
  updateHospitalAlertPreferenceService,
} from '@/lib/services/hospital'
import type { HospitalAlertType } from '@/lib/services/validation'

export type { HospitalAlertType }

export async function getHospitalMatchingDashboardData() {
  return getHospitalMatchingDashboardDataService()
}

export async function updateHospitalAlertPreference(alertType: string, enabled: boolean) {
  const result = await updateHospitalAlertPreferenceService(alertType, enabled)
  if (result.ok) revalidatePath('/')
  return result
}
