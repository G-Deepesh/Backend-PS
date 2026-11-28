import fs from 'node:fs'
import path from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { drizzle as drizzlePg, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite'
import { Pool } from 'pg'
import * as schema from './schema'

const globalForDb = globalThis as unknown as {
  pulseSharePool?: Pool
  pulseSharePglite?: PGlite
  pulseShareSchemaReady?: Promise<void>
}

const useExternalPostgres = Boolean(process.env.DATABASE_URL?.trim())

function getPool(): Pool | null {
  if (!useExternalPostgres) return null
  if (!globalForDb.pulseSharePool) {
    globalForDb.pulseSharePool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    })
  }
  return globalForDb.pulseSharePool
}

function getPglite(): PGlite | null {
  if (useExternalPostgres) return null
  if (!globalForDb.pulseSharePglite) {
    const dataDir = path.join(process.cwd(), 'data', 'pulse-share-pg')
    fs.mkdirSync(dataDir, { recursive: true })
    globalForDb.pulseSharePglite = new PGlite(dataDir)
  }
  return globalForDb.pulseSharePglite
}

export const pool = getPool()
export const pglite = getPglite()

export const db: NodePgDatabase<typeof schema> = useExternalPostgres
  ? drizzlePg(pool!, { schema })
  : (drizzlePglite(pglite!, { schema }) as unknown as NodePgDatabase<typeof schema>)

export async function ensureSchemaReady() {
  if (useExternalPostgres) return

  if (!globalForDb.pulseShareSchemaReady) {
    globalForDb.pulseShareSchemaReady = (async () => {
      const client = getPglite()!
      await client.waitReady
      const schemaPath = path.join(process.cwd(), 'db', 'schema.sql')
      const ddl = fs.readFileSync(schemaPath, 'utf8')
      await client.exec(ddl)
    })()
  }

  return globalForDb.pulseShareSchemaReady
}

export async function closeDb() {
  if (globalForDb.pulseSharePool) {
    await globalForDb.pulseSharePool.end()
    globalForDb.pulseSharePool = undefined
  }
  if (globalForDb.pulseSharePglite) {
    await globalForDb.pulseSharePglite.close()
    globalForDb.pulseSharePglite = undefined
  }
}
