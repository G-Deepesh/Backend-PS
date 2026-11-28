'use server'

import { revalidatePath } from 'next/cache'
import {
  addBloodExpiryRecordService,
  getBloodExpiryDataService,
  markExpiryAlertReviewedService,
  recordBloodUnitDisposalService,
} from '@/lib/services/blood-bank'

export async function getBloodExpiryData() {
  return getBloodExpiryDataService()
}

export async function addBloodExpiryRecord(input: {
  bloodGroup: string
  bloodComponent: string
  units: number
  collectionDate: string
  expiryDate: string
  storageLocation: string
}) {
  const result = await addBloodExpiryRecordService(input)
  if (result.ok) revalidatePath('/')
  return result
}

export async function recordBloodUnitDisposal(unitCode: string) {
  const result = await recordBloodUnitDisposalService(unitCode)
  if (result.ok) revalidatePath('/')
  return result
}

export async function markExpiryAlertReviewed(unitCode: string) {
  const result = await markExpiryAlertReviewedService(unitCode)
  if (result.ok) revalidatePath('/')
  return result
}
