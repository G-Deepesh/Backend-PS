import { sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { ensureSeeded } from '@/lib/db/seed'
import { jsonError, jsonOk } from '@/lib/services/http'

export async function GET() {
  try {
    await ensureSeeded()
    await db.execute(sql`select 1`)
    return jsonOk({
      ok: true,
      service: 'pulse-share-api',
      database: process.env.DATABASE_URL ? 'postgresql' : 'embedded-pglite',
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Database connection failed.'
    return jsonError(message, 503)
  }
}
