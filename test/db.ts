import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Db } from '../db/repo'
import * as schema from '../db/schema'

const MIGRATIONS = join(import.meta.dirname, '..', 'netlify', 'database', 'migrations')

// Starting PGlite is the slow part (it compiles Postgres to run in memory), so each test file starts it once
// and every test after that gets the same database emptied. Vitest runs files in separate workers, so files
// never share data.
let shared: Promise<{ client: PGlite; db: Db; tables: string[] }> | null = null

async function start() {
  const client = new PGlite()
  for (const dir of readdirSync(MIGRATIONS).sort()) {
    const sqlText = readFileSync(join(MIGRATIONS, dir, 'migration.sql'), 'utf8')
    for (const statement of sqlText.split('--> statement-breakpoint')) {
      if (statement.trim()) await client.exec(statement)
    }
  }
  const { rows } = await client.query<{ tablename: string }>(`SELECT tablename FROM pg_tables WHERE schemaname = 'public'`)
  return { client, db: drizzle({ client, schema }) as unknown as Db, tables: rows.map((r) => `"${r.tablename}"`) }
}

/** An empty in-memory Postgres with every real migration applied, in order. */
export async function testDb(): Promise<Db> {
  if (!shared) {
    shared = start()
    return (await shared).db
  }
  const { client, db, tables } = await shared
  if (tables.length) await client.exec(`TRUNCATE ${tables.join(', ')} RESTART IDENTITY CASCADE`)
  return db
}
