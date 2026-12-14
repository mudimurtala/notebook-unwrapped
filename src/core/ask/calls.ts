import { z } from 'zod'

// The only things "Ask your notebook" can do. A question becomes one of these calls, by our own rules or by the
// model, and our code runs the matching fixed SQL (ADR 0003: the model never writes SQL or numbers).

const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const Kind = z.enum(['sale', 'expense'])
const Range = { from: Day.nullable().default(null), to: Day.nullable().default(null) }

export const AskCallSchema = z.discriminatedUnion('tool', [
  z.object({ tool: z.literal('total'), kind: Kind, item: z.string().max(120).nullable().default(null), ...Range }),
  z.object({ tool: z.literal('top_items'), kind: Kind, limit: z.number().int().min(1).max(5).default(3), ...Range }),
  z.object({ tool: z.literal('item'), item: z.string().min(1).max(120) }),
  z.object({ tool: z.literal('best_day'), kind: Kind, ...Range }),
  z.object({ tool: z.literal('days'), kind: Kind, ...Range }),
  z.object({ tool: z.literal('profit'), ...Range }),
  z.object({ tool: z.literal('unknown') }),
])
export type AskCall = z.infer<typeof AskCallSchema>
export const askCallJsonSchema = z.toJSONSchema(z.object({ call: AskCallSchema }))

export type ItemTotal = { item: string; amountKobo: number; times: number }
export type DayTotal = { date: string; amountKobo: number }

/** What the fixed SQL returns for each call. */
export type AskResult =
  | { tool: 'total'; amountKobo: number; lines: number }
  | { tool: 'top_items'; items: ItemTotal[] }
  | { tool: 'item'; item: string; salesKobo: number; sold: number; qty: number | null; expensesKobo: number; bought: number; firstDate: string | null; lastDate: string | null }
  | { tool: 'best_day'; day: DayTotal | null }
  | { tool: 'days'; days: DayTotal[] }
  | { tool: 'profit'; salesKobo: number; expensesKobo: number }
  | { tool: 'unknown' }
