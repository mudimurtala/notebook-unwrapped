import { z } from 'zod'

// Two shapes on purpose:
// 1. The WIRE shape is what the model writes: short keys and no empty fields, because output
//    tokens cost about 8x input tokens (ADR 0007). Long pages went from ~2,100 output tokens down.
// 2. The DOMAIN shape (PageReading) is what the rest of the app uses: explicit names, nulls filled in.
// fromWire() converts one into the other.

export const PAGE_TYPES = [
  'sales',
  'expenses',
  'mixed',
  'stock_count',
  'price_list',
  'shopping_list',
  'not_a_ledger',
] as const

export const LINE_KINDS = ['sale', 'expense', 'total', 'other'] as const
export const CURRENCIES = ['NGN', 'USD', 'other', 'unknown'] as const

// ---------- Wire shape (sent to Gemini as responseJsonSchema) ----------

export const WireLineSchema = z.object({
  item: z.string().describe('Item as meant, no line number.'),
  qty: z.number().optional().describe('Omit if not written. Never the line number.'),
  unit: z.string().optional().describe('Omit if none.'),
  price: z.number().optional().describe('Unit price in naira. Omit if not written.'),
  amt: z.number().optional().describe('Line amount in naira as written. Omit if not written.'),
  kind: z.enum(LINE_KINDS),
  struck: z.literal(true).optional().describe('Only when the whole line is crossed out.'),
  unsure: z.literal(true).optional().describe('Only when part of the line is hard to read or ambiguous.'),
  note: z.string().optional().describe('Only when unsure or something needs explaining. Under 10 words.'),
})

export const WirePageSchema = z.object({
  type: z.enum(PAGE_TYPES),
  currency: z.enum(CURRENCIES),
  date: z.string().optional().describe('YYYY-MM-DD if one date covers the page.'),
  transcript: z.string().optional().describe('Voice notes only.'),
  totals: z.array(z.number()).optional().describe('Every total written on the page, in naira.'),
  lines: z.array(WireLineSchema),
  summary: z.string().describe('Under 12 words.'),
})

export type WireLine = z.infer<typeof WireLineSchema>
export type WirePage = z.infer<typeof WirePageSchema>

export const wirePageJsonSchema = (() => {
  const { $schema: _ignored, ...schema } = z.toJSONSchema(WirePageSchema) as Record<string, unknown>
  return schema
})()

// ---------- Domain shape (used everywhere else) ----------

export const ReadLineSchema = z.object({
  item: z.string(),
  qty: z.number().nullable(),
  unit: z.string().nullable(),
  unitPriceNaira: z.number().nullable(),
  amountNaira: z.number().nullable(),
  date: z.string().nullable(),
  kind: z.enum(LINE_KINDS),
  crossedOut: z.boolean(),
  confidence: z.enum(['sure', 'unsure']),
  note: z.string().nullable(),
})

export const PageReadingSchema = z.object({
  pageType: z.enum(PAGE_TYPES),
  currency: z.enum(CURRENCIES),
  pageDate: z.string().nullable(),
  transcript: z.string().nullable(),
  lines: z.array(ReadLineSchema),
  writtenTotalsNaira: z.array(z.number()),
  summary: z.string(),
})

export type ReadLine = z.infer<typeof ReadLineSchema>
export type PageReading = z.infer<typeof PageReadingSchema>

export function fromWire(wire: WirePage): PageReading {
  return {
    pageType: wire.type,
    currency: wire.currency,
    pageDate: wire.date ?? null,
    transcript: wire.transcript ?? null,
    writtenTotalsNaira: wire.totals ?? [],
    summary: wire.summary,
    lines: wire.lines.map((l) => ({
      item: l.item,
      qty: l.qty ?? null,
      unit: l.unit ?? null,
      unitPriceNaira: l.price ?? null,
      amountNaira: l.amt ?? null,
      date: null,
      kind: l.kind,
      crossedOut: l.struck === true,
      confidence: l.unsure ? 'unsure' : 'sure',
      note: l.note ?? null,
    })),
  }
}
