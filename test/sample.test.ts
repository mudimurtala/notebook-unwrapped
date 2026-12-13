import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as repo from '../db/repo'
import { buildStory } from '../src/core/unwrap/story'
import { testDb } from './db'

// The sample notebook judges and visitors can unwrap without spending AI credits.
// Its numbers come from the real SQL in db/repo.ts over the lines below, and its words from our templates.
// If the SQL or the templates change, this test fails until the file is rebuilt: UPDATE_SAMPLE=1 npx vitest run test/sample.test.ts

const FILE = join(import.meta.dirname, '..', 'public', 'sample', 'notebook.json')
const N = (naira: number) => naira * 100
type L = [item: string, naira: number, qty?: number, unit?: string]

const sales = (date: string, lines: L[]) => ({ date, kind: 'sale' as const, lines })
const expenses = (date: string, lines: L[]) => ({ date, kind: 'expense' as const, lines })

export const SAMPLE_PAGES = [
  expenses('2026-12-01', [['Restock, Ipata market', 310000], ['Shop rent, December', 35000], ['Transport', 3500], ['Nylon bags', 2000]]),
  sales('2026-12-02', [['Rice', 78000, 1, 'bag'], ['Maggi', 9500, 1, 'carton'], ['Indomie', 13500, 1, 'carton'], ['Peak milk', 7200, 6, 'tin'], ['Eggs', 5500, 1, 'crate']]),
  sales('2026-12-03', [['Maggi', 19000, 2, 'carton'], ['Semovita', 16000, 1, 'bag'], ['Kings oil', 14500, 1, 'gallon'], ['Sugar', 3600, 2, 'pack'], ['Bournvita', 4800, 1, 'tin']]),
  sales('2026-12-04', [['Rice', 156000, 2, 'bag'], ['Spaghetti', 19000, 1, 'carton'], ['Maggi', 9500, 1, 'carton'], ['Eggs', 11000, 2, 'crate']]),
  sales('2026-12-05', [['Indomie', 27000, 2, 'carton'], ['Maggi', 9500, 1, 'carton'], ['Peak milk', 3600, 3, 'tin'], ['Kings oil', 14500, 1, 'gallon'], ['Sugar', 1800, 1, 'pack'], ['Rice', 39000, 0.5, 'bag']]),
  expenses('2026-12-05', [['Light bill', 6000], ['Transport', 2500]]),
  sales('2026-12-06', [['Maggi', 9500, 1, 'carton'], ['Semovita', 32000, 2, 'bag'], ['Eggs', 5500, 1, 'crate'], ['Bournvita', 9600, 2, 'tin']]),
]

async function buildSample() {
  const db = await testDb()
  const nb = await repo.createNotebook(db, { slug: 'sample-mama-bisi', shopName: 'Mama Bisi Provisions', language: 'pidgin', ownerKeyHash: 'sample' })
  for (const page of SAMPLE_PAGES) {
    const p = await repo.createPage(db, { notebookId: nb.id, source: 'photo', status: 'read', model: null })
    await repo.replacePageEntries(
      db,
      nb.id,
      p.id,
      page.lines.map(([item, naira, qty, unit]) => ({ item, qty: qty ?? null, unit: unit ?? null, unitPriceKobo: null, amountKobo: N(naira), kind: page.kind, entryDate: page.date })),
    )
  }
  const facts = await repo.unwrapFacts(db, nb)
  return { shopName: nb.shopName, facts, stories: { pidgin: buildStory(facts, 'pidgin', null), english: buildStory(facts, 'english', null) } }
}

describe('sample notebook', () => {
  it('matches what the real SQL and templates produce', async () => {
    const sample = await buildSample()
    if (process.env.UPDATE_SAMPLE || !existsSync(FILE)) writeFileSync(FILE, JSON.stringify(sample, null, 2) + '\n')
    expect(JSON.parse(readFileSync(FILE, 'utf8'))).toEqual(sample)
    // A good demo: profit, a clear top seller, a regular item and a busy day all show up.
    expect(sample.stories.english.slides.map((s) => s.id)).toEqual(['opening', 'sales_total', 'top_item', 'most_often', 'biggest_sale', 'busiest_day', 'expenses', 'net', 'personality', 'closing'])
    expect(sample.facts.salesKobo).toBeGreaterThan(sample.facts.expensesKobo)
  })
})
