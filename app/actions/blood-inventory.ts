'use server'

import { revalidatePath } from 'next/cache'
import {
  addBloodInventoryUnitsService,
  getBloodInventoryDashboardService,
  getNetworkInventoryAvailabilityService,
  updateBloodInventoryStockService,
} from '@/lib/services/blood-bank'

export async function getBloodInventoryDashboard() {
  return getBloodInventoryDashboardService()
}

export async function addBloodInventoryUnits(input: {
  bloodGroup: string
  bloodComponent: string
  units: number
  initialStatus: 'available' | 'reserved' | 'quarantined'
}) {
  const result = await addBloodInventoryUnitsService(input)
  if (result.ok) revalidatePath('/')
  return result
}

export async function updateBloodInventoryStock(input: {
  bloodGroup: string
  bloodComponent: string
  action: 'add' | 'remove' | 'reserve' | 'release-reserved' | 'quarantine' | 'release-quarantined'
  units: number
}) {
  const result = await updateBloodInventoryStockService(input)
  if (result.ok) revalidatePath('/')
  return result
}

export async function getNetworkInventoryAvailability() {
  return getNetworkInventoryAvailabilityService()
}
