import type { AskCall } from './calls'

// Our own reading of common questions, in Pidgin and English, so most questions need no AI at all.
// Returns null when unsure; the API then asks the model to pick a call (or says it did not understand).

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

const toYmd = (d: Date) => d.toISOString().slice(0, 10)
const addDays = (ymd: string, n: number) => {
  const d = new Date(`${ymd}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return toYmd(d)
}

/** Finds a date range in the question, relative to today (a Lagos YYYY-MM-DD). */
export function findRange(q: string, today: string): { from: string | null; to: string | null } {
  const t = q.toLowerCase()
  if (/\btoday\b|\btoday's\b|\bthis day\b/.test(t)) return { from: today, to: today }
  if (/\byesterday\b|\byestaday\b/.test(t)) return { from: addDays(today, -1), to: addDays(today, -1) }
  const dow = new Date(`${today}T12:00:00Z`).getUTCDay()
  const monday = addDays(today, -((dow + 6) % 7))
  if (/\blast week\b/.test(t)) return { from: addDays(monday, -7), to: addDays(monday, -1) }
  if (/\bthis week\b/.test(t)) return { from: monday, to: today }
  if (/\bthis month\b/.test(t)) return { from: `${today.slice(0, 8)}01`, to: today }
  // "4 Dec", "Dec 4", "4th of December", "december 4th"
  const m1 = t.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s*(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/)
  const m2 = t.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b/)
  const dm = m1 ? { d: Number(m1[1]), m: MONTHS.indexOf(m1[2]) } : m2 ? { d: Number(m2[2]), m: MONTHS.indexOf(m2[1]) } : null
  if (dm && dm.d >= 1 && dm.d <= 31) {
    let year = Number(today.slice(0, 4))
    const candidate = `${year}-${String(dm.m + 1).padStart(2, '0')}-${String(dm.d).padStart(2, '0')}`
    if (candidate > today) year -= 1
    const ymd = `${year}-${String(dm.m + 1).padStart(2, '0')}-${String(dm.d).padStart(2, '0')}`
    return { from: ymd, to: ymd }
  }
  // "Friday", "on friday", "last friday": the most recent one, today included
  for (let i = 0; i < 7; i++) {
    if (new RegExp(`\\b${WEEKDAYS[i]}\\b`).test(t)) {
      const back = (dow - i + 7) % 7
      const ymd = addDays(today, -back)
      return { from: ymd, to: ymd }
    }
  }
  return { from: null, to: null }
}

// Words that appear inside item names but do not identify the item ("Shop rent, December" is about rent).
const NOT_ITEM_WORDS = new Set(['shop', 'market', 'bill', 'the', 'for', 'and', 'with', 'from', 'today', 'week', 'month', 'day', 'days', 'sales', 'sale', 'sell', ...WEEKDAYS, ...MONTHS, 'january', 'february', 'march', 'april', 'june', 'july', 'august', 'september', 'october', 'november', 'december'])

/** The notebook item the question names, matched against the trader's own item names (longest match wins). */
export function findItem(q: string, items: string[]): string | null {
  const t = ` ${q.toLowerCase().replace(/[^a-z0-9 ]/g, ' ')} `
  let best: string | null = null
  for (const item of items) {
    const name = item.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
    if (!name) continue
    const words = name.split(' ').filter((w) => w.length > 2 && !NOT_ITEM_WORDS.has(w))
    const hit = t.includes(` ${name} `) || (words.length > 0 && words.some((w) => t.includes(` ${w} `) || t.includes(` ${w}s `)))
    if (hit && (!best || name.length > best.length)) best = item
  }
  return best
}

const SALE = /\b(sell|sold|sale|sales|selling|sel)\b/
const SPEND = /\b(spend|spent|spending|expense|expenses|buy|bought|pay|paid|cost)\b/
const MOST = /\b(pass|most|top|best|highest|plenty|biggest)\b/

export function routeQuestion(question: string, items: string[], today: string): AskCall | null {
  const q = question.toLowerCase().trim()
  if (!q) return null
  const range = findRange(q, today)
  const item = findItem(q, items)

  if (/\b(profit|gain|remain|left|balance|make money|i make|i gain)\b/.test(q) && !item) return { tool: 'profit', ...range }

  if (/\b(day|days)\b/.test(q) && MOST.test(q) && !/\bwhich (item|one|thing|goods?)\b/.test(q)) {
    return { tool: 'best_day', kind: SPEND.test(q) && !SALE.test(q) ? 'expense' : 'sale', ...range }
  }
  if (/\b(each day|every day|per day|daily|day by day)\b/.test(q)) return { tool: 'days', kind: SPEND.test(q) && !SALE.test(q) ? 'expense' : 'sale', ...range }

  if (/\bhow many times\b|\bhow often\b|\bhow many\b.*\b(sell|sold|buy|bought)\b/.test(q) && item) return { tool: 'item', item }

  if (MOST.test(q) && /\b(wetin|what|which|item|items|goods|thing|things|one)\b/.test(q)) {
    if (/\bchop\b.*\bmoney\b|\bmoney\b.*\bgo\b/.test(q) || (SPEND.test(q) && !SALE.test(q))) return { tool: 'top_items', kind: 'expense', limit: 3, ...range }
    return { tool: 'top_items', kind: 'sale', limit: 3, ...range }
  }

  if (/\bhow much\b|\bhow far\b|\btotal\b|\bwetin\b.*\b(sell|spend|enter)\b/.test(q)) {
    if (SPEND.test(q) && !SALE.test(q)) return { tool: 'total', kind: 'expense', item, ...range }
    if (SALE.test(q) || /\benter\b|\bmake\b/.test(q)) return { tool: 'total', kind: 'sale', item, ...range }
  }

  if (item && /^[a-z0-9 ,.'?-]+$/.test(q) && q.split(/\s+/).length <= 4) return { tool: 'item', item }
  return null
}
