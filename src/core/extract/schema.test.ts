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
    { item: 'Fresh fish', price: null, amount: 10000, kind: 'expense' },
    { item: 'Meat', price: null, amount: 20000, kind: 'expense' },
    { item: 'Oha', price: null, amount: 2000, kind: 'expense' },
    { item: 'Thickner', price: null, amount: 1000, kind: 'expense' },
    { item: 'Crayfish', price: null, amount: 16000, kind: 'expense' },
    { item: 'Egusi', price: null, amount: 4000, kind: 'expense' },
    { item: 'Ogbono', price: null, amount: 5000, kind: 'expense' },
    { item: 'Garri', price: null, amount: 10000, kind: 'expense' },
    { item: 'Semo', price: null, amount: 6500, kind: 'expense' },
    { item: 'Red oil', price: null, amount: 8000, kind: 'expense' },
    { item: 'G/oil', price: null, amount: 8000, kind: 'expense' },
    { item: 'Fresh tomatoes', price: null, amount: 7000, kind: 'expense' },
    { item: 'Fresh pepper', price: null, amount: 2000, kind: 'expense' },
    { item: 'Tatashi', price: null, amount: 2000, kind: 'expense' },
    { item: 'Shombo', price: null, amount: 2000, kind: 'expense' },
    { item: 'Onions', price: null, amount: 3000, kind: 'expense' },
    { item: 'Ginger', price: null, amount: 1500, kind: 'expense' },
    { item: 'Garlic', price: null, amount: 1000, kind: 'expense' },
    { item: 'Tin tomato', price: null, amount: 3000, kind: 'expense' },
    { item: 'Spices', price: null, amount: 2500, kind: 'expense' },
    { item: 'Stock fish', price: null, amount: 10000, kind: 'expense' },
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
    misread.lines[7].amount = 19000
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
        lines: [{ item: 'Shock absorber', qty: 2, price: null, amount: 30000, kind: 'sale', unsure: true, note: 'second digit unclear' }, { item: 'Old', price: null, amount: 100, kind: 'sale', struck: true }],
      }),
    )
    expect(page.lines[0].confidence).toBe('unsure')
    expect(page.lines[1].crossedOut).toBe(true)
  })

  it('refuses a line that leaves out the money fields (the 22-line regression)', () => {
    const skipped = { type: 'sales', currency: 'NGN', summary: 'x', lines: [{ item: 'Golden penny sp', qty: 5, kind: 'sale' }] }
    expect(WirePageSchema.safeParse(skipped).success).toBe(false)
  })

  it('makes price and amount required on every line in the schema sent to the model', () => {
    const line = (wirePageJsonSchema as { properties: { lines: { items: { required: string[] } } } }).properties.lines.items
    expect(line.required).toEqual(expect.arrayContaining(['item', 'price', 'amount', 'kind']))
  })

  it('sends a JSON schema without $schema and with only lines, type, currency, summary required', () => {
    expect(wirePageJsonSchema).not.toHaveProperty('$schema')
    expect((wirePageJsonSchema as { required: string[] }).required.sort()).toEqual(['currency', 'lines', 'summary', 'type'])
  })
})
