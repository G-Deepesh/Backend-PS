'use server'

import { revalidatePath } from 'next/cache'
import {
  getDonorProfileService,
  saveDonorProfileService,
  updateDonorAvailabilityService,
  verifyDonorAadhaarFormatService,
} from '@/lib/services/donor'

export async function getDonorProfile() {
  return getDonorProfileService()
}

export async function saveDonorProfile(input: {
  name: string
  dateOfBirth: string
  bloodGroup: string
  email: string
  phone: string
  address: string
  city: string
  state: string
  postalCode: string
  photoDataUrl?: string
}) {
  const result = await saveDonorProfileService(input)
  if (result.ok) revalidatePath('/')
  return result
}

export async function verifyDonorAadhaarFormat(aadhaarNumber: string) {
  const result = await verifyDonorAadhaarFormatService(aadhaarNumber)
  if (result.ok) revalidatePath('/')
  return result
}

export async function updateDonorAvailability(availability: 'available' | 'unavailable') {
  const result = await updateDonorAvailabilityService(availability)
  if (result.ok) revalidatePath('/')
  return result
}
