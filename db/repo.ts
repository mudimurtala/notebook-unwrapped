import { and, asc, desc, eq, sql } from 'drizzle-orm'
import type { PgAsyncDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import * as schema from './schema'
import type { AskCall, AskResult } from '../src/core/ask/calls'
import type { Facts, ItemTotal } from '../src/core/unwrap/facts'
import { SAMPLE, sampleLines } from '../src/core/unwrap/sample'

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

type Row = Record<string, unknown>
const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v))
const rowsOf = (r: unknown): Row[] => (Array.isArray(r) ? r : ((r as { rows?: Row[] }).rows ?? [])) as Row[]

/**
 * Every number in an unwrap, from SQL over confirmed lines only (ADR 0003). Items are grouped case-blind,
 * and a line's day is the date written on its page, or the day it was saved in Lagos when the page had none.
 */
export async function unwrapFacts(db: Db, notebook: { id: string; shopName: string }): Promise<Facts> {
  const id = notebook.id
  const base = sql`notebook_id = ${id} AND confirmed`
  const day = sql`coalesce(entry_date, (created_at AT TIME ZONE 'Africa/Lagos')::date)`

  const [totals, top, often, biggest, busiest, span, daily] = await Promise.all([
    db.execute(sql`
      SELECT
        coalesce(sum(amount_kobo) FILTER (WHERE kind = 'sale'), 0) AS sales,
        coalesce(sum(amount_kobo) FILTER (WHERE kind = 'expense'), 0) AS expenses,
        count(*) FILTER (WHERE kind = 'sale') AS sales_lines,
        count(*) AS lines,
        count(DISTINCT page_id) AS pages,
        count(DISTINCT lower(trim(item))) AS items
      FROM entries WHERE ${base}`),
    db.execute(sql`
      SELECT kind, item, amount, times FROM (
        SELECT kind, min(trim(item)) AS item, sum(amount_kobo) AS amount, count(*) AS times,
          row_number() OVER (PARTITION BY kind ORDER BY sum(amount_kobo) DESC, min(trim(item))) AS rank
        FROM entries WHERE ${base} GROUP BY kind, lower(trim(item))
      ) ranked WHERE rank <= 3 ORDER BY kind, rank`),
    db.execute(sql`
      SELECT min(trim(item)) AS item, sum(amount_kobo) AS amount, count(*) AS times
      FROM entries WHERE ${base} AND kind = 'sale'
      GROUP BY lower(trim(item)) ORDER BY count(*) DESC, sum(amount_kobo) DESC LIMIT 1`),
    db.execute(sql`
      SELECT trim(item) AS item, amount_kobo AS amount FROM entries
      WHERE ${base} AND kind = 'sale' ORDER BY amount_kobo DESC, position LIMIT 1`),
    db.execute(sql`
      SELECT ${day}::text AS day, sum(amount_kobo) AS amount FROM entries
      WHERE ${base} AND kind = 'sale' GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 1`),
    db.execute(sql`
      SELECT count(DISTINCT ${day}) AS days, min(${day})::text AS first, max(${day})::text AS last
      FROM entries WHERE ${base}`),
    db.execute(sql`
      SELECT day, amount FROM (
        SELECT ${day}::text AS day, sum(amount_kobo) AS amount FROM entries
        WHERE ${base} AND kind = 'sale' GROUP BY 1 ORDER BY 1 DESC LIMIT 14
      ) recent ORDER BY day`),
  ])

  const t = rowsOf(totals)[0] ?? {}
  const item = (r: Row): ItemTotal => ({ item: String(r.item), amountKobo: num(r.amount), times: num(r.times) })
  const topRows = rowsOf(top)
  const o = rowsOf(often)[0]
  const b = rowsOf(biggest)[0]
  const d = rowsOf(busiest)[0]
  const sp = rowsOf(span)[0] ?? {}

  return {
    shopName: notebook.shopName,
    pages: num(t.pages),
    lines: num(t.lines),
    distinctItems: num(t.items),
    salesKobo: num(t.sales),
    expensesKobo: num(t.expenses),
    salesLines: num(t.sales_lines),
    topSales: topRows.filter((r) => r.kind === 'sale').map(item),
    topExpenses: topRows.filter((r) => r.kind === 'expense').map(item),
    mostOften: o ? item(o) : null,
    biggestSale: b ? { item: String(b.item), amountKobo: num(b.amount) } : null,
    busiestDay: d ? { date: String(d.day), salesKobo: num(d.amount) } : null,
    days: num(sp.days),
    firstDate: (sp.first as string | null) ?? null,
    lastDate: (sp.last as string | null) ?? null,
    dailySales: rowsOf(daily).map((r) => ({ date: String(r.day), salesKobo: num(r.amount) })),
  }
}

/** The latest saved story for this notebook in this language, if any. */
export async function latestReview(db: Db, notebookId: string, language: 'pidgin' | 'english') {
  const [row] = await db
    .select()
    .from(schema.reviews)
    .where(and(eq(schema.reviews.notebookId, notebookId), eq(schema.reviews.language, language)))
    .orderBy(desc(schema.reviews.createdAt))
    .limit(1)
  return row ?? null
}

export async function saveReview(
  db: Db,
  input: { notebookId: string; language: 'pidgin' | 'english'; factsJson: unknown; storyJson: unknown; model: string | null },
) {
  const [row] = await db.insert(schema.reviews).values(input).returning()
  return row
}

/** Distinct item names in a notebook, so a question can be matched to the trader's own words. */
export async function itemNames(db: Db, notebookId: string): Promise<string[]> {
  const r = await db.execute(sql`
    SELECT min(trim(item)) AS item FROM entries WHERE notebook_id = ${notebookId} AND confirmed
    GROUP BY lower(trim(item)) ORDER BY count(*) DESC LIMIT 300`)
  return rowsOf(r).map((x) => String(x.item))
}

/**
 * Runs one "Ask your notebook" call. Every query is fixed here; the question only fills in parameters
 * (kind, item, dates), which go to Postgres as bound values, never as SQL text (ADR 0003).
 */
export async function runAsk(db: Db, notebookId: string, call: AskCall): Promise<AskResult> {
  const day = sql`coalesce(entry_date, (created_at AT TIME ZONE 'Africa/Lagos')::date)`
  const where = (extra: { kind?: 'sale' | 'expense'; item?: string | null; from?: string | null; to?: string | null }) => {
    const parts = [sql`notebook_id = ${notebookId}`, sql`confirmed`]
    if (extra.kind) parts.push(sql`kind = ${extra.kind}`)
    if (extra.item) parts.push(sql`lower(trim(item)) = lower(trim(${extra.item}))`)
    if (extra.from) parts.push(sql`${day} >= ${extra.from}::date`)
    if (extra.to) parts.push(sql`${day} <= ${extra.to}::date`)
    return sql.join(parts, sql` AND `)
  }

  switch (call.tool) {
    case 'total': {
      const [r] = rowsOf(await db.execute(sql`SELECT coalesce(sum(amount_kobo), 0) AS amount, count(*) AS lines FROM entries WHERE ${where(call)}`))
      return { tool: 'total', amountKobo: num(r?.amount), lines: num(r?.lines) }
    }
    case 'top_items': {
      const rows = rowsOf(await db.execute(sql`
        SELECT min(trim(item)) AS item, sum(amount_kobo) AS amount, count(*) AS times FROM entries WHERE ${where(call)}
        GROUP BY lower(trim(item)) ORDER BY sum(amount_kobo) DESC, min(trim(item)) LIMIT ${call.limit}`))
      return { tool: 'top_items', items: rows.map((r) => ({ item: String(r.item), amountKobo: num(r.amount), times: num(r.times) })) }
    }
    case 'item': {
      const [r] = rowsOf(await db.execute(sql`
        SELECT min(trim(item)) AS item,
          coalesce(sum(amount_kobo) FILTER (WHERE kind = 'sale'), 0) AS sales,
          count(*) FILTER (WHERE kind = 'sale') AS sold,
          sum(qty) FILTER (WHERE kind = 'sale') AS qty,
          coalesce(sum(amount_kobo) FILTER (WHERE kind = 'expense'), 0) AS expenses,
          count(*) FILTER (WHERE kind = 'expense') AS bought,
          min(${day})::text AS first, max(${day})::text AS last
        FROM entries WHERE ${where({ item: call.item })}`))
      return {
        tool: 'item',
        item: r?.item ? String(r.item) : call.item,
        salesKobo: num(r?.sales),
        sold: num(r?.sold),
        qty: r?.qty === null || r?.qty === undefined ? null : Number(r.qty),
        expensesKobo: num(r?.expenses),
        bought: num(r?.bought),
        firstDate: (r?.first as string | null) ?? null,
        lastDate: (r?.last as string | null) ?? null,
      }
    }
    case 'best_day':
    case 'days': {
      const rows = rowsOf(await db.execute(sql`
        SELECT ${day}::text AS day, sum(amount_kobo) AS amount FROM entries WHERE ${where(call)}
        GROUP BY 1 ORDER BY ${call.tool === 'best_day' ? sql`2 DESC, 1` : sql`1`} LIMIT ${call.tool === 'best_day' ? 1 : 31}`))
      const days = rows.map((r) => ({ date: String(r.day), amountKobo: num(r.amount) }))
      return call.tool === 'best_day' ? { tool: 'best_day', day: days[0] ?? null } : { tool: 'days', days }
    }
    case 'profit': {
      const [r] = rowsOf(await db.execute(sql`
        SELECT coalesce(sum(amount_kobo) FILTER (WHERE kind = 'sale'), 0) AS sales,
               coalesce(sum(amount_kobo) FILTER (WHERE kind = 'expense'), 0) AS expenses
        FROM entries WHERE ${where(call)}`))
      return { tool: 'profit', salesKobo: num(r?.sales), expensesKobo: num(r?.expenses) }
    }
    case 'unknown':
      return { tool: 'unknown' }
  }
}

/** The sample notebook in the database, created once, so anyone can ask it questions. */
export async function ensureSample(db: Db) {
  const found = await findNotebook(db, SAMPLE.slug)
  if (found) return found
  let nb
  try {
    nb = await createNotebook(db, { slug: SAMPLE.slug, shopName: SAMPLE.shopName, language: 'pidgin', ownerKeyHash: SAMPLE.ownerKeyHash })
  } catch {
    // Two first visits at once: the other request created it and fills it in.
    const again = await findNotebook(db, SAMPLE.slug)
    if (!again) throw new Error('Could not create the sample notebook.')
    return again
  }
  // Only the request that created the notebook fills it, so the lines can never be added twice.
  for (const lines of sampleLines()) {
    const page = await createPage(db, { notebookId: nb.id, source: 'photo', status: 'read', model: null })
    await replacePageEntries(db, nb.id, page.id, lines)
  }
  return nb
}
