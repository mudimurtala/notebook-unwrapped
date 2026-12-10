import { describe, expect, it } from 'vitest'
import { checkReading } from './check'
import { fromWire, WirePageSchema, wirePageJsonSchema } from './schema'

// Real reads from the lab on 2026-12-10, rewritten in the compact wire shape.
const shoppingList = {
  type: 'shopping_list',
  currency: 'NGN',
  totals: [124500, 134000],
  summary: 'Market list of food items with totals.',
  lines: [
    { item: 'Fresh fish', amt: 10000, kind: 'expense' },
    { item: 'Meat', amt: 20000, kind: 'expense' },
    { item: 'Oha', amt: 2000, kind: 'expense' },
    { item: 'Thickner', amt: 1000, kind: 'expense' },
    { item: 'Crayfish', amt: 16000, kind: 'expense' },
    { item: 'Egusi', amt: 4000, kind: 'expense' },
    { item: 'Ogbono', amt: 5000, kind: 'expense' },
    { item: 'Garri', amt: 10000, kind: 'expense' },
    { item: 'Semo', amt: 6500, kind: 'expense' },
    { item: 'Red oil', amt: 8000, kind: 'expense' },
    { item: 'G/oil', amt: 8000, kind: 'expense' },
    { item: 'Fresh tomatoes', amt: 7000, kind: 'expense' },
    { item: 'Fresh pepper', amt: 2000, kind: 'expense' },
    { item: 'Tatashi', amt: 2000, kind: 'expense' },
    { item: 'Shombo', amt: 2000, kind: 'expense' },
    { item: 'Onions', amt: 3000, kind: 'expense' },
    { item: 'Ginger', amt: 1500, kind: 'expense' },
    { item: 'Garlic', amt: 1000, kind: 'expense' },
    { item: 'Tin tomato', amt: 3000, kind: 'expense' },
    { item: 'Spices', amt: 2500, kind: 'expense' },
    { item: 'Stock fish', amt: 10000, kind: 'expense' },
  ],
}

describe('wire shape', () => {
  it('accepts a compact page with no empty fields', () => {
    expect(WirePageSchema.safeParse(shoppingList).success).toBe(true)
  })

  it('fills the domain shape and matches the circled total once Garri reads 10,000', () => {
    const r = checkReading(fromWire(WirePageSchema.parse(shoppingList)))
    expect(r.expensesKobo).toBe(12_450_000)
    expect(r.totalMatches).toBe(true)
    expect(r.lines[0]).toMatchObject({ qty: null, unit: null, crossedOut: false, confidence: 'sure' })
  })

  it('catches the real misread (Garri as 19,000): total does not match', () => {
    const misread = structuredClone(shoppingList)
    misread.lines[7].amt = 19000
    const r = checkReading(fromWire(WirePageSchema.parse(misread)))
    expect(r.expensesKobo).toBe(13_350_000)
    expect(r.totalMatches).toBe(false)
  })

  it('maps unsure and struck flags', () => {
    const page = fromWire(
      WirePageSchema.parse({
        type: 'sales',
        currency: 'NGN',
        summary: 'x',
        lines: [{ item: 'Shock absorber', qty: 2, amt: 30000, kind: 'sale', unsure: true, note: 'second digit unclear' }, { item: 'Old', amt: 100, kind: 'sale', struck: true }],
      }),
    )
    expect(page.lines[0].confidence).toBe('unsure')
    expect(page.lines[1].crossedOut).toBe(true)
  })

  it('sends a JSON schema without $schema and with only lines, type, currency, summary required', () => {
    expect(wirePageJsonSchema).not.toHaveProperty('$schema')
    expect((wirePageJsonSchema as { required: string[] }).required.sort()).toEqual(['currency', 'lines', 'summary', 'type'])
  })
})
