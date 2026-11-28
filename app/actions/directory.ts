'use server'

import { revalidatePath } from 'next/cache'
import {
  getNetworkDirectoryDataService,
  sendBloodBankInquiryService,
} from '@/lib/services/blood-bank'

export async function getNetworkDirectoryData() {
  return getNetworkDirectoryDataService()
}

export async function sendBloodBankInquiry(input: {
  bloodBankId: string
  bloodGroup?: string
  message: string
}) {
  const result = await sendBloodBankInquiryService(input)
  if (result.ok) revalidatePath('/')
  return result
}
