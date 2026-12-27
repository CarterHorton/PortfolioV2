import { readdir, readFile } from 'node:fs/promises'
import pg from 'pg'

export type Pool = pg.Pool
export type Queryable = Pick<pg.PoolClient, 'query'>

const migrationsDir = new URL('../migrations/', import.meta.url)

export function createPool(connectionString: string): Pool {
  const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 3000, statement_timeout: 10_000 })
  pool.on('error', (error) => console.error('Idle database connection failed', error))
  return pool
}

export async function transaction<T>(pool: Pool, work: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

/** The seed only runs on a brand-new database, so content deleted later stays deleted. */
export async function migrate(pool: Pool, seed?: (db: Queryable) => Promise<void>): Promise<void> {
  const files = (await readdir(migrationsDir)).filter((name) => name.endsWith('.sql')).sort()
  await transaction(pool, async (client) => {
    await client.query('SET LOCAL statement_timeout = 0')
    await client.query('SELECT pg_advisory_xact_lock(727001)')
    await client.query('CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY)')
    const { rows } = await client.query<{ name: string }>('SELECT name FROM migrations')
    const applied = new Set(rows.map((row) => row.name))
    for (const file of files) {
      if (applied.has(file)) continue
      await client.query(await readFile(new URL(file, migrationsDir), 'utf8'))
      await client.query('INSERT INTO migrations (name) VALUES ($1)', [file])
    }
    if (applied.size === 0) await seed?.(client)
  })
}
