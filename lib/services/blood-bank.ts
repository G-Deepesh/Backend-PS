import { and, asc, desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { ensureSeeded } from '@/lib/db/seed'
import {
  bloodBankInquiries,
  bloodBankReplenishmentActions,
  bloodBanks,
  bloodInventoryStock,
  bloodUnitExpiryRecords,
  donationRecords,
  donorProfiles,
  inventoryTransactions,
} from '@/lib/db/schema'
import { isBloodGroup } from '@/lib/hospital-blood-request-options'
import {
  INVENTORY_COMPONENTS,
  isInventoryComponent,
  isInventoryInitialStatus,
  isInventoryUpdateAction,
  isUuid,
  normalizeText,
  parseIntInRange,
  type InventoryComponent,
  type InventoryInitialStatus,
  type InventoryUpdateAction,
} from '@/lib/services/validation'

const BLOOD_BANK_WORKSPACE_ID = 'bloodbank-workspace'
const HOSPITAL_WORKSPACE_USER_ID = 'hospital-workspace'

const UPDATE_ACTION_LABELS: Record<InventoryUpdateAction, { label: string; tone: 'positive' | 'negative' | 'neutral' }> = {
  add: { label: 'Receive available stock', tone: 'positive' },
  remove: { label: 'Remove available stock', tone: 'negative' },
  reserve: { label: 'Reserve available units', tone: 'neutral' },
  'release-reserved': { label: 'Release reserved units', tone: 'positive' },
  quarantine: { label: 'Quarantine available units', tone: 'negative' },
  'release-quarantined': { label: 'Release quarantined units', tone: 'positive' },
}

const FORECAST_DEMAND_BY_GROUP: Record<string, { demand: number; daysLeft: number }> = {
  'O−': { demand: 168, daysLeft: 2 },
  'O+': { demand: 248, daysLeft: 8 },
  'A−': { demand: 126, daysLeft: 4 },
  'A+': { demand: 219, daysLeft: 7 },
  'B−': { demand: 88, daysLeft: 9 },
  'B+': { demand: 145, daysLeft: 5 },
  'AB−': { demand: 62, daysLeft: 2 },
  'AB+': { demand: 101, daysLeft: 8 },
}

async function getPrimaryBloodBank() {
  const banks = await db.select().from(bloodBanks).orderBy(desc(bloodBanks.isPrimary), asc(bloodBanks.name))
  return banks[0] ?? null
}

export async function getBloodInventoryDashboardService() {
  await ensureSeeded()

  const [stockRows, txRows, primaryBank] = await Promise.all([
    db.select().from(bloodInventoryStock),
    db.select().from(inventoryTransactions).orderBy(desc(inventoryTransactions.createdAt)).limit(20),
    getPrimaryBloodBank(),
  ])

  // Aggregate by (bloodGroup, bloodComponent) across connected network banks
  const grouped = new Map<
    string,
    {
      id: string
      group: string
      component: InventoryComponent
      units: number
      reserved: number
      quarantined: number
      reserveTarget: number
    }
  >()

  for (const row of stockRows) {
    const key = `${row.bloodGroup}-${row.bloodComponent}`
    const existing = grouped.get(key)
    if (existing) {
      existing.units += row.units
      existing.reserved += row.reserved
      existing.quarantined += row.quarantined
      existing.reserveTarget += row.reserveTarget
    } else {
      grouped.set(key, {
        id: key,
        group: row.bloodGroup,
        component: row.bloodComponent as InventoryComponent,
        units: row.units,
        reserved: row.reserved,
        quarantined: row.quarantined,
        reserveTarget: row.reserveTarget,
      })
    }
  }

  return {
    primaryBankId: primaryBank?.id ?? null,
    primaryBankName: primaryBank?.name ?? 'Evergreen Community Blood Center',
    stock: Array.from(grouped.values()),
    transactions: txRows.map((tx) => ({
      id: tx.id,
      time: tx.createdAt.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
      createdAt: tx.createdAt.toISOString(),
      action: tx.action,
      actionType: tx.actionType,
      product: `${tx.bloodGroup} · ${tx.bloodComponent}`,
      quantity: tx.quantity,
      tone: tx.tone as 'positive' | 'negative' | 'neutral',
      notes: tx.notes,
    })),
  }
}

export async function addBloodInventoryUnitsService(input: {
  bloodGroup: unknown
  bloodComponent: unknown
  units: unknown
  initialStatus: unknown
}) {
  const bloodGroup = typeof input.bloodGroup === 'string' ? input.bloodGroup.trim() : ''
  const bloodComponent = typeof input.bloodComponent === 'string' ? input.bloodComponent.trim() : ''
  const initialStatus = typeof input.initialStatus === 'string' ? input.initialStatus.trim() : 'available'

  if (!isBloodGroup(bloodGroup)) {
    return { ok: false as const, message: 'Choose a valid blood group.' }
  }
  if (!isInventoryComponent(bloodComponent)) {
    return { ok: false as const, message: 'Choose a valid blood component.' }
  }
  if (!isInventoryInitialStatus(initialStatus)) {
    return { ok: false as const, message: 'Choose a valid initial unit status.' }
  }

  const quantity = parseIntInRange(input.units, 1, 500)
  if (quantity === null) {
    return { ok: false as const, message: 'Enter a whole number from 1 to 500 units.' }
  }

  await ensureSeeded()
  const primaryBank = await getPrimaryBloodBank()
  if (!primaryBank) {
    return { ok: false as const, message: 'Primary blood bank record is unavailable.' }
  }

  try {
    await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(bloodInventoryStock)
        .where(
          and(
            eq(bloodInventoryStock.bloodBankId, primaryBank.id),
            eq(bloodInventoryStock.bloodGroup, bloodGroup),
            eq(bloodInventoryStock.bloodComponent, bloodComponent),
          ),
        )
        .limit(1)

      const addReserved = initialStatus === 'reserved' ? quantity : 0
      const addQuarantined = initialStatus === 'quarantined' ? quantity : 0

      if (existing) {
        await tx
          .update(bloodInventoryStock)
          .set({
            units: existing.units + quantity,
            reserved: existing.reserved + addReserved,
            quarantined: existing.quarantined + addQuarantined,
            updatedAt: new Date(),
          })
          .where(eq(bloodInventoryStock.id, existing.id))
      } else {
        await tx.insert(bloodInventoryStock).values({
          bloodBankId: primaryBank.id,
          bloodGroup,
          bloodComponent,
          units: quantity,
          reserved: addReserved,
          quarantined: addQuarantined,
          reserveTarget: 15,
        })
      }

      const actionLabel =
        initialStatus === 'available'
          ? 'Stock received'
          : initialStatus === 'reserved'
            ? 'Reserved stock received'
            : 'Quarantined stock received'

      await tx.insert(inventoryTransactions).values({
        bloodBankId: primaryBank.id,
        action: actionLabel,
        actionType: `receive-${initialStatus}`,
        bloodGroup,
        bloodComponent,
        quantity,
        tone: initialStatus === 'quarantined' ? 'negative' : 'positive',
        notes: `${primaryBank.name}`,
      })
    })

    return {
      ok: true as const,
      message: `${quantity} ${bloodGroup} ${bloodComponent.toLowerCase()} ${quantity === 1 ? 'unit' : 'units'} added.`,
    }
  } catch {
    return { ok: false as const, message: 'We could not record this stock receipt. Please try again.' }
  }
}

export async function updateBloodInventoryStockService(input: {
  bloodGroup: unknown
  bloodComponent: unknown
  action: unknown
  units: unknown
}) {
  const bloodGroup = typeof input.bloodGroup === 'string' ? input.bloodGroup.trim() : ''
  const bloodComponent = typeof input.bloodComponent === 'string' ? input.bloodComponent.trim() : ''
  const action = typeof input.action === 'string' ? input.action.trim() : ''

  if (!isBloodGroup(bloodGroup)) {
    return { ok: false as const, message: 'Choose a valid blood group.' }
  }
  if (!isInventoryComponent(bloodComponent)) {
    return { ok: false as const, message: 'Choose a valid blood component.' }
  }
  if (!isInventoryUpdateAction(action)) {
    return { ok: false as const, message: 'Choose a valid stock update action.' }
  }

  const quantity = parseIntInRange(input.units, 1, 500)
  if (quantity === null) {
    return { ok: false as const, message: 'Enter a whole number from 1 to 500 units.' }
  }

  await ensureSeeded()
  const primaryBank = await getPrimaryBloodBank()
  if (!primaryBank) {
    return { ok: false as const, message: 'Primary blood bank record is unavailable.' }
  }

  try {
    const outcome = await db.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(bloodInventoryStock)
        .where(
          and(
            eq(bloodInventoryStock.bloodGroup, bloodGroup),
            eq(bloodInventoryStock.bloodComponent, bloodComponent),
          ),
        )

      const primaryRow = rows.find((row) => row.bloodBankId === primaryBank.id) ?? rows[0]
      if (!primaryRow) {
        return { ok: false as const, message: 'Stock record not found for that blood group and component.' }
      }

      const available = primaryRow.units - primaryRow.reserved - primaryRow.quarantined
      const limit =
        action === 'remove' || action === 'reserve' || action === 'quarantine'
          ? available
          : action === 'release-reserved'
            ? primaryRow.reserved
            : action === 'release-quarantined'
              ? primaryRow.quarantined
              : Infinity

      if (quantity > limit) {
        return {
          ok: false as const,
          message: `Only ${limit === Infinity ? 500 : limit.toLocaleString()} units at ${primaryBank.name} are eligible for this update.`,
        }
      }

      const nextUnits =
        action === 'add'
          ? primaryRow.units + quantity
          : action === 'remove'
            ? primaryRow.units - quantity
            : primaryRow.units
      const nextReserved =
        action === 'reserve'
          ? primaryRow.reserved + quantity
          : action === 'release-reserved'
            ? primaryRow.reserved - quantity
            : primaryRow.reserved
      const nextQuarantined =
        action === 'quarantine'
          ? primaryRow.quarantined + quantity
          : action === 'release-quarantined'
            ? primaryRow.quarantined - quantity
            : primaryRow.quarantined

      await tx
        .update(bloodInventoryStock)
        .set({
          units: nextUnits,
          reserved: nextReserved,
          quarantined: nextQuarantined,
          updatedAt: new Date(),
        })
        .where(eq(bloodInventoryStock.id, primaryRow.id))

      const meta = UPDATE_ACTION_LABELS[action]
      await tx.insert(inventoryTransactions).values({
        bloodBankId: primaryRow.bloodBankId,
        action: meta.label,
        actionType: action,
        bloodGroup,
        bloodComponent,
        quantity,
        tone: meta.tone,
        notes: `${primaryBank.name}`,
      })

      return {
        ok: true as const,
        message: `${meta.label} · ${quantity} ${quantity === 1 ? 'unit' : 'units'} updated.`,
      }
    })

    return outcome
  } catch {
    return { ok: false as const, message: 'We could not apply this stock update. Please try again.' }
  }
}

export async function getNetworkInventoryAvailabilityService() {
  await ensureSeeded()

  const [banks, stockRows] = await Promise.all([
    db.select().from(bloodBanks).orderBy(asc(bloodBanks.distanceMiles)),
    db.select().from(bloodInventoryStock),
  ])

  return {
    centers: banks.map((bank) => ({
      id: bank.id,
      slug: bank.slug,
      name: bank.name,
      city: bank.city,
      address: bank.address,
      phone: bank.phone,
      email: bank.email,
      distanceMiles: bank.distanceMiles,
    })),
    records: stockRows.map((row) => ({
      centerId: row.bloodBankId,
      group: row.bloodGroup,
      component: row.bloodComponent,
      units: Math.max(0, row.units - row.reserved - row.quarantined),
      totalUnits: row.units,
      reserve: row.reserveTarget,
    })),
  }
}

export async function getBloodExpiryDataService() {
  await ensureSeeded()

  const rows = await db
    .select()
    .from(bloodUnitExpiryRecords)
    .orderBy(asc(bloodUnitExpiryRecords.expiryDate))

  const records = rows.map((row) => ({
    id: row.unitCode,
    dbId: row.id,
    group: row.bloodGroup,
    component: row.bloodComponent,
    units: row.units,
    collectionDate: row.collectionDate,
    expiryDate: row.expiryDate,
    location: row.storageLocation,
    status: row.status as 'Active' | 'Disposed',
    alertReviewed: row.alertReviewed,
  }))

  const disposals = rows
    .filter((row) => row.status === 'Disposed' && row.disposalCode)
    .sort((a, b) => (b.disposedDate ?? '').localeCompare(a.disposedDate ?? ''))
    .map((row) => ({
      id: row.disposalCode!,
      product: `${row.bloodGroup} · ${row.bloodComponent} · ${row.unitCode}`,
      units: row.units,
      disposedDate: row.disposedDate ?? new Date().toISOString().slice(0, 10),
      reason: row.disposalReason ?? 'Expired · recorded by blood bank team',
    }))

  return { records, disposals }
}

export async function addBloodExpiryRecordService(input: {
  bloodGroup: unknown
  bloodComponent: unknown
  units: unknown
  collectionDate: unknown
  expiryDate: unknown
  storageLocation: unknown
}) {
  const bloodGroup = typeof input.bloodGroup === 'string' ? input.bloodGroup.trim() : ''
  const bloodComponent = typeof input.bloodComponent === 'string' ? input.bloodComponent.trim() : ''
  const units = parseIntInRange(input.units, 1, 200)
  const collectionDate = typeof input.collectionDate === 'string' ? input.collectionDate.trim() : ''
  const expiryDate = typeof input.expiryDate === 'string' ? input.expiryDate.trim() : ''
  const storageLocation = normalizeText(input.storageLocation, 120)

  if (!isBloodGroup(bloodGroup) || !isInventoryComponent(bloodComponent) || units === null) {
    return { ok: false as const, message: 'Provide a valid blood group, component, and unit quantity.' }
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(collectionDate) || !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) {
    return { ok: false as const, message: 'Provide valid YYYY-MM-DD collection and expiry dates.' }
  }

  if (!storageLocation) {
    return { ok: false as const, message: 'Provide a storage location.' }
  }

  await ensureSeeded()
  const primaryBank = await getPrimaryBloodBank()
  if (!primaryBank) {
    return { ok: false as const, message: 'Primary blood bank record is unavailable.' }
  }

  const unitCode = `BBU-${String(Math.floor(5100 + Math.random() * 4899))}`

  try {
    const [created] = await db
      .insert(bloodUnitExpiryRecords)
      .values({
        unitCode,
        bloodBankId: primaryBank.id,
        bloodGroup,
        bloodComponent,
        units,
        collectionDate,
        expiryDate,
        storageLocation,
        status: 'Active',
      })
      .returning()

    return { ok: true as const, unitCode: created.unitCode }
  } catch {
    return { ok: false as const, message: 'Could not create expiry record.' }
  }
}

export async function recordBloodUnitDisposalService(unitCode: string) {
  const cleanCode = normalizeText(unitCode, 32)
  if (!cleanCode) {
    return { ok: false as const, message: 'Choose a valid unit lot.' }
  }

  await ensureSeeded()
  const today = new Date().toISOString().slice(0, 10)
  const disposalCode = `DSP-${String(Date.now()).slice(-4)}`

  try {
    const [updated] = await db
      .update(bloodUnitExpiryRecords)
      .set({
        status: 'Disposed',
        alertReviewed: true,
        disposalCode,
        disposedDate: today,
        disposalReason: 'Expired · recorded by blood bank team',
      })
      .where(and(eq(bloodUnitExpiryRecords.unitCode, cleanCode), eq(bloodUnitExpiryRecords.status, 'Active')))
      .returning()

    if (!updated) {
      return { ok: false as const, message: 'Unit lot is already disposed or not found.' }
    }

    return { ok: true as const, disposalCode, unitCode: cleanCode }
  } catch {
    return { ok: false as const, message: 'Could not record disposal. Please try again.' }
  }
}

export async function markExpiryAlertReviewedService(unitCode: string) {
  const cleanCode = normalizeText(unitCode, 32)
  if (!cleanCode) {
    return { ok: false as const, message: 'Choose a valid unit lot.' }
  }

  await ensureSeeded()

  try {
    await db
      .update(bloodUnitExpiryRecords)
      .set({ alertReviewed: true })
      .where(eq(bloodUnitExpiryRecords.unitCode, cleanCode))
    return { ok: true as const }
  } catch {
    return { ok: false as const, message: 'Could not mark alert as reviewed.' }
  }
}

export async function getBloodAlertsAnalyticsDataService() {
  await ensureSeeded()

  const [stockRows, actions] = await Promise.all([
    db.select().from(bloodInventoryStock),
    db
      .select()
      .from(bloodBankReplenishmentActions)
      .where(eq(bloodBankReplenishmentActions.workspaceId, BLOOD_BANK_WORKSPACE_ID)),
  ])

  const byGroup = new Map<string, { units: number; reserve: number }>()
  for (const row of stockRows) {
    const current = byGroup.get(row.bloodGroup) ?? { units: 0, reserve: 0 }
    current.units += Math.max(0, row.units - row.reserved - row.quarantined)
    current.reserve += row.reserveTarget
    byGroup.set(row.bloodGroup, current)
  }

  const inventorySummary = Object.keys(FORECAST_DEMAND_BY_GROUP).map((group) => {
    const stock = byGroup.get(group) ?? { units: 0, reserve: 60 }
    const forecastMeta = FORECAST_DEMAND_BY_GROUP[group]
    return {
      group,
      units: stock.units,
      reserve: stock.reserve,
      demand: forecastMeta.demand,
      daysLeft: forecastMeta.daysLeft,
    }
  })

  const reviewedKeys = actions
    .filter((action) => action.actionKind === 'low_stock_review' || action.actionKind === 'transfer_request')
    .filter((action) => action.status === 'reviewed')
    .map((action) => action.targetKey)

  const draftedKeys = actions
    .filter((action) => action.actionKind === 'replenishment_draft' && action.status === 'drafted')
    .map((action) => action.targetKey)

  return {
    inventorySummary,
    reviewedKeys,
    draftedKeys,
  }
}

export async function toggleBloodBankAlertActionService(input: {
  actionKind: unknown
  targetKey: unknown
  bloodGroup: unknown
  units?: unknown
}) {
  const actionKind = typeof input.actionKind === 'string' ? input.actionKind.trim() : ''
  const targetKey = normalizeText(input.targetKey, 80)
  const bloodGroup = normalizeText(input.bloodGroup, 12) || 'O−'
  const units = parseIntInRange(input.units ?? 0, 0, 10000) ?? 0

  if (!['low_stock_review', 'replenishment_draft', 'transfer_request'].includes(actionKind) || !targetKey) {
    return { ok: false as const, message: 'Invalid alert action payload.' }
  }

  await ensureSeeded()

  try {
    const [existing] = await db
      .select()
      .from(bloodBankReplenishmentActions)
      .where(
        and(
          eq(bloodBankReplenishmentActions.workspaceId, BLOOD_BANK_WORKSPACE_ID),
          eq(bloodBankReplenishmentActions.actionKind, actionKind),
          eq(bloodBankReplenishmentActions.targetKey, targetKey),
        ),
      )
      .limit(1)

    const activeStatus = actionKind === 'replenishment_draft' ? 'drafted' : 'reviewed'
    const nextStatus = existing?.status === activeStatus ? 'active' : activeStatus

    await db
      .insert(bloodBankReplenishmentActions)
      .values({
        workspaceId: BLOOD_BANK_WORKSPACE_ID,
        actionKind,
        targetKey,
        bloodGroup,
        units,
        status: nextStatus,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [
          bloodBankReplenishmentActions.workspaceId,
          bloodBankReplenishmentActions.actionKind,
          bloodBankReplenishmentActions.targetKey,
        ],
        set: {
          status: nextStatus,
          units,
          updatedAt: new Date(),
        },
      })

    return { ok: true as const, status: nextStatus }
  } catch {
    return { ok: false as const, message: 'Could not update action state.' }
  }
}

export async function getNetworkDirectoryDataService() {
  await ensureSeeded()

  const [banks, stockRows, donorList, completedDonations] = await Promise.all([
    db.select().from(bloodBanks).orderBy(asc(bloodBanks.distanceMiles)),
    db.select().from(bloodInventoryStock),
    db.select().from(donorProfiles),
    db
      .select()
      .from(donationRecords)
      .where(eq(donationRecords.status, 'Completed'))
      .orderBy(desc(donationRecords.donationDate)),
  ])

  const bankDirectory = banks.map((bank) => {
    const bankStock = stockRows.filter((row) => row.bloodBankId === bank.id)
    const inventoryMap: Record<string, number> = {}
    for (const row of bankStock) {
      inventoryMap[row.bloodGroup] = (inventoryMap[row.bloodGroup] ?? 0) + Math.max(0, row.units - row.reserved - row.quarantined)
    }

    return {
      id: bank.id,
      name: bank.name,
      city: bank.city,
      address: bank.address,
      distance: `${bank.distanceMiles} mi`,
      phone: bank.phone,
      email: bank.email,
      inventory: inventoryMap,
    }
  })

  const liveDonors = donorList
    .filter((donor) => donor.bloodGroup)
    .map((donor) => {
      const donorLast = completedDonations.find((record) => record.donorId === donor.donorId)
      const lastLabel = donorLast
        ? donorLast.donationDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
        : 'No recorded visits'
      return {
        id: donor.id,
        name: donor.name,
        group: donor.bloodGroup,
        city: donor.city || 'Seattle',
        distance: '2.0 mi',
        lastDonation: lastLabel,
        available: donor.availability === 'available' ? 'Available this week' : 'Currently unavailable',
        isLiveProfile: true,
      }
    })

  return {
    bloodBanks: bankDirectory,
    liveDonors,
  }
}

export async function sendBloodBankInquiryService(input: {
  bloodBankId: unknown
  bloodGroup?: unknown
  message: unknown
}) {
  const bloodBankId = typeof input.bloodBankId === 'string' ? input.bloodBankId.trim() : ''
  const bloodGroup = normalizeText(input.bloodGroup, 10)
  const message = normalizeText(input.message, 500)

  if (!isUuid(bloodBankId)) {
    return { ok: false as const, message: 'Choose a valid blood bank.' }
  }
  if (!message) {
    return { ok: false as const, message: 'Enter a brief coordination message.' }
  }

  await ensureSeeded()

  const [bank] = await db.select().from(bloodBanks).where(eq(bloodBanks.id, bloodBankId)).limit(1)
  if (!bank) {
    return { ok: false as const, message: 'Selected blood bank was not found.' }
  }

  try {
    const [created] = await db
      .insert(bloodBankInquiries)
      .values({
        hospitalUserId: HOSPITAL_WORKSPACE_USER_ID,
        bloodBankId: bank.id,
        bloodGroup,
        message,
        status: 'Sent',
      })
      .returning()

    return {
      ok: true as const,
      inquiryId: created.id,
      message: `Inquiry logged for ${bank.name} (Ref ${created.id.slice(0, 8).toUpperCase()}).`,
    }
  } catch {
    return { ok: false as const, message: 'We could not log your inquiry. Please try again.' }
  }
}
