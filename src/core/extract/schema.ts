import { z } from 'zod'

// What the model must return for one notebook page or voice note.
// Amounts are plain naira numbers as written; src/core converts them to kobo and checks the arithmetic.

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

export const ReadLineSchema = z.object({
  item: z.string().describe('Item or description exactly as meant, spelling tidied, no line number.'),
  qty: z.number().nullable().describe('Quantity if written, else null. Not the line number.'),
  unit: z.string().nullable().describe('Unit if written: bag, crate, carton, pcs, congo, tin, dozen, half, kg, litre.'),
  unitPriceNaira: z.number().nullable().describe('Price for one unit in naira, if written.'),
  amountNaira: z.number().nullable().describe('Line amount in naira as written. If only a unit price and qty exist, leave null.'),
  date: z.string().nullable().describe('YYYY-MM-DD for this line if a date applies, else null.'),
  kind: z.enum(LINE_KINDS).describe('sale, expense, total (a total or subtotal line), or other (balances, notes).'),
  crossedOut: z.boolean().describe('True if the whole line is struck through and replaced or cancelled.'),
  confidence: z.enum(['sure', 'unsure']).describe('unsure if any part was hard to read or ambiguous.'),
  note: z.string().nullable().describe('Short reason when unsure, e.g. "two prices written: 130,000 / 110,000".'),
})

export const PageReadingSchema = z.object({
  pageType: z.enum(PAGE_TYPES),
  currency: z.enum(['NGN', 'USD', 'other', 'unknown']),
  pageDate: z.string().nullable().describe('YYYY-MM-DD if the page has one date for all lines, else null.'),
  transcript: z.string().nullable().describe('For voice notes only: what was said, in the original language.'),
  lines: z.array(ReadLineSchema),
  writtenTotalsNaira: z.array(z.number()).describe('Every total the writer wrote on the page, in order. Empty if none.'),
  summary: z.string().describe('One short sentence describing the page.'),
})

export type ReadLine = z.infer<typeof ReadLineSchema>
export type PageReading = z.infer<typeof PageReadingSchema>

/** JSON Schema sent to Gemini as responseJsonSchema. */
export const pageReadingJsonSchema = (() => {
  const { $schema: _ignored, ...schema } = z.toJSONSchema(PageReadingSchema) as Record<string, unknown>
  return schema
})()
