import { BLOOD_COMPONENTS, BLOOD_GROUPS, REQUEST_PRIORITIES } from '@/lib/hospital-blood-request-options'
import { DELIVERY_STATUSES, type DeliveryStatus } from '@/lib/hospital-delivery-statuses'

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export const INVENTORY_COMPONENTS = ['Red blood cells', 'Platelets', 'Plasma', 'Whole blood'] as const
export type InventoryComponent = (typeof INVENTORY_COMPONENTS)[number]

export const INVENTORY_UPDATE_ACTIONS = [
  'add',
  'remove',
  'reserve',
  'release-reserved',
  'quarantine',
  'release-quarantined',
] as const
export type InventoryUpdateAction = (typeof INVENTORY_UPDATE_ACTIONS)[number]

export const INVENTORY_INITIAL_STATUSES = ['available', 'reserved', 'quarantined'] as const
export type InventoryInitialStatus = (typeof INVENTORY_INITIAL_STATUSES)[number]

export const DONATION_TYPES = ['Whole blood', 'Red blood cells', 'Platelets', 'Plasma'] as const
export type DonationType = (typeof DONATION_TYPES)[number]

export const DONOR_AVAILABILITY_VALUES = ['available', 'unavailable'] as const
export type DonorAvailability = (typeof DONOR_AVAILABILITY_VALUES)[number]

export const HOSPITAL_ALERT_TYPES = ['nearby_donors', 'nearby_blood_banks'] as const
export type HospitalAlertType = (typeof HOSPITAL_ALERT_TYPES)[number]

export const DELIVERY_STATUS_SET = new Set<string>(DELIVERY_STATUSES)

export function isUuid(value: string): boolean {
  return UUID_REGEX.test(value)
}

export function isDeliveryStatus(value: string): value is DeliveryStatus {
  return DELIVERY_STATUS_SET.has(value)
}

export function isInventoryComponent(value: string): value is InventoryComponent {
  return (INVENTORY_COMPONENTS as readonly string[]).includes(value)
}

export function isInventoryUpdateAction(value: string): value is InventoryUpdateAction {
  return (INVENTORY_UPDATE_ACTIONS as readonly string[]).includes(value)
}

export function isInventoryInitialStatus(value: string): value is InventoryInitialStatus {
  return (INVENTORY_INITIAL_STATUSES as readonly string[]).includes(value)
}

export function isDonationType(value: string): value is DonationType {
  return (DONATION_TYPES as readonly string[]).includes(value)
}

export function isDonorAvailability(value: string): value is DonorAvailability {
  return (DONOR_AVAILABILITY_VALUES as readonly string[]).includes(value)
}

export function isHospitalAlertType(value: string): value is HospitalAlertType {
  return (HOSPITAL_ALERT_TYPES as readonly string[]).includes(value)
}

export function normalizeText(value: unknown, maxLength = 250): string {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, maxLength)
}

export function parseIntInRange(value: unknown, min: number, max: number): number | null {
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) && value >= min && value <= max ? value : null
  }
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const parsed = Number(trimmed)
  return Number.isSafeInteger(parsed) && parsed >= min && parsed <= max ? parsed : null
}

export { BLOOD_COMPONENTS, BLOOD_GROUPS, DELIVERY_STATUSES, REQUEST_PRIORITIES }
