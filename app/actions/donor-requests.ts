'use server'

import { revalidatePath } from 'next/cache'
import {
  getOpenRequestsForDonorsService,
  respondToHospitalRequestService,
  withdrawHospitalRequestResponseService,
} from '@/lib/services/donor'

export async function getOpenRequestsForDonors() {
  return getOpenRequestsForDonorsService()
}

export async function respondToHospitalRequest(requestId: string) {
  const result = await respondToHospitalRequestService(requestId)
  if (result.ok) revalidatePath('/')
  return result
}

export async function withdrawHospitalRequestResponse(requestId: string) {
  const result = await withdrawHospitalRequestResponseService(requestId)
  if (result.ok) revalidatePath('/')
  return result
}
