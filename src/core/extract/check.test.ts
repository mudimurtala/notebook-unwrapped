import { describe, expect, it } from 'vitest'
import { checkReading } from './check'
import { PageReadingSchema, type PageReading, type ReadLine } from './schema'

const line = (over: Partial<ReadLine>): ReadLine => ({
  item: 'Item',
  qty: null,
  unit: null,
  unitPriceNaira: null,
  amountNaira: null,
  date: null,
  kind: 'sale',
  crossedOut: false,
  confidence: 'sure',
  note: null,
  ...over,
})

const page = (lines: ReadLine[], writtenTotalsNaira: number[] = []): PageReading => ({
  pageType: 'sales',
  currency: 'NGN',
  pageDate: '2024-08-15',
  transcript: null,
  lines,
  writtenTotalsNaira,
  summary: 'test page',
})

describe('checkReading', () => {
  it('sums sales and matches the written total', () => {
    const r = checkReading(
      page(
        [
          line({ item: 'Rice 5kg', qty: 2, unitPriceNaira: 6250, amountNaira: 12500 }),
          line({ item: 'Palm oil 1L', qty: 1, unitPriceNaira: 3200, amountNaira: 3200 }),
          line({ item: 'Total sales', kind: 'total', amountNaira: 15700 }),
        ],
        [15700],
      ),
    )
    expect(r.salesKobo).toBe(1_570_000)
    expect(r.totalMatches).toBe(true)
    expect(r.lines[2].counts).toBe(false)
  })

  it('flags arithmetic that does not add up', () => {
    const r = checkReading(page([line({ item: 'Predator', qty: 2, unitPriceNaira: 5300, amountNaira: 10000 })]))
    expect(r.lines[0].confidence).toBe('unsure')
    expect(r.lines[0].flags[0]).toMatch(/does not match/)
  })

  it('works out a missing amount and ignores crossed out lines', () => {
    const r = checkReading(
      page([
        line({ item: 'Maggi', qty: 5, unitPriceNaira: 1600 }),
        line({ item: 'Old line', amountNaira: 900, crossedOut: true }),
      ]),
    )
    expect(r.lines[0].amountKobo).toBe(800_000)
    expect(r.salesKobo).toBe(800_000)
  })

  it('keeps kobo from old pages', () => {
    const r = checkReading(page([line({ item: 'Egusi', kind: 'expense', amountNaira: 107.5 })]))
    expect(r.expensesKobo).toBe(10_750)
  })

  it('reports a total that does not match', () => {
    const r = checkReading(page([line({ item: 'Fish', amountNaira: 10000, kind: 'expense' })], [124500]))
    expect(r.totalMatches).toBe(false)
  })

  it('matches when any of several written totals fits (circled total and "spent")', () => {
    const r = checkReading(
      page(
        [
          line({ item: 'Fresh fish', kind: 'expense', amountNaira: 100000 }),
          line({ item: 'Meat', kind: 'expense', amountNaira: 24500 }),
        ],
        [124500, 134000],
      ),
    )
    expect(r.totalMatches).toBe(true)
    expect(r.writtenTotalKobo).toBe(12_450_000)
    expect(r.writtenTotalsKobo).toHaveLength(2)
  })

  it('does not flag half portions priced as written ("1/2  250  250")', () => {
    const r = checkReading(page([line({ item: 'Sachet water', qty: 0.5, unitPriceNaira: 250, amountNaira: 250 })]))
    expect(r.lines[0].confidence).toBe('sure')
    expect(r.salesKobo).toBe(25_000)
  })

  it('has a JSON schema for the model', () => {
    expect(PageReadingSchema.safeParse(page([])).success).toBe(true)
  })
})
