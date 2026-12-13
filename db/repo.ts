import { and, asc, eq, sql } from 'drizzle-orm'
import type { PgAsyncDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import * as schema from './schema'

// Every database read and write the API needs, in one place. Functions take the db as an argument
// so tests run the same code against an in-memory Postgres (PGlite) with our real migrations.
// No interactive transactions: the Netlify driver runs over HTTP.

export type Db = PgAsyncDatabase<PgQueryResultHKT, typeof schema>

export type NewEntry = {
  item: string
  qty: number | null
  unit: string | null
  unitPriceKobo: number | null
  amountKobo: number
  kind: 'sale' | 'expense'
  entryDate: string | null
}

export async function createNotebook(
  db: Db,
  input: { slug: string; shopName: string; language: 'pidgin' | 'english'; ownerKeyHash: string },
) {
  const [row] = await db.insert(schema.notebooks).values(input).returning()
  return row
}

export async function findNotebook(db: Db, slug: string) {
  const [row] = await db.select().from(schema.notebooks).where(eq(schema.notebooks.slug, slug)).limit(1)
  return row ?? null
}

export async function deleteNotebook(db: Db, notebookId: string) {
  await db.delete(schema.notebooks).where(eq(schema.notebooks.id, notebookId))
}

export async function createPage(
  db: Db,
  input: { notebookId: string; source: 'photo' | 'voice'; status: 'read' | 'failed'; model: string | null; error?: string | null },
) {
  const [row] = await db.insert(schema.pages).values({ ...input, error: input.error ?? null }).returning()
  return row
}

export async function findPage(db: Db, notebookId: string, pageId: string) {
  const [row] = await db
    .select()
    .from(schema.pages)
    .where(and(eq(schema.pages.id, pageId), eq(schema.pages.notebookId, notebookId)))
    .limit(1)
  return row ?? null
}

/** Removes a page and its lines (lines first: the foreign key would only null them). */
export async function deletePage(db: Db, notebookId: string, pageId: string) {
  await db.delete(schema.entries).where(and(eq(schema.entries.notebookId, notebookId), eq(schema.entries.pageId, pageId)))
  await db.delete(schema.pages).where(and(eq(schema.pages.notebookId, notebookId), eq(schema.pages.id, pageId)))
}

/** Saves the trader's confirmed lines for one page, replacing anything saved for it before. */
export async function replacePageEntries(db: Db, notebookId: string, pageId: string, lines: NewEntry[]) {
  await db.delete(schema.entries).where(and(eq(schema.entries.notebookId, notebookId), eq(schema.entries.pageId, pageId)))
  if (lines.length === 0) return []
  return db
    .insert(schema.entries)
    .values(lines.map((l, position) => ({ ...l, position, notebookId, pageId, confirmed: true, confidence: 'sure' as const })))
    .returning()
}

export async function listPages(db: Db, notebookId: string) {
  return db.select().from(schema.pages).where(eq(schema.pages.notebookId, notebookId)).orderBy(asc(schema.pages.createdAt))
}

export async function listEntries(db: Db, notebookId: string) {
  return db
    .select()
    .from(schema.entries)
    .where(and(eq(schema.entries.notebookId, notebookId), eq(schema.entries.confirmed, true)))
    .orderBy(asc(schema.entries.createdAt), asc(schema.entries.position))
}

/**
 * Counts one AI call against today's cap. Returns allowed false once the cap is passed.
 * One atomic upsert, so two phones at once cannot both slip past the last slot.
 */
export async function reserveAiCall(db: Db, day: string, cap: number) {
  const [row] = await db
    .insert(schema.aiUsage)
    .values({ day, calls: 1, estCredits: 0 })
    .onConflictDoUpdate({ target: schema.aiUsage.day, set: { calls: sql`${schema.aiUsage.calls} + 1` } })
    .returning({ calls: schema.aiUsage.calls })
  return { allowed: row.calls <= cap, calls: row.calls }
}

export async function addAiCredits(db: Db, day: string, credits: number) {
  if (!Number.isFinite(credits) || credits <= 0) return
  await db
    .update(schema.aiUsage)
    .set({ estCredits: sql`${schema.aiUsage.estCredits} + ${credits}` })
    .where(eq(schema.aiUsage.day, day))
}

export async function getAiUsage(db: Db, day: string) {
  const [row] = await db.select().from(schema.aiUsage).where(eq(schema.aiUsage.day, day)).limit(1)
  return row ?? { day, calls: 0, estCredits: 0 }
}
