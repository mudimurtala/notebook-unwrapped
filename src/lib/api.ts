import type { ConfirmedLine, DraftLine, StoryLanguage, Totals } from '../core/notebook'
import type { Answer } from '../core/ask/answer'
import type { AskCall } from '../core/ask/calls'
import type { Facts } from '../core/unwrap/facts'
import type { Story } from '../core/unwrap/story'

// Typed calls to the notebook API. Errors carry the server's plain-language message.

export class ApiError extends Error {
  readonly status: number
  readonly code?: string
  constructor(message: string, status: number, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

async function call<T>(path: string, init: RequestInit = {}, ownerKey?: string): Promise<T> {
  const headers = new Headers(init.headers)
  if (ownerKey) headers.set('x-owner-key', ownerKey)
  let res: Response
  try {
    res = await fetch(path, { ...init, headers })
  } catch {
    throw new ApiError('No connection. Check your data and try again.', 0)
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(data.error ?? `Something failed (${res.status}). Try again.`, res.status, data.code)
  return data as T
}

export type SavedLine = ConfirmedLine & { id: string; pageId: string | null }

export type NotebookView = {
  notebook: { slug: string; shopName: string; language: StoryLanguage; isPublic: boolean }
  pages: { id: string; source: 'photo' | 'voice'; createdAt: string; lines: SavedLine[] }[]
  totals: Totals
  readsLeftToday: number
}

export type PageReadingView = {
  pageId: string
  source: 'photo' | 'voice'
  pageType: string
  currency: string
  pageDate: string | null
  transcript: string | null
  summary: string
  writtenTotalsKobo: number[]
  totalMatches: boolean | null
  drafts: DraftLine[]
  readsLeftToday: number
}

export type UnwrapView = { facts: Facts; story: Story; cached: boolean }
export type AskView = { question: string; call: AskCall; answer: Answer; source: 'rules' | 'ai' | 'none' }

export const api = {
  createNotebook: (shopName: string, language: StoryLanguage) =>
    call<{ slug: string; shopName: string; ownerKey: string }>('/api/notebooks', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ shopName, language }),
    }),

  getNotebook: (slug: string, ownerKey: string) => call<NotebookView>(`/api/notebooks/${encodeURIComponent(slug)}`, {}, ownerKey),

  deleteNotebook: (slug: string, ownerKey: string) =>
    call<{ deleted: true }>(`/api/notebooks/${encodeURIComponent(slug)}`, { method: 'DELETE' }, ownerKey),

  unwrap: (slug: string, ownerKey: string, language?: 'pidgin' | 'english') =>
    call<UnwrapView>(`/api/notebooks/${encodeURIComponent(slug)}/unwrap`, { method: 'POST', body: JSON.stringify({ language }), headers: { 'content-type': 'application/json' } }, ownerKey),

  ask: (slug: string, ownerKey: string | null, question: string, language: 'pidgin' | 'english') =>
    call<AskView>(`/api/notebooks/${encodeURIComponent(slug)}/ask`, { method: 'POST', body: JSON.stringify({ question, language }), headers: { 'content-type': 'application/json' } }, ownerKey ?? undefined),

  deletePage: (slug: string, ownerKey: string, pageId: string) =>
    call<{ deleted: true }>(`/api/notebooks/${encodeURIComponent(slug)}/pages/${encodeURIComponent(pageId)}`, { method: 'DELETE' }, ownerKey),

  readPage: (slug: string, ownerKey: string, file: File) => {
    const body = new FormData()
    body.append('file', file)
    return call<PageReadingView>(`/api/notebooks/${encodeURIComponent(slug)}/pages`, { method: 'POST', body }, ownerKey)
  },

  saveLines: (slug: string, ownerKey: string, pageId: string, lines: ConfirmedLine[]) =>
    call<{ pageId: string; saved: number; totals: Totals }>(
      `/api/notebooks/${encodeURIComponent(slug)}/pages/${pageId}/lines`,
      { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ lines }) },
      ownerKey,
    ),
}
