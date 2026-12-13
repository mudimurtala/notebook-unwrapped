import { beforeEach, describe, expect, it } from 'vitest'
import { testDb } from '../test/db'
import * as repo from './repo'

let db: repo.Db
beforeEach(async () => {
  db = await testDb()
})

const notebook = () =>
  repo.createNotebook(db, { slug: 'mama-tope-abc123', shopName: 'Mama Tope', language: 'pidgin', ownerKeyHash: 'h'.repeat(64) })

const line = (over: Partial<repo.NewEntry> = {}): repo.NewEntry => ({
  item: 'Rice',
  qty: 2,
  unit: null,
  unitPriceKobo: 625_000,
  amountKobo: 1_250_000,
  kind: 'sale',
  entryDate: '2024-08-15',
  ...over,
})

describe('repo against real migrations', () => {
  it('creates and finds a notebook, refuses a duplicate slug', async () => {
    const nb = await notebook()
    expect(nb.isPublic).toBe(false)
    expect((await repo.findNotebook(db, 'mama-tope-abc123'))?.id).toBe(nb.id)
    expect(await repo.findNotebook(db, 'nope')).toBeNull()
    await expect(notebook()).rejects.toThrow()
  })

  it('stores half quantities and units (migration entry_unit_qty_position)', async () => {
    const nb = await notebook()
    const page = await repo.createPage(db, { notebookId: nb.id, source: 'photo', status: 'read', model: 'm' })
    const [saved] = await repo.replacePageEntries(db, nb.id, page.id, [line({ qty: 0.5, unit: 'bag' })])
    expect(saved.qty).toBe(0.5)
    expect(saved.unit).toBe('bag')
    expect(saved.confirmed).toBe(true)
  })

  it('replaces a page’s lines on save instead of adding duplicates', async () => {
    const nb = await notebook()
    const page = await repo.createPage(db, { notebookId: nb.id, source: 'photo', status: 'read', model: 'm' })
    await repo.replacePageEntries(db, nb.id, page.id, [line(), line({ item: 'Oil' })])
    await repo.replacePageEntries(db, nb.id, page.id, [line({ item: 'Sugar' })])
    const all = await repo.listEntries(db, nb.id)
    expect(all.map((e) => e.item)).toEqual(['Sugar'])
    await repo.replacePageEntries(db, nb.id, page.id, [])
    expect(await repo.listEntries(db, nb.id)).toHaveLength(0)
  })

  it('keeps big naira amounts exact (bigint kobo)', async () => {
    const nb = await notebook()
    const page = await repo.createPage(db, { notebookId: nb.id, source: 'voice', status: 'read', model: 'm' })
    await repo.replacePageEntries(db, nb.id, page.id, [line({ amountKobo: 48_200_000_000 })])
    const [e] = await repo.listEntries(db, nb.id)
    expect(e.amountKobo).toBe(48_200_000_000)
  })

  it('only finds a page inside its own notebook', async () => {
    const a = await notebook()
    const b = await repo.createNotebook(db, { slug: 'other-xyz789', shopName: 'Other', language: 'english', ownerKeyHash: 'k'.repeat(64) })
    const page = await repo.createPage(db, { notebookId: a.id, source: 'photo', status: 'read', model: 'm' })
    expect(await repo.findPage(db, b.id, page.id)).toBeNull()
    expect((await repo.findPage(db, a.id, page.id))?.id).toBe(page.id)
  })

  it('deleting a notebook removes its pages and lines', async () => {
    const nb = await notebook()
    const page = await repo.createPage(db, { notebookId: nb.id, source: 'photo', status: 'read', model: 'm' })
    await repo.replacePageEntries(db, nb.id, page.id, [line()])
    await repo.deleteNotebook(db, nb.id)
    expect(await repo.listPages(db, nb.id)).toHaveLength(0)
    expect(await repo.listEntries(db, nb.id)).toHaveLength(0)
  })

  it('counts AI calls per day and stops at the cap', async () => {
    const day = '2026-12-13'
    expect(await repo.reserveAiCall(db, day, 2)).toEqual({ allowed: true, calls: 1 })
    expect(await repo.reserveAiCall(db, day, 2)).toEqual({ allowed: true, calls: 2 })
    expect(await repo.reserveAiCall(db, day, 2)).toEqual({ allowed: false, calls: 3 })
    expect((await repo.reserveAiCall(db, '2026-12-14', 2)).allowed).toBe(true)
    await repo.addAiCredits(db, day, 0.25)
    await repo.addAiCredits(db, day, 0.5)
    await repo.addAiCredits(db, day, Number.NaN)
    expect((await repo.getAiUsage(db, day)).estCredits).toBeCloseTo(0.75, 5)
  })

  it('keeps lines in the order they were written on the page', async () => {
    const nb = await notebook()
    const page = await repo.createPage(db, { notebookId: nb.id, source: 'photo', status: 'read', model: 'm' })
    const items = ['Fresh fish', 'Meat', 'Oha', 'Thickner', 'Crayfish', 'Egusi', 'Ogbono', 'Garri', 'Semo', 'Red oil', 'Tatashi', 'Salt']
    await repo.replacePageEntries(db, nb.id, page.id, items.map((item) => line({ item })))
    expect((await repo.listEntries(db, nb.id)).map((e) => e.item)).toEqual(items)
  })
})
