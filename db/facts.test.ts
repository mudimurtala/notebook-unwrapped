import { beforeEach, describe, expect, it } from 'vitest'
import { testDb } from '../test/db'
import * as repo from './repo'

let db: repo.Db
beforeEach(async () => {
  db = await testDb()
})

const k = (naira: number) => Math.round(naira * 100)
const line = (item: string, naira: number, kind: 'sale' | 'expense' = 'sale', entryDate: string | null = null) => ({
  item, qty: null, unit: null, unitPriceKobo: null, amountKobo: k(naira), kind, entryDate,
})

async function notebookWith(pages: ReturnType<typeof line>[][]) {
  const nb = await repo.createNotebook(db, { slug: 'mama-bisi-abc234', shopName: 'Mama Bisi Provisions', language: 'pidgin', ownerKeyHash: 'h' })
  for (const lines of pages) {
    const page = await repo.createPage(db, { notebookId: nb.id, source: 'photo', status: 'read', model: 'm' })
    await repo.replacePageEntries(db, nb.id, page.id, lines)
  }
  return nb
}

describe('unwrap facts from SQL', () => {
  it('adds up a notebook across pages, grouping items case-blind', async () => {
    const nb = await notebookWith([
      [line('Rice', 70000, 'sale', '2026-12-10'), line('Maggi', 9500, 'sale', '2026-12-10'), line('Indomie', 6000, 'sale', '2026-12-10')],
      [line('rice ', 72000, 'sale', '2026-12-11'), line('Maggi', 9500, 'sale', '2026-12-11'), line('maggi', 9500, 'sale', '2026-12-11')],
      [line('Shop rent', 300000, 'expense', '2026-12-01'), line('Transport', 2000, 'expense', '2026-12-01')],
    ])
    const f = await repo.unwrapFacts(db, nb)
    expect(f).toMatchObject({
      shopName: 'Mama Bisi Provisions',
      pages: 3,
      lines: 8,
      distinctItems: 5,
      salesKobo: k(176500),
      expensesKobo: k(302000),
      salesLines: 6,
      days: 3,
      firstDate: '2026-12-01',
      lastDate: '2026-12-11',
    })
    expect(f.topSales).toEqual([
      { item: 'Rice', amountKobo: k(142000), times: 2 },
      { item: 'Maggi', amountKobo: k(28500), times: 3 },
      { item: 'Indomie', amountKobo: k(6000), times: 1 },
    ])
    expect(f.topExpenses[0]).toEqual({ item: 'Shop rent', amountKobo: k(300000), times: 1 })
    expect(f.mostOften).toEqual({ item: 'Maggi', amountKobo: k(28500), times: 3 })
    expect(f.biggestSale).toEqual({ item: 'rice', amountKobo: k(72000) })
    expect(f.busiestDay).toEqual({ date: '2026-12-11', salesKobo: k(91000) })
    expect(f.dailySales).toEqual([
      { date: '2026-12-10', salesKobo: k(85500) },
      { date: '2026-12-11', salesKobo: k(91000) },
    ])
  })

  it('handles a notebook with only expenses, and an empty one', async () => {
    const nb = await notebookWith([[line('Rentage', 300000, 'expense')]])
    const f = await repo.unwrapFacts(db, nb)
    expect(f.salesKobo).toBe(0)
    expect(f.mostOften).toBeNull()
    expect(f.biggestSale).toBeNull()
    expect(f.busiestDay).toBeNull()
    expect(f.dailySales).toEqual([])
    expect(f.days).toBe(1)

    const empty = await repo.createNotebook(db, { slug: 'empty-abc234', shopName: 'Empty', language: 'english', ownerKeyHash: 'h' })
    expect(await repo.unwrapFacts(db, empty)).toMatchObject({ lines: 0, pages: 0, salesKobo: 0, firstDate: null })
  })

  it('keeps reviews per language, newest first', async () => {
    const nb = await notebookWith([[line('Rice', 1000)]])
    await repo.saveReview(db, { notebookId: nb.id, language: 'pidgin', factsJson: { v: 1 }, storyJson: { s: 1 }, model: 'm' })
    await new Promise((r) => setTimeout(r, 5))
    await repo.saveReview(db, { notebookId: nb.id, language: 'pidgin', factsJson: { v: 2 }, storyJson: { s: 2 }, model: 'm' })
    expect((await repo.latestReview(db, nb.id, 'pidgin'))?.factsJson).toEqual({ v: 2 })
    expect(await repo.latestReview(db, nb.id, 'english')).toBeNull()
  })
})
