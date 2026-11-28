'use server'

import { revalidatePath } from 'next/cache'
import {
  cancelDonationAppointmentService,
  getDonationHistoryService,
  scheduleDonationAppointmentService,
} from '@/lib/services/donor'

export async function getDonationHistory() {
  return getDonationHistoryService()
}

export async function scheduleDonationAppointment(input: {
  centerName: string
  donationType: string
  donationDate: string
  notes?: string
}) {
  const result = await scheduleDonationAppointmentService(input)
  if (result.ok) revalidatePath('/')
  return result
}

export async function cancelDonationAppointment(appointmentId: string) {
  const result = await cancelDonationAppointmentService(appointmentId)
  if (result.ok) revalidatePath('/')
  return result
}
