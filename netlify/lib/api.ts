import { AI_MODELS } from '../../src/core/ai-models'
import {
  ConfirmLinesInput,
  CreateNotebookInput,
  hashOwnerKey,
  lagosDay,
  makeSlug,
  newOwnerKey,
  sameHash,
  toDraftLines,
  totalsOf,
} from '../../src/core/notebook'
import * as repo from '../../db/repo'
import { fail, json, readJson, readUpload } from './http'
import type { PageReader } from './read-page'
import type { StoryWriter } from './write-story'
import type { AskRouter } from './ask-router'
import { phrase, type Answer } from '../../src/core/ask/answer'
import type { AskCall } from '../../src/core/ask/calls'
import { routeQuestion } from '../../src/core/ask/route'
import { SAMPLE } from '../../src/core/unwrap/sample'
import { factsKey, type Facts } from '../../src/core/unwrap/facts'
import { buildStory, type Story } from '../../src/core/unwrap/story'

// Request handlers for the notebook API. Functions in netlify/functions are one-line wrappers around these,
// so tests can call them with a test database and a fake reader.

export type Deps = { db: repo.Db; read: PageReader; write: StoryWriter; route: AskRouter; now: () => Date; dailyCap: number }

export const OWNER_HEADER = 'x-owner-key'

type Notebook = NonNullable<Awaited<ReturnType<typeof repo.findNotebook>>>

/** Finds the notebook and checks the owner key. Returns the notebook or a ready error response. */
async function ownedNotebook(req: Request, deps: Deps, slug: string | undefined): Promise<{ notebook: Notebook } | { error: Response }> {
  if (!slug) return { error: fail(404, 'Notebook not found.') }
  const notebook = await repo.findNotebook(deps.db, slug)
  if (!notebook) return { error: fail(404, 'Notebook not found.') }
  const key = req.headers.get(OWNER_HEADER)
  if (!key || !sameHash(await hashOwnerKey(key), notebook.ownerKeyHash)) {
    return { error: fail(403, 'This notebook belongs to another phone.') }
  }
  return { notebook }
}

const entryView = (e: Awaited<ReturnType<typeof repo.listEntries>>[number]) => ({
  id: e.id,
  pageId: e.pageId,
  item: e.item,
  qty: e.qty,
  unit: e.unit,
  unitPriceKobo: e.unitPriceKobo,
  amountKobo: e.amountKobo,
  kind: e.kind,
  entryDate: e.entryDate,
})

export async function handleCreateNotebook(req: Request, deps: Deps) {
  if (req.method !== 'POST') return fail(405, 'Use POST.')
  const parsed = CreateNotebookInput.safeParse(await readJson(req))
  if (!parsed.success) return fail(400, parsed.error.issues[0]?.message ?? 'Check the shop name.')
  const ownerKey = newOwnerKey()
  const notebook = await repo.createNotebook(deps.db, {
    slug: makeSlug(parsed.data.shopName),
    shopName: parsed.data.shopName,
    language: parsed.data.language,
    ownerKeyHash: await hashOwnerKey(ownerKey),
  })
  return json({ slug: notebook.slug, shopName: notebook.shopName, language: notebook.language, ownerKey }, 201)
}

export async function handleNotebook(req: Request, deps: Deps, slug: string | undefined) {
  const owned = await ownedNotebook(req, deps, slug)
  if ('error' in owned) return owned.error
  const { notebook } = owned

  if (req.method === 'DELETE') {
    await repo.deleteNotebook(deps.db, notebook.id)
    return json({ deleted: true })
  }
  if (req.method !== 'GET') return fail(405, 'Use GET or DELETE.')

  const [pages, entries, usage] = await Promise.all([
    repo.listPages(deps.db, notebook.id),
    repo.listEntries(deps.db, notebook.id),
    repo.getAiUsage(deps.db, lagosDay(deps.now())),
  ])
  const views = entries.map(entryView)
  return json({
    notebook: { slug: notebook.slug, shopName: notebook.shopName, language: notebook.language, isPublic: notebook.isPublic },
    pages: pages
      .filter((p) => p.status === 'read')
      .map((p) => ({ id: p.id, source: p.source, createdAt: p.createdAt, lines: views.filter((e) => e.pageId === p.id) }))
      .filter((p) => p.lines.length > 0),
    totals: totalsOf(views),
    readsLeftToday: Math.max(0, deps.dailyCap - usage.calls),
  })
}

export async function handleReadPage(req: Request, deps: Deps, slug: string | undefined) {
  if (req.method !== 'POST') return fail(405, 'Use POST.')
  const owned = await ownedNotebook(req, deps, slug)
  if ('error' in owned) return owned.error
  const upload = await readUpload(req)
  if ('error' in upload) return upload.error

  const day = lagosDay(deps.now())
  const slot = await repo.reserveAiCall(deps.db, day, deps.dailyCap)
  if (!slot.allowed) {
    return fail(429, "Today's free reading limit is reached. Try again tomorrow, or open the sample notebook.", { code: 'daily_cap' })
  }

  const source = upload.file.type.startsWith('audio/') ? 'voice' : 'photo'
  const result = await deps.read({
    data: new Uint8Array(await upload.file.arrayBuffer()),
    mimeType: upload.file.type,
    model: AI_MODELS.main,
  })
  if (result.estCredits) await repo.addAiCredits(deps.db, day, result.estCredits)

  if (!result.ok) {
    await repo.createPage(deps.db, { notebookId: owned.notebook.id, source, status: 'failed', model: result.model, error: result.error })
    return fail(502, source === 'voice' ? "We couldn't understand this voice note. Try again in a quiet place." : "We couldn't read this page. Retake it in better light.")
  }

  const { checked } = result
  const page = await repo.createPage(deps.db, { notebookId: owned.notebook.id, source, status: 'read', model: result.model })
  return json({
    pageId: page.id,
    source,
    pageType: checked.reading.pageType,
    currency: checked.reading.currency,
    pageDate: checked.reading.pageDate,
    transcript: checked.reading.transcript,
    summary: checked.reading.summary,
    writtenTotalsKobo: checked.writtenTotalsKobo,
    totalMatches: checked.totalMatches,
    drafts: toDraftLines(checked.lines, checked.reading.pageDate),
    readsLeftToday: Math.max(0, deps.dailyCap - slot.calls),
  })
}

export async function handleSavePageLines(req: Request, deps: Deps, slug: string | undefined, pageId: string | undefined) {
  if (req.method !== 'PUT') return fail(405, 'Use PUT.')
  const owned = await ownedNotebook(req, deps, slug)
  if ('error' in owned) return owned.error
  if (!pageId || !/^[0-9a-f-]{36}$/i.test(pageId)) return fail(404, 'Page not found.')
  const page = await repo.findPage(deps.db, owned.notebook.id, pageId)
  if (!page || page.status !== 'read') return fail(404, 'Page not found.')

  const parsed = ConfirmLinesInput.safeParse(await readJson(req))
  if (!parsed.success) return fail(400, parsed.error.issues[0]?.message ?? 'Check the lines and try again.')

  const saved = await repo.replacePageEntries(deps.db, owned.notebook.id, page.id, parsed.data.lines)
  return json({ pageId: page.id, saved: saved.length, totals: totalsOf(parsed.data.lines) })
}

export async function handleDeletePage(req: Request, deps: Deps, slug: string | undefined, pageId: string | undefined) {
  if (req.method !== 'DELETE') return fail(405, 'Use DELETE.')
  const owned = await ownedNotebook(req, deps, slug)
  if ('error' in owned) return owned.error
  if (!pageId || !/^[0-9a-f-]{36}$/i.test(pageId)) return fail(404, 'Page not found.')
  const page = await repo.findPage(deps.db, owned.notebook.id, pageId)
  if (!page) return fail(404, 'Page not found.')
  await repo.deletePage(deps.db, owned.notebook.id, page.id)
  return json({ deleted: true })
}

/**
 * POST /api/notebooks/:slug/unwrap {language}. Numbers from SQL, words from the model (ADR 0003).
 * The same facts in the same language return the saved story: no second AI call (ADR 0007).
 * Over the daily cap, or if the model fails, the story uses our own words instead of failing.
 */
export async function handleUnwrap(req: Request, deps: Deps, slug: string | undefined) {
  if (req.method !== 'POST') return fail(405, 'Use POST.')
  const owned = await ownedNotebook(req, deps, slug)
  if ('error' in owned) return owned.error
  const body = (await readJson(req)) as { language?: unknown } | null
  const language = body?.language === 'english' ? 'english' : body?.language === 'pidgin' ? 'pidgin' : owned.notebook.language

  const facts = await repo.unwrapFacts(deps.db, owned.notebook)
  if (facts.lines === 0) return fail(400, 'Save at least one page before you unwrap.', { code: 'empty' })

  const saved = await repo.latestReview(deps.db, owned.notebook.id, language)
  if (saved && factsKey(saved.factsJson as Facts) === factsKey(facts)) {
    return json({ facts, story: saved.storyJson as Story, cached: true })
  }

  let story: Story
  let model: string | null = null
  const slot = await repo.reserveAiCall(deps.db, lagosDay(deps.now()), deps.dailyCap)
  if (!slot.allowed) {
    story = buildStory(facts, language, null)
  } else {
    const result = await deps.write({ facts, language, model: AI_MODELS.main })
    if (result.estCredits) await repo.addAiCredits(deps.db, lagosDay(deps.now()), result.estCredits)
    story = buildStory(facts, language, result.ok ? result.written : null)
    model = result.ok ? result.model : null
  }
  await repo.saveReview(deps.db, { notebookId: owned.notebook.id, language, factsJson: facts, storyJson: story, model })
  return json({ facts, story, cached: false })
}

/**
 * POST /api/notebooks/:slug/ask {question, language}. Our rules first (free, instant); only if they are unsure,
 * the model picks one call from a fixed menu (within the daily cap). The answer's numbers always come from SQL.
 * The sample notebook is open to anyone, so judges can ask it without making a notebook.
 */
export async function handleAsk(req: Request, deps: Deps, slug: string | undefined) {
  if (req.method !== 'POST') return fail(405, 'Use POST.')
  let notebook
  if (slug === SAMPLE.slug) {
    notebook = await repo.ensureSample(deps.db)
  } else {
    const owned = await ownedNotebook(req, deps, slug)
    if ('error' in owned) return owned.error
    notebook = owned.notebook
  }
  const body = (await readJson(req)) as { question?: unknown; language?: unknown } | null
  const question = typeof body?.question === 'string' ? body.question.trim() : ''
  if (!question) return fail(400, 'Type a question first.')
  if (question.length > 200) return fail(400, 'Keep the question short, under 200 letters.')
  const language: 'pidgin' | 'english' = body?.language === 'english' ? 'english' : body?.language === 'pidgin' ? 'pidgin' : notebook.language

  const today = lagosDay(deps.now())
  const items = await repo.itemNames(deps.db, notebook.id)
  let call: AskCall | null = routeQuestion(question, items, today)
  let source: 'rules' | 'ai' | 'none' = call ? 'rules' : 'none'
  if (!call) {
    const slot = await repo.reserveAiCall(deps.db, today, deps.dailyCap)
    if (slot.allowed) {
      const routed = await deps.route({ question, items, today, model: AI_MODELS.main })
      if (routed.estCredits) await repo.addAiCredits(deps.db, today, routed.estCredits)
      if (routed.ok) {
        call = routed.call
        source = 'ai'
      }
    }
  }
  const finalCall: AskCall = call ?? { tool: 'unknown' }
  const result = await repo.runAsk(deps.db, notebook.id, finalCall)
  const answer: Answer = phrase(finalCall, result, language)
  return json({ question, call: finalCall, answer, source })
}
