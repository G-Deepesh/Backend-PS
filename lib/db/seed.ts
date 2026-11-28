import { count } from 'drizzle-orm'
import { db, ensureSchemaReady } from './index'
import {
  bloodBanks,
  bloodInventoryStock,
  bloodUnitExpiryRecords,
  donationRecords,
  donorNotificationPreferences,
  donorNotifications,
  donorProfiles,
  inventoryTransactions,
} from './schema'
import { inventory as baselineInventory } from '@/lib/blood-inventory'

const SEED_COMPONENTS = ['Red blood cells', 'Platelets', 'Plasma', 'Whole blood'] as const
const COMPONENT_SHARES = [0.4, 0.25, 0.25, 0.1]

function allocate(total: number, weights: number[]) {
  const allocated = weights.map((weight) => Math.floor(total * weight))
  for (
    let remainder = total - allocated.reduce((sum, value) => sum + value, 0), index = 0;
    remainder > 0;
    remainder -= 1, index += 1
  ) {
    allocated[index % allocated.length] += 1
  }
  return allocated
}

const seedBanks = [
  {
    slug: 'evergreen',
    name: 'Evergreen Community Blood Center',
    city: 'Seattle',
    address: '410 Pine Street, Seattle, WA',
    phone: '(555) 010-0142',
    email: 'intake@evergreen.example',
    distanceMiles: 2.1,
    isPrimary: true,
    share: 0.42,
  },
  {
    slug: 'harbor',
    name: 'Harbor Regional Blood Services',
    city: 'Tacoma',
    address: '82 Harbor Avenue, Tacoma, WA',
    phone: '(555) 010-0188',
    email: 'care@harborregional.example',
    distanceMiles: 24.4,
    isPrimary: false,
    share: 0.28,
  },
  {
    slug: 'rose-city',
    name: 'Rose City Blood Bank',
    city: 'Portland',
    address: '225 West Burnside, Portland, OR',
    phone: '(555) 010-0125',
    email: 'connect@rosecity.example',
    distanceMiles: 1.9,
    isPrimary: false,
    share: 0.18,
  },
  {
    slug: 'inland',
    name: 'Inland Northwest Blood Center',
    city: 'Spokane',
    address: '710 Riverside Avenue, Spokane, WA',
    phone: '(555) 010-0171',
    email: 'hello@inlandnw.example',
    distanceMiles: 3.8,
    isPrimary: false,
    share: 0.12,
  },
]

let seedingPromise: Promise<void> | null = null

/**
 * Ensures baseline data exists in PostgreSQL. Safe to call from server actions and API routes;
 * concurrent callers share a single in-flight promise and exit immediately once seeded.
 */
export async function ensureSeeded() {
  if (seedingPromise) return seedingPromise

  seedingPromise = (async () => {
    await ensureSchemaReady()
    const [{ total: bankCount }] = await db.select({ total: count() }).from(bloodBanks)
    if (Number(bankCount) === 0) {
      const insertedBanks = await db
        .insert(bloodBanks)
        .values(
          seedBanks.map(({ share: _share, ...bank }) => ({
            ...bank,
            verified: true,
          })),
        )
        .onConflictDoNothing({ target: bloodBanks.slug })
        .returning()

      const banks = insertedBanks.length > 0 ? insertedBanks : await db.select().from(bloodBanks)
      const bankBySlug = new Map(banks.map((bank) => [bank.slug, bank]))
      const shares = seedBanks.map((bank) => bank.share)

      const stockRows: {
        bloodBankId: string
        bloodGroup: string
        bloodComponent: string
        units: number
        reserved: number
        quarantined: number
        reserveTarget: number
      }[] = []

      for (const groupEntry of baselineInventory) {
        const unitsByBank = allocate(groupEntry.units, shares)
        const reserveByBank = allocate(groupEntry.reserve, shares)

        seedBanks.forEach((seedBank, bankIndex) => {
          const bank = bankBySlug.get(seedBank.slug)
          if (!bank) return

          const bankUnitsByComp = allocate(unitsByBank[bankIndex], COMPONENT_SHARES)
          const bankReserveByComp = allocate(reserveByBank[bankIndex], COMPONENT_SHARES)

          SEED_COMPONENTS.forEach((component, compIndex) => {
            const units = bankUnitsByComp[compIndex]
            stockRows.push({
              bloodBankId: bank.id,
              bloodGroup: groupEntry.group,
              bloodComponent: component,
              units,
              reserved: Math.floor(units * 0.08),
              quarantined: Math.floor(units * 0.02),
              reserveTarget: bankReserveByComp[compIndex],
            })
          })
        })
      }

      if (stockRows.length > 0) {
        await db.insert(bloodInventoryStock).values(stockRows).onConflictDoNothing()
      }

      const primaryBank = bankBySlug.get('evergreen') ?? banks[0]
      if (primaryBank) {
        const [{ total: txCount }] = await db.select({ total: count() }).from(inventoryTransactions)
        if (Number(txCount) === 0) {
          await db.insert(inventoryTransactions).values([
            {
              bloodBankId: primaryBank.id,
              action: 'Stock received',
              actionType: 'add',
              bloodGroup: 'O−',
              bloodComponent: 'Red blood cells',
              quantity: 12,
              tone: 'positive',
              notes: 'Morning collection intake',
            },
            {
              bloodBankId: primaryBank.id,
              action: 'Units reserved',
              actionType: 'reserve',
              bloodGroup: 'A+',
              bloodComponent: 'Platelets',
              quantity: 6,
              tone: 'neutral',
              notes: 'Reserved for scheduled surgery',
            },
            {
              bloodBankId: primaryBank.id,
              action: 'Quality hold',
              actionType: 'quarantine',
              bloodGroup: 'AB−',
              bloodComponent: 'Plasma',
              quantity: 2,
              tone: 'negative',
              notes: 'Pending lab confirmation',
            },
            {
              bloodBankId: primaryBank.id,
              action: 'Stock received',
              actionType: 'add',
              bloodGroup: 'O+',
              bloodComponent: 'Whole blood',
              quantity: 18,
              tone: 'positive',
              notes: 'Community drive receipt',
            },
          ])
        }

        const [{ total: expiryCount }] = await db.select({ total: count() }).from(bloodUnitExpiryRecords)
        if (Number(expiryCount) === 0) {
          await db
            .insert(bloodUnitExpiryRecords)
            .values([
              {
                unitCode: 'BBU-4912',
                bloodBankId: primaryBank.id,
                bloodGroup: 'O−',
                bloodComponent: 'Red blood cells',
                units: 8,
                collectionDate: '2026-10-21',
                expiryDate: '2026-11-18',
                storageLocation: 'Refrigerator A · Shelf 2',
                status: 'Active',
              },
              {
                unitCode: 'BBU-4988',
                bloodBankId: primaryBank.id,
                bloodGroup: 'AB−',
                bloodComponent: 'Platelets',
                units: 4,
                collectionDate: '2026-11-12',
                expiryDate: '2026-11-19',
                storageLocation: 'Platelet incubator · Rack 1',
                status: 'Active',
              },
              {
                unitCode: 'BBU-5021',
                bloodBankId: primaryBank.id,
                bloodGroup: 'B+',
                bloodComponent: 'Plasma',
                units: 10,
                collectionDate: '2026-08-22',
                expiryDate: '2026-11-22',
                storageLocation: 'Freezer B · Shelf 4',
                status: 'Active',
              },
              {
                unitCode: 'BBU-5064',
                bloodBankId: primaryBank.id,
                bloodGroup: 'O+',
                bloodComponent: 'Whole blood',
                units: 6,
                collectionDate: '2026-10-27',
                expiryDate: '2026-11-24',
                storageLocation: 'Refrigerator B · Shelf 1',
                status: 'Active',
              },
              {
                unitCode: 'BBU-4810',
                bloodBankId: primaryBank.id,
                bloodGroup: 'A+',
                bloodComponent: 'Platelets',
                units: 3,
                collectionDate: '2026-11-08',
                expiryDate: '2026-11-16',
                storageLocation: 'Platelet incubator · Rack 3',
                status: 'Active',
              },
              {
                unitCode: 'BBU-4890',
                bloodBankId: primaryBank.id,
                bloodGroup: 'A−',
                bloodComponent: 'Red blood cells',
                units: 6,
                collectionDate: '2026-10-30',
                expiryDate: '2026-12-02',
                storageLocation: 'Refrigerator A · Shelf 4',
                status: 'Active',
              },
              {
                unitCode: 'BBU-5035',
                bloodBankId: primaryBank.id,
                bloodGroup: 'AB+',
                bloodComponent: 'Plasma',
                units: 5,
                collectionDate: '2026-09-05',
                expiryDate: '2026-12-08',
                storageLocation: 'Freezer A · Shelf 2',
                status: 'Active',
              },
              {
                unitCode: 'BBU-5077',
                bloodBankId: primaryBank.id,
                bloodGroup: 'B−',
                bloodComponent: 'Whole blood',
                units: 3,
                collectionDate: '2026-11-01',
                expiryDate: '2026-12-16',
                storageLocation: 'Refrigerator C · Shelf 1',
                status: 'Active',
              },
              {
                unitCode: 'BBU-4702',
                bloodBankId: primaryBank.id,
                bloodGroup: 'B+',
                bloodComponent: 'Plasma',
                units: 2,
                collectionDate: '2026-08-17',
                expiryDate: '2026-11-09',
                storageLocation: 'Freezer B · Shelf 2',
                status: 'Disposed',
                alertReviewed: true,
                disposalCode: 'DSP-1172',
                disposedDate: '2026-11-10',
                disposalReason: 'Expired · verified by quality team',
              },
            ])
            .onConflictDoNothing({ target: bloodUnitExpiryRecords.unitCode })
        }
      }
    }

    const [{ total: profileCount }] = await db.select({ total: count() }).from(donorProfiles)
    if (Number(profileCount) === 0) {
      await db
        .insert(donorProfiles)
        .values({
          donorId: 'donor-workspace',
          name: 'Alex Morgan',
          bloodGroup: 'O−',
          city: 'Seattle',
          state: 'WA',
          availability: 'available',
          aadhaarStatus: 'Not verified',
        })
        .onConflictDoNothing({ target: donorProfiles.donorId })
    }

    const [{ total: prefCount }] = await db.select({ total: count() }).from(donorNotificationPreferences)
    if (Number(prefCount) === 0) {
      await db
        .insert(donorNotificationPreferences)
        .values({
          donorId: 'donor-workspace',
          email: true,
          whatsapp: false,
          inApp: true,
          emergency: true,
          appointmentReminder: true,
          donationReminder: false,
        })
        .onConflictDoNothing({ target: donorNotificationPreferences.donorId })
    }

    const [{ total: notifCount }] = await db.select({ total: count() }).from(donorNotifications)
    if (Number(notifCount) === 0) {
      await db.insert(donorNotifications).values([
        {
          donorId: 'donor-workspace',
          title: 'Upcoming donation appointment',
          detail: 'Scheduled visit at Evergreen Community Blood Center · Dec 04, 2026',
          category: 'appointment',
          isRead: false,
        },
        {
          donorId: 'donor-workspace',
          title: 'Emergency O− supply alert',
          detail: 'Hospital network requested urgent O− units nearby',
          category: 'emergency',
          isRead: false,
        },
        {
          donorId: 'donor-workspace',
          title: 'Hydration & screening reminder',
          detail: 'Review pre-visit eligibility guidance before your donation',
          category: 'reminder',
          isRead: true,
        },
      ])
    }

    const [{ total: donationCount }] = await db.select({ total: count() }).from(donationRecords)
    if (Number(donationCount) === 0) {
      const banks = await db.select().from(bloodBanks)
      const primaryBankId = banks.find((bank) => bank.isPrimary)?.id ?? banks[0]?.id ?? null

      await db.insert(donationRecords).values([
        {
          recordCode: '0148',
          donorId: 'donor-workspace',
          bloodBankId: primaryBankId,
          centerName: 'Evergreen Community Blood Center',
          donationType: 'Whole blood',
          units: 1,
          status: 'Scheduled',
          donationDate: new Date('2026-12-04T10:30:00.000Z'),
          notes: 'Scheduled morning donation slot',
        },
        {
          recordCode: '0142',
          donorId: 'donor-workspace',
          bloodBankId: primaryBankId,
          centerName: 'Evergreen Community Blood Center',
          donationType: 'Whole blood',
          units: 1,
          status: 'Completed',
          donationDate: new Date('2026-08-18T14:00:00.000Z'),
          notes: 'Standard whole blood collection',
        },
        {
          recordCode: '0118',
          donorId: 'donor-workspace',
          bloodBankId: primaryBankId,
          centerName: 'Harbor Regional Blood Services',
          donationType: 'Whole blood',
          units: 1,
          status: 'Completed',
          donationDate: new Date('2026-05-14T11:15:00.000Z'),
          notes: 'Community drive donation',
        },
        {
          recordCode: '0097',
          donorId: 'donor-workspace',
          bloodBankId: primaryBankId,
          centerName: 'Evergreen Community Blood Center',
          donationType: 'Plasma',
          units: 1,
          status: 'Completed',
          donationDate: new Date('2026-01-22T09:45:00.000Z'),
          notes: 'Apheresis plasma donation',
        },
      ])
    }
  })().finally(() => {
    seedingPromise = null
  })

  return seedingPromise
}
