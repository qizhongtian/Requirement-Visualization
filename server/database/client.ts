import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

let pool: Pool | null = null
let database: ReturnType<typeof drizzle<typeof schema>> | null = null

function resolveDatabaseUrl(): string {
  const config = useRuntimeConfig()
  return String(config.databaseUrl || process.env.DATABASE_URL || process.env.NUXT_DATABASE_URL || '').trim()
}

export function isPostgresEnabled(): boolean {
  return Boolean(resolveDatabaseUrl())
}

export function getDatabase() {
  if (database) return database
  const databaseUrl = resolveDatabaseUrl()
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not configured')
  }
  pool = new Pool({
    connectionString: databaseUrl,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 8_000,
  })
  database = drizzle(pool, { schema })
  return database
}

export async function closeDatabase(): Promise<void> {
  if (pool) {
    await pool.end()
    pool = null
  }
  database = null
}
