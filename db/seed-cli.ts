import 'dotenv/config'
import { closeDb } from '../lib/db'
import { ensureSeeded } from '../lib/db/seed'

async function main() {
  await ensureSeeded()
  console.log('Pulse Share database seeded successfully.')
}

main()
  .catch((error) => {
    console.error('Failed to seed Pulse Share database:', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await closeDb()
  })
