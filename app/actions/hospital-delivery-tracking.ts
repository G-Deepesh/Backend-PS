'use server'

import { revalidatePath } from 'next/cache'
import {
  getHospitalDeliveryRequestsService,
  updateHospitalDeliveryStatusService,
} from '@/lib/services/hospital'

export async function getHospitalDeliveryRequests() {
  return getHospitalDeliveryRequestsService()
}

export async function updateHospitalDeliveryStatus(requestId: string, status: string) {
  const result = await updateHospitalDeliveryStatusService(requestId, status)
  if (result.ok) revalidatePath('/')
  return result
}
