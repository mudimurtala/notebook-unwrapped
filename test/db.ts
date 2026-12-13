import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Db } from '../db/repo'
import * as schema from '../db/schema'

const MIGRATIONS = join(import.meta.dirname, '..', 'netlify', 'database', 'migrations')

/** A fresh in-memory Postgres with every real migration applied, in order. */
export async function testDb(): Promise<Db> {
  const client = new PGlite()
  for (const dir of readdirSync(MIGRATIONS).sort()) {
    const sqlText = readFileSync(join(MIGRATIONS, dir, 'migration.sql'), 'utf8')
    for (const statement of sqlText.split('--> statement-breakpoint')) {
      if (statement.trim()) await client.exec(statement)
    }
  }
  return drizzle({ client, schema }) as unknown as Db
}
