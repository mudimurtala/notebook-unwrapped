import { describe, expect, it } from 'vitest'
import {
  ConfirmLinesInput,
  CreateNotebookInput,
  hashOwnerKey,
  lagosDay,
  looksLikeThousands,
  timesThousand,
  makeSlug,
  newOwnerKey,
  sameHash,
  toDraftLines,
  totalsOf,
} from './notebook'

const checked = (over: Record<string, unknown>) => ({
  item: 'Item',
  qty: null,
  unit: null,
  unitPriceKobo: null,
  amountKobo: 100_00,
  kind: 'sale' as const,
  date: null,
  crossedOut: false,
  confidence: 'sure' as const,
  note: null,
  flags: [] as string[],
  ...over,
})

describe('owner keys', () => {
  it('makes long random keys and stable hashes', async () => {
    const a = newOwnerKey()
    const b = newOwnerKey()
    expect(a).not.toBe(b)
    expect(a).toMatch(/^[A-Za-z0-9_-]{32}$/)
    const h = await hashOwnerKey(a)
    expect(h).toMatch(/^[0-9a-f]{64}$/)
    expect(sameHash(h, await hashOwnerKey(a))).toBe(true)
    expect(sameHash(h, await hashOwnerKey(b))).toBe(false)
    expect(sameHash(h, 'short')).toBe(false)
  })
})

describe('makeSlug', () => {
  it('turns a shop name into a readable, unguessable slug', () => {
    expect(makeSlug('Baba Tunde Spare Parts!', 'x7k2qd')).toBe('baba-tunde-spare-parts-x7k2qd')
    expect(makeSlug('Ọ̀ṣun Provisions', 'aaaaaa')).toBe('osun-provisions-aaaaaa')
    expect(makeSlug('!!!', 'aaaaaa')).toBe('notebook-aaaaaa')
    expect(makeSlug('A'.repeat(80), 'aaaaaa').length).toBeLessThanOrEqual(47)
    expect(makeSlug('Mama Tope')).toMatch(/^mama-tope-[a-z2-9]{6}$/)
  })
})

describe('inputs', () => {
  it('validates a new notebook', () => {
    expect(CreateNotebookInput.parse({ shopName: '  Mama Tope  ' })).toEqual({ shopName: 'Mama Tope', language: 'pidgin' })
    expect(CreateNotebookInput.safeParse({ shopName: 'A' }).success).toBe(false)
    expect(CreateNotebookInput.safeParse({ shopName: 'Mama Tope', language: 'french' }).success).toBe(false)
  })

  it('validates confirmed lines and refuses bad money', () => {
    const good = { item: 'Rice', qty: 0.5, unit: 'bag', unitPriceKobo: null, amountKobo: 25_000, kind: 'sale', entryDate: '2024-08-15' }
    expect(ConfirmLinesInput.safeParse({ lines: [good] }).success).toBe(true)
    expect(ConfirmLinesInput.safeParse({ lines: [{ ...good, amountKobo: 1.5 }] }).success).toBe(false)
    expect(ConfirmLinesInput.safeParse({ lines: [{ ...good, amountKobo: -1 }] }).success).toBe(false)
    expect(ConfirmLinesInput.safeParse({ lines: [{ ...good, kind: 'total' }] }).success).toBe(false)
    expect(ConfirmLinesInput.safeParse({ lines: [{ ...good, item: '   ' }] }).success).toBe(false)
    expect(ConfirmLinesInput.safeParse({ lines: [{ ...good, entryDate: '15/08' }] }).success).toBe(false)
  })
})

describe('toDraftLines', () => {
  it('keeps sales and expenses, drops totals, notes and struck lines', () => {
    const drafts = toDraftLines(
      [
        checked({ item: 'Rice' }),
        checked({ item: 'Total', kind: 'total' }),
        checked({ item: 'Bank balance', kind: 'other' }),
        checked({ item: 'Old', crossedOut: true }),
        checked({ item: 'Transport', kind: 'expense' }),
      ],
      '2024-08-15',
    )
    expect(drafts.map((d) => d.item)).toEqual(['Rice', 'Transport'])
    expect(drafts[0].entryDate).toBe('2024-08-15')
  })

  it('marks a line with no amount as unsure with a clear note', () => {
    const [d] = toDraftLines([checked({ amountKobo: null })], null)
    expect(d.amountKobo).toBe(0)
    expect(d.confidence).toBe('unsure')
    expect(d.note).toMatch(/No amount/)
  })

  it('carries the checker flags into the note', () => {
    const [d] = toDraftLines([checked({ confidence: 'unsure', flags: ['qty times unit price does not match the amount'] })], null)
    expect(d.note).toMatch(/does not match/)
  })
})

describe('totalsOf and lagosDay', () => {
  it('adds sales and expenses separately', () => {
    expect(totalsOf([{ kind: 'sale', amountKobo: 100 }, { kind: 'expense', amountKobo: 40 }, { kind: 'sale', amountKobo: 1 }])).toEqual({
      salesKobo: 101,
      expensesKobo: 40,
      lines: 3,
    })
  })

  it('uses Lagos time for the day boundary', () => {
    expect(lagosDay(new Date('2026-12-13T23:30:00Z'))).toBe('2026-12-14')
    expect(lagosDay(new Date('2026-12-13T22:30:00Z'))).toBe('2026-12-13')
  })
})

describe('pages written in thousands', () => {
  const k = (naira: number) => ({ amountKobo: naira * 100, unitPriceKobo: null })
  it('spots a page read as tiny naira amounts (real page: Rentage 300, Rice 350, Egusi 107.50)', () => {
    expect(looksLikeThousands([k(300), k(307), k(340), k(350), k(125), k(50), k(107.5), k(9)])).toBe(true)
  })
  it('leaves normal pages alone', () => {
    expect(looksLikeThousands([k(7000), k(130000), k(7500), k(2500), k(22000)])).toBe(false)
    expect(looksLikeThousands([k(200), k(500)])).toBe(false)
    expect(looksLikeThousands([k(300), k(400), k(600), k(25000)])).toBe(false)
  })
  it('multiplies amounts and prices by 1,000', () => {
    expect(timesThousand([{ amountKobo: 10_750, unitPriceKobo: null }, { amountKobo: 5_000, unitPriceKobo: 2_500 }])).toEqual([
      { amountKobo: 10_750_000, unitPriceKobo: null },
      { amountKobo: 5_000_000, unitPriceKobo: 2_500_000 },
    ])
  })
})
