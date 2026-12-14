import { z } from 'zod'
import { LINE_KINDS } from './extract/schema'

// Notebook rules shared by the browser and the functions (ADR 0006: no accounts, owner key).

export const LANGUAGES = ['pidgin', 'english'] as const
export type StoryLanguage = (typeof LANGUAGES)[number]

/** Random owner key the browser keeps; the server stores only its SHA-256 hash. */
export function newOwnerKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24))
  return toBase64Url(bytes)
}

export async function hashOwnerKey(key: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Compares two hex hashes without leaking where they differ. */
export function sameHash(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

/** "Baba Tunde Spare Parts" -> "baba-tunde-spare-parts-x7k2qd". The suffix keeps links unguessable. */
export function makeSlug(shopName: string, suffix = randomSuffix()): string {
  const base = shopName
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '')
  return `${base || 'notebook'}-${suffix}`
}

function randomSuffix(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(6))
  return [...bytes].map((b) => alphabet[b % alphabet.length]).join('')
}

function toBase64Url(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

// ---------- API inputs (validated on the server, typed on the client) ----------

export const CreateNotebookInput = z.object({
  shopName: z.string().trim().min(2, 'Shop name is too short.').max(60, 'Shop name is too long.'),
  language: z.enum(LANGUAGES).default('pidgin'),
})
export type CreateNotebookInput = z.infer<typeof CreateNotebookInput>

const MAX_KOBO = 100_000_000_000 // ₦1 billion per line is far beyond any real shop line.

export const ConfirmedLine = z.object({
  item: z.string().trim().min(1, 'Every line needs an item.').max(120),
  qty: z.number().positive().max(1_000_000).nullable(),
  unit: z.string().trim().max(20).nullable(),
  unitPriceKobo: z.number().int().min(0).max(MAX_KOBO).nullable(),
  amountKobo: z.number().int().min(0).max(MAX_KOBO),
  kind: z.enum(['sale', 'expense']),
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
})
export type ConfirmedLine = z.infer<typeof ConfirmedLine>

export const ConfirmLinesInput = z.object({
  lines: z.array(ConfirmedLine).max(200, 'A page can hold at most 200 lines.'),
})

// ---------- Turning a reading into editable draft lines ----------

export type DraftLine = ConfirmedLine & { confidence: 'sure' | 'unsure'; note: string | null; key: string }

type CheckedLineLike = {
  item: string
  qty: number | null
  unit: string | null
  unitPriceKobo: number | null
  amountKobo: number | null
  kind: (typeof LINE_KINDS)[number]
  date: string | null
  crossedOut: boolean
  confidence: 'sure' | 'unsure'
  note: string | null
  flags: string[]
}

/** Keeps only lines that can count (sales and expenses, not struck out); totals and notes are dropped. */
export function toDraftLines(lines: CheckedLineLike[], pageDate: string | null): DraftLine[] {
  return lines
    .filter((l) => !l.crossedOut && (l.kind === 'sale' || l.kind === 'expense'))
    .map((l, i) => ({
      key: `l${i}`,
      item: l.item.trim().slice(0, 120) || 'Item',
      qty: l.qty !== null && l.qty > 0 ? l.qty : null,
      unit: l.unit ? l.unit.slice(0, 20) : null,
      unitPriceKobo: l.unitPriceKobo,
      amountKobo: l.amountKobo ?? 0,
      kind: l.kind as 'sale' | 'expense',
      entryDate: l.date ?? pageDate,
      confidence: l.amountKobo === null ? 'unsure' : l.confidence,
      note: l.amountKobo === null ? 'No amount found. Add it.' : ([l.note, ...l.flags].filter(Boolean).join('; ') || null),
    }))
}

// ---------- Totals ----------

export type Totals = { salesKobo: number; expensesKobo: number; lines: number }

export function totalsOf(lines: { kind: 'sale' | 'expense'; amountKobo: number }[]): Totals {
  return lines.reduce<Totals>(
    (t, l) => ({
      salesKobo: t.salesKobo + (l.kind === 'sale' ? l.amountKobo : 0),
      expensesKobo: t.expensesKobo + (l.kind === 'expense' ? l.amountKobo : 0),
      lines: t.lines + 1,
    }),
    { salesKobo: 0, expensesKobo: 0, lines: 0 },
  )
}

/** Today's date in Lagos as YYYY-MM-DD (the daily AI cap resets at Lagos midnight). */
export function lagosDay(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(now)
}

/**
 * True when a page's amounts look like they were written in thousands and read as naira
 * ("350.000" read as ₦350). Most real lines in 2026 cost well over ₦1,000.
 */
export function looksLikeThousands(lines: { amountKobo: number }[]): boolean {
  const amounts = lines.map((l) => l.amountKobo).filter((a) => a > 0).sort((a, b) => a - b)
  if (amounts.length < 3) return false
  const median = amounts[Math.floor(amounts.length / 2)]
  return median < 1_000_00 && amounts[amounts.length - 1] < 10_000_00
}

/** Multiplies every amount and price by 1,000 (the trader's fix for a page written in thousands). */
export function timesThousand<T extends { amountKobo: number; unitPriceKobo: number | null }>(lines: T[]): T[] {
  return lines.map((l) => ({
    ...l,
    amountKobo: Math.round(l.amountKobo * 1000),
    unitPriceKobo: l.unitPriceKobo === null ? null : Math.round(l.unitPriceKobo * 1000),
  }))
}
