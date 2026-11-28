'use server'

import { revalidatePath } from 'next/cache'
import {
  getDonorNotificationsDataService,
  markDonorNotificationReadService,
  updateDonorNotificationPreferencesService,
  type DonorNotificationPreferencesDTO,
} from '@/lib/services/donor'

export async function getDonorNotificationsData() {
  return getDonorNotificationsDataService()
}

export async function updateDonorNotificationPreferences(
  patch: Partial<DonorNotificationPreferencesDTO>,
) {
  const result = await updateDonorNotificationPreferencesService(patch)
  if (result.ok) revalidatePath('/')
  return result
}

export async function markDonorNotificationRead(notificationId: string) {
  const result = await markDonorNotificationReadService(notificationId)
  if (result.ok) revalidatePath('/')
  return result
}
