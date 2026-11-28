'use server'

import { revalidatePath } from 'next/cache'
import { createHospitalBloodRequestService } from '@/lib/services/hospital'

function getText(formData: FormData, name: string) {
  const value = formData.get(name)
  return typeof value === 'string' ? value.trim() : ''
}

export async function createHospitalBloodRequest(formData: FormData) {
  const result = await createHospitalBloodRequestService({
    bloodGroup: getText(formData, 'bloodGroup'),
    bloodComponent: getText(formData, 'bloodComponent'),
    requiredUnits: getText(formData, 'requiredUnits'),
    requiredAt: getText(formData, 'requiredAt'),
    priority: getText(formData, 'priority'),
  })

  if (result.ok) revalidatePath('/')
  return result
}
