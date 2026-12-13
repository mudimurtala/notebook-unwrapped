import { beforeEach, describe, expect, it } from 'vitest'
import { testDb } from '../../test/db'
import type { Db } from '../../db/repo'
import {
  handleCreateNotebook,
  handleDeletePage,
  handleNotebook,
  handleReadPage,
  handleSavePageLines,
  OWNER_HEADER,
  type Deps,
} from './api'
import { parseModelText, type PageReader } from './read-page'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const body = (r: Response): Promise<any> => r.json()

// The shopping list exactly as Flash Lite read it in the lab: Garri misread as 19,000.
const shoppingListText = JSON.stringify({
  type: 'shopping_list',
  currency: 'NGN',
  totals: [124500, 134000],
  summary: 'Market list of food items.',
  lines: [
    ['Fresh fish', 10000], ['Meat', 20000], ['Oha', 2000], ['Thickner', 1000], ['Crayfish', 16000],
    ['Egusi', 4000], ['Ogbono', 5000], ['Garri', 19000], ['Semo', 6500], ['Red oil', 8000], ['G/oil', 8000],
    ['Fresh tomatoes', 7000], ['Fresh pepper', 2000], ['Tatashi', 2000], ['Shombo', 2000], ['Onions', 3000],
    ['Ginger', 1500], ['Garlic', 1000], ['Tin tomato', 3000], ['Spices', 2500], ['Stock fish', 10000],
  ].map(([item, amount]) => ({ item, price: null, amount, kind: 'expense' })).concat([{ item: 'Total', price: null, amount: 124500, kind: 'total' }] as never),
})

const meta = { model: 'gemini-3.5-flash-lite', ms: 10, usage: { input: 2000, output: 600, thinking: 0 }, estCredits: 0.38 }
const goodReader: PageReader = async () => parseModelText(shoppingListText, meta)
const brokenReader: PageReader = async () => parseModelText('not json', meta)

let db: Db
let deps: Deps
beforeEach(async () => {
  db = await testDb()
  deps = { db, read: goodReader, now: () => new Date('2026-12-13T10:00:00Z'), dailyCap: 3 }
})

const post = (body: unknown) =>
  new Request('http://x/api/notebooks', { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } })

const withKey = (key: string | null, init: RequestInit = {}) => {
  const headers = new Headers(init.headers)
  if (key) headers.set(OWNER_HEADER, key)
  return new Request('http://x/api', { ...init, headers })
}

const photo = (type = 'image/jpeg', bytes = 10) => {
  const form = new FormData()
  form.append('file', new File([new Uint8Array(bytes)], 'page.jpg', { type }))
  return form
}

async function newNotebook() {
  const res = await handleCreateNotebook(post({ shopName: 'Mama Tope Provisions', language: 'english' }), deps)
  expect(res.status).toBe(201)
  return (await body(res)) as { slug: string; ownerKey: string; shopName: string; language: string }
}

describe('create notebook', () => {
  it('returns a slug and an owner key once', async () => {
    const nb = await newNotebook()
    expect(nb.slug).toMatch(/^mama-tope-provisions-[a-z2-9]{6}$/)
    expect(nb.ownerKey.length).toBe(32)
    expect(nb.language).toBe('english')
  })

  it('refuses a bad shop name or method', async () => {
    expect((await handleCreateNotebook(post({ shopName: 'A' }), deps)).status).toBe(400)
    expect((await handleCreateNotebook(post('nonsense'), deps)).status).toBe(400)
    expect((await handleCreateNotebook(new Request('http://x', { method: 'GET' }), deps)).status).toBe(405)
  })
})

describe('owner checks', () => {
  it('needs the right key', async () => {
    const nb = await newNotebook()
    expect((await handleNotebook(withKey(null), deps, nb.slug)).status).toBe(403)
    expect((await handleNotebook(withKey('wrong-key'), deps, nb.slug)).status).toBe(403)
    expect((await handleNotebook(withKey(nb.ownerKey), deps, 'missing-slug')).status).toBe(404)
    const ok = await handleNotebook(withKey(nb.ownerKey), deps, nb.slug)
    expect(ok.status).toBe(200)
    expect(await body(ok)).toMatchObject({ pages: [], totals: { salesKobo: 0, expensesKobo: 0, lines: 0 }, readsLeftToday: 3 })
  })
})

describe('read a page, then save the checked lines', () => {
  it('runs the whole Day 1 flow', async () => {
    const nb = await newNotebook()

    const read = await handleReadPage(withKey(nb.ownerKey, { method: 'POST', body: photo() }), deps, nb.slug)
    expect(read.status).toBe(200)
    const reading = await body(read)
    expect(reading.drafts).toHaveLength(21)
    expect(reading.drafts.find((d: { item: string }) => d.item === 'Total')).toBeUndefined()
    expect(reading.totalMatches).toBe(false)
    expect(reading.writtenTotalsKobo).toEqual([12_450_000, 13_400_000])
    expect(reading.readsLeftToday).toBe(2)

    // The trader fixes Garri to 10,000 before saving.
    const fixed = reading.drafts.map((d: { item: string; amountKobo: number }) =>
      d.item === 'Garri' ? { ...d, amountKobo: 1_000_000 } : d,
    )
    const lines = fixed.map(({ key: _k, confidence: _c, note: _n, ...line }: Record<string, unknown>) => line)
    const save = await handleSavePageLines(
      withKey(nb.ownerKey, { method: 'PUT', body: JSON.stringify({ lines }) }),
      deps,
      nb.slug,
      reading.pageId,
    )
    expect(save.status).toBe(200)
    expect(await body(save)).toMatchObject({ saved: 21, totals: { expensesKobo: 12_450_000 } })

    const view = await body(await handleNotebook(withKey(nb.ownerKey), deps, nb.slug))
    expect(view.pages).toHaveLength(1)
    expect(view.pages[0].lines).toHaveLength(21)
    expect(view.totals).toEqual({ salesKobo: 0, expensesKobo: 12_450_000, lines: 21 })

    // Saving the same page again replaces, never doubles.
    await handleSavePageLines(
      withKey(nb.ownerKey, { method: 'PUT', body: JSON.stringify({ lines: lines.slice(0, 2) }) }),
      deps,
      nb.slug,
      reading.pageId,
    )
    const again = await body(await handleNotebook(withKey(nb.ownerKey), deps, nb.slug))
    expect(again.totals.lines).toBe(2)
  })

  it('stops at the daily AI cap', async () => {
    const nb = await newNotebook()
    deps.dailyCap = 1
    expect((await handleReadPage(withKey(nb.ownerKey, { method: 'POST', body: photo() }), deps, nb.slug)).status).toBe(200)
    const capped = await handleReadPage(withKey(nb.ownerKey, { method: 'POST', body: photo() }), deps, nb.slug)
    expect(capped.status).toBe(429)
    expect((await body(capped)).code).toBe('daily_cap')
  })

  it('reports a failed read in plain words and keeps it out of the notebook', async () => {
    const nb = await newNotebook()
    deps.read = brokenReader
    const res = await handleReadPage(withKey(nb.ownerKey, { method: 'POST', body: photo() }), deps, nb.slug)
    expect(res.status).toBe(502)
    expect((await body(res)).error).toMatch(/Retake it in better light/)
    const view = await body(await handleNotebook(withKey(nb.ownerKey), deps, nb.slug))
    expect(view.pages).toHaveLength(0)
  })

  it('checks uploads before spending any AI', async () => {
    const nb = await newNotebook()
    let calls = 0
    deps.read = async (input) => {
      calls++
      return goodReader(input)
    }
    expect((await handleReadPage(withKey(nb.ownerKey, { method: 'POST', body: photo('application/pdf') }), deps, nb.slug)).status).toBe(415)
    expect((await handleReadPage(withKey(nb.ownerKey, { method: 'POST', body: photo('image/jpeg', 0) }), deps, nb.slug)).status).toBe(400)
    expect((await handleReadPage(withKey(nb.ownerKey, { method: 'POST', body: new FormData() }), deps, nb.slug)).status).toBe(400)
    expect((await handleReadPage(withKey('wrong', { method: 'POST', body: photo() }), deps, nb.slug)).status).toBe(403)
    expect(calls).toBe(0)
  })

  it('refuses bad lines and pages from another notebook', async () => {
    const a = await newNotebook()
    const b = await newNotebook()
    const reading = await body(await handleReadPage(withKey(a.ownerKey, { method: 'POST', body: photo() }), deps, a.slug))
    const goodLine = { item: 'Rice', qty: 1, unit: null, unitPriceKobo: null, amountKobo: 100, kind: 'sale', entryDate: null }

    const wrongNotebook = await handleSavePageLines(
      withKey(b.ownerKey, { method: 'PUT', body: JSON.stringify({ lines: [goodLine] }) }),
      deps,
      b.slug,
      reading.pageId,
    )
    expect(wrongNotebook.status).toBe(404)

    const badLine = await handleSavePageLines(
      withKey(a.ownerKey, { method: 'PUT', body: JSON.stringify({ lines: [{ ...goodLine, amountKobo: -5 }] }) }),
      deps,
      a.slug,
      reading.pageId,
    )
    expect(badLine.status).toBe(400)
    expect((await handleSavePageLines(withKey(a.ownerKey, { method: 'PUT', body: '{}' }), deps, a.slug, 'not-a-uuid')).status).toBe(404)
  })
})

describe('delete', () => {
  it('removes the notebook for its owner only', async () => {
    const nb = await newNotebook()
    expect((await handleNotebook(withKey('wrong', { method: 'DELETE' }), deps, nb.slug)).status).toBe(403)
    expect((await handleNotebook(withKey(nb.ownerKey, { method: 'DELETE' }), deps, nb.slug)).status).toBe(200)
    expect((await handleNotebook(withKey(nb.ownerKey), deps, nb.slug)).status).toBe(404)
  })

  it('deletes one page and its lines, leaving the rest', async () => {
    const nb = await newNotebook()
    const read = async () => (await body(await handleReadPage(withKey(nb.ownerKey, { method: 'POST', body: photo() }), deps, nb.slug))).pageId as string
    const lines = JSON.stringify({ lines: [{ item: 'Rice', qty: 1, unit: null, unitPriceKobo: null, amountKobo: 100_000, kind: 'sale', entryDate: null }] })
    const save = (id: string) => handleSavePageLines(withKey(nb.ownerKey, { method: 'PUT', body: lines }), deps, nb.slug, id)
    const first = await read()
    const second = await read()
    await save(first)
    await save(second)
    expect((await handleDeletePage(withKey('wrong', { method: 'DELETE' }), deps, nb.slug, first)).status).toBe(403)
    expect((await handleDeletePage(withKey(nb.ownerKey, { method: 'GET' }), deps, nb.slug, first)).status).toBe(405)
    expect((await handleDeletePage(withKey(nb.ownerKey, { method: 'DELETE' }), deps, nb.slug, first)).status).toBe(200)
    expect((await handleDeletePage(withKey(nb.ownerKey, { method: 'DELETE' }), deps, nb.slug, first)).status).toBe(404)
    const view = await body(await handleNotebook(withKey(nb.ownerKey), deps, nb.slug))
    expect(view.pages.map((p: { id: string }) => p.id)).toEqual([second])
    expect(view.totals.salesKobo).toBe(100_000)
  })
})

describe('parseModelText', () => {
  it('reports bad JSON and schema mismatches clearly', () => {
    expect(parseModelText('nope', meta)).toMatchObject({ ok: false, error: 'The model did not return JSON.' })
    const missingMoney = JSON.stringify({ type: 'sales', currency: 'NGN', summary: 'x', lines: [{ item: 'Rice', kind: 'sale' }] })
    expect(parseModelText(missingMoney, meta)).toMatchObject({ ok: false, error: 'The model reply did not match the schema.' })
  })
})
