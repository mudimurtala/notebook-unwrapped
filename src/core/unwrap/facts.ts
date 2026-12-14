import { z } from 'zod'

// The numbers behind an unwrap. They come only from SQL over the trader's confirmed lines (ADR 0003);
// the model sees them to write words around them but never produces a number itself.

const ItemTotal = z.object({ item: z.string(), amountKobo: z.number().int(), times: z.number().int() })

export const FactsSchema = z.object({
  shopName: z.string(),
  pages: z.number().int(),
  lines: z.number().int(),
  distinctItems: z.number().int(),
  salesKobo: z.number().int(),
  expensesKobo: z.number().int(),
  salesLines: z.number().int(),
  topSales: z.array(ItemTotal),
  topExpenses: z.array(ItemTotal),
  mostOften: ItemTotal.nullable(),
  biggestSale: z.object({ item: z.string(), amountKobo: z.number().int() }).nullable(),
  busiestDay: z.object({ date: z.string(), salesKobo: z.number().int() }).nullable(),
  /** Sales per day for the latest days that had sales, oldest first (at most 14). Drives the busiest day chart. */
  dailySales: z.array(z.object({ date: z.string(), salesKobo: z.number().int() })).default([]),
  days: z.number().int(),
  firstDate: z.string().nullable(),
  lastDate: z.string().nullable(),
})
export type Facts = z.infer<typeof FactsSchema>
export type ItemTotal = z.infer<typeof ItemTotal>

/** Profit or loss across the notebook, in kobo. */
export const netKobo = (f: Facts) => f.salesKobo - f.expensesKobo

/**
 * A stable key for caching: the same facts mean the same story, so no second AI call.
 * Keys are sorted because Postgres jsonb does not keep the order they were written in.
 */
export function factsKey(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(factsKey).join(',')}]`
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>
    return `{${Object.keys(o).sort().map((k) => `${JSON.stringify(k)}:${factsKey(o[k])}`).join(',')}}`
  }
  return JSON.stringify(value) ?? 'null'
}
