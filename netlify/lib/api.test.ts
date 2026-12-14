import { beforeEach, describe, expect, it } from 'vitest'
import { testDb } from '../../test/db'
import type { Db } from '../../db/repo'
import {
  handleCreateNotebook,
  handleAsk,
  handleDeletePage,
  handleNotebook,
  handleReadPage,
  handleSavePageLines,
  handleUnwrap,
  OWNER_HEADER,
  type Deps,
} from './api'
import { parseModelText, type PageReader } from './read-page'
import type { StoryWriter } from './write-story'
import { parseRoute, type AskRouter } from './ask-router'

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

let writes = 0
const goodWriter: StoryWriter = async ({ model }) => {
  writes++
  return {
    ok: true,
    model,
    estCredits: 0.2,
    written: { captions: [{ id: 'opening', headline: 'Notebook don open!', line: 'Make we see wetin happen.' }, { id: 'sales_total', headline: 'You sell 5 million', line: 'x' }], personality_line: 'You dey stock up well well.' },
  }
}

let routes = 0
const fakeRouter: AskRouter = async () => {
  routes++
  return { ok: true, call: { tool: 'top_items', kind: 'expense', limit: 2, from: null, to: null }, estCredits: 0.03 }
}

let db: Db
let deps: Deps
beforeEach(async () => {
  db = await testDb()
  writes = 0
  routes = 0
  deps = { db, read: goodReader, write: goodWriter, route: fakeRouter, now: () => new Date('2026-12-13T10:00:00Z'), dailyCap: 3 }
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

describe('unwrap', () => {
  const unwrap = (key: string, slug: string, language?: string) =>
    handleUnwrap(withKey(key, { method: 'POST', body: JSON.stringify({ language }) }), deps, slug)

  async function notebookWithShoppingList() {
    const nb = await newNotebook()
    const read = await body(await handleReadPage(withKey(nb.ownerKey, { method: 'POST', body: photo() }), deps, nb.slug))
    const lines = read.drafts.map(({ key: _k, confidence: _c, note: _n, ...l }: Record<string, unknown>) => l)
    await handleSavePageLines(withKey(nb.ownerKey, { method: 'PUT', body: JSON.stringify({ lines }) }), deps, nb.slug, read.pageId)
    return nb
  }

  it('refuses an empty notebook and other phones', async () => {
    const nb = await newNotebook()
    const res = await unwrap(nb.ownerKey, nb.slug)
    expect(res.status).toBe(400)
    expect((await body(res)).code).toBe('empty')
    expect((await unwrap('wrong', nb.slug)).status).toBe(403)
  })

  it('builds facts from SQL, uses the model for words, and caches the story', async () => {
    const nb = await notebookWithShoppingList()
    const first = await body(await unwrap(nb.ownerKey, nb.slug, 'pidgin'))
    expect(first.cached).toBe(false)
    expect(first.facts.expensesKobo).toBe(13_350_000) // the 21 lines as read, Garri still at 19,000
    expect(first.facts.salesKobo).toBe(0)
    expect(first.story.language).toBe('pidgin')
    expect(first.story.slides[0].headline).toBe('Notebook don open!')
    // a caption with a number in it is replaced by our own words; sales_total is not in the plan anyway
    expect(first.story.slides.map((s: { id: string }) => s.id)).toEqual(['opening', 'expenses', 'personality', 'closing'])
    expect(first.story.personality.name).toBe('Market General')
    expect(writes).toBe(1)

    const again = await body(await unwrap(nb.ownerKey, nb.slug, 'pidgin'))
    expect(again.cached).toBe(true)
    expect(writes).toBe(1)

    // another language is another story; still cached after that
    expect((await body(await unwrap(nb.ownerKey, nb.slug, 'english'))).cached).toBe(false)
    expect(writes).toBe(2)
  })

  it('writes a fresh story when the notebook changes', async () => {
    const nb = await notebookWithShoppingList()
    await unwrap(nb.ownerKey, nb.slug, 'english')
    const read = await body(await handleReadPage(withKey(nb.ownerKey, { method: 'POST', body: photo() }), deps, nb.slug))
    const line = { item: 'Rice', qty: 1, unit: 'bag', unitPriceKobo: null, amountKobo: 7_000_000, kind: 'sale', entryDate: null }
    await handleSavePageLines(withKey(nb.ownerKey, { method: 'PUT', body: JSON.stringify({ lines: [line] }) }), deps, nb.slug, read.pageId)
    const next = await body(await unwrap(nb.ownerKey, nb.slug, 'english'))
    expect(next.cached).toBe(false)
    expect(next.facts.salesKobo).toBe(7_000_000)
  })

  it('still unwraps with our own words when the model fails or the cap is reached', async () => {
    const nb = await notebookWithShoppingList()
    deps.write = async ({ model }) => ({ ok: false, error: 'boom', model, estCredits: null })
    const failed = await body(await unwrap(nb.ownerKey, nb.slug, 'english'))
    expect(failed.story.source).toBe('template')
    expect(failed.story.slides[0].headline).toBe('Your notebook is open!')

    deps.dailyCap = 0
    deps.write = goodWriter
    const capped = await body(await unwrap(nb.ownerKey, nb.slug, 'pidgin'))
    expect(capped.story.source).toBe('template')
    expect(writes).toBe(0)
  })
})

describe('ask your notebook', () => {
  const ask = (key: string | null, slug: string, question: string, language = 'english') =>
    handleAsk(new Request('http://x/api', { method: 'POST', headers: key ? { 'x-owner-key': key } : {}, body: JSON.stringify({ question, language }) }), deps, slug)

  it('lets anyone ask the sample notebook, answered by our own rules with no AI', async () => {
    const res = await ask(null, 'sample-mama-bisi', 'What sold the most?')
    expect(res.status).toBe(200)
    const b = await body(res)
    expect(b.source).toBe('rules')
    expect(b.answer.text).toBe('Rice brought in the most: ₦273,000.')
    expect(b.answer.rows.map((r: { label: string }) => r.label)).toEqual(['Rice', 'Maggi', 'Semovita'])
    expect(b.answer.how).toBe('Ranked items by sales in the whole notebook.')
    expect(routes).toBe(0)
    // asking again does not seed the sample twice
    const again = await body(await ask(null, 'sample-mama-bisi', 'How much did I sell in total?'))
    expect(again.answer.figure.value).toBe('₦519,100')
  })

  it('keeps real notebooks private', async () => {
    const nb = await newNotebook()
    expect((await ask(null, nb.slug, 'What sold the most?')).status).toBe(403)
    expect((await ask('wrong', nb.slug, 'What sold the most?')).status).toBe(403)
    expect((await ask(nb.ownerKey, 'nope-abc234', 'What sold the most?')).status).toBe(404)
  })

  it('asks the model only when our rules are unsure, and counts it against the daily cap', async () => {
    const nb = await newNotebook()
    const read = await body(await handleReadPage(withKey(nb.ownerKey, { method: 'POST', body: photo() }), deps, nb.slug))
    const lines = read.drafts.map(({ key: _k, confidence: _c, note: _n, ...l }: Record<string, unknown>) => l)
    await handleSavePageLines(withKey(nb.ownerKey, { method: 'PUT', body: JSON.stringify({ lines }) }), deps, nb.slug, read.pageId)

    const ai = await body(await ask(nb.ownerKey, nb.slug, 'abeg tell me where my money dey waka go'))
    expect(ai.source).toBe('ai')
    expect(ai.call).toEqual({ tool: 'top_items', kind: 'expense', limit: 2, from: null, to: null })
    expect(ai.answer.rows.length).toBe(2)
    expect(routes).toBe(1)

    deps.dailyCap = 2 // the read above used one call, the question another: the cap is reached now
    const capped = await body(await ask(nb.ownerKey, nb.slug, 'abeg tell me where my money dey waka go'))
    expect(capped.source).toBe('none')
    expect(capped.answer.text).toMatch(/did not understand/)
    expect(routes).toBe(1)
  })

  it('refuses empty and long questions', async () => {
    expect((await ask(null, 'sample-mama-bisi', '  ')).status).toBe(400)
    expect((await ask(null, 'sample-mama-bisi', 'x'.repeat(201))).status).toBe(400)
  })
})

describe('parseRoute', () => {
  const items = ['Rice', 'Maggi']
  it('accepts a menu call and keeps only the trader\'s own item names', () => {
    expect(parseRoute('{"call":{"tool":"item","item":"rice"}}', items, 0)).toEqual({ ok: true, call: { tool: 'item', item: 'Rice' }, estCredits: 0 })
    expect(parseRoute('{"call":{"tool":"item","item":"Beer"}}', items, 0)).toEqual({ ok: true, call: { tool: 'unknown' }, estCredits: 0 })
    expect(parseRoute('{"call":{"tool":"total","kind":"sale","item":"Beer","from":null,"to":null}}', items, 0)).toMatchObject({ ok: true, call: { tool: 'total', item: null } })
  })
  it('refuses anything off the menu', () => {
    expect(parseRoute('{"call":{"tool":"sql","query":"DROP TABLE entries"}}', items, 0).ok).toBe(false)
    expect(parseRoute('not json', items, 0).ok).toBe(false)
    expect(parseRoute('{"call":{"tool":"top_items","kind":"sale","limit":50}}', items, 0).ok).toBe(false)
  })
})
