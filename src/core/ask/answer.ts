import { formatNaira } from '../money'
import { itemIcon } from '../unwrap/icons'
import { formatDay } from '../unwrap/story'
import type { AskCall, AskResult } from './calls'

// The words of an answer, from our own templates in Pidgin and English. Every number comes from the SQL result.

export type Language = 'pidgin' | 'english'
export type Answer = {
  text: string
  figure: { value: string; label: string } | null
  rows: Array<{ icon: string; label: string; value: string }>
  how: string
}

function when(call: { from?: string | null; to?: string | null }, p: boolean): string {
  if (!call.from && !call.to) return p ? 'for the whole notebook' : 'in the whole notebook'
  if (call.from === call.to) return `${p ? 'for' : 'on'} ${formatDay(call.from!)}`
  if (call.from && call.to) return `${p ? 'from' : 'from'} ${formatDay(call.from)} to ${formatDay(call.to)}`
  return call.from ? `since ${formatDay(call.from)}` : `until ${formatDay(call.to!)}`
}

/** One line on how the answer was counted, so the trader can trust it. */
function how(call: AskCall, p: boolean): string {
  const kind = (k: 'sale' | 'expense') => (k === 'sale' ? (p ? 'sales' : 'sales') : p ? 'expenses' : 'expenses')
  switch (call.tool) {
    case 'total':
      return `${p ? 'I add' : 'Added up'} ${kind(call.kind)}${call.item ? ` of ${call.item}` : ''} ${when(call, p)}.`
    case 'top_items':
      return `${p ? 'I rank' : 'Ranked'} items by ${kind(call.kind)} ${when(call, p)}.`
    case 'item':
      return `${p ? 'I check every line for' : 'Every line for'} ${call.item}.`
    case 'best_day':
    case 'days':
      return `${p ? 'I add' : 'Added up'} ${kind(call.kind)} day by day ${when(call, p)}.`
    case 'profit':
      return `${p ? 'Sales minus expenses' : 'Sales minus expenses'} ${when(call, p)}.`
    case 'unknown':
      return ''
  }
}

export function phrase(call: AskCall, result: AskResult, lang: Language): Answer {
  const p = lang === 'pidgin'
  const base = { rows: [] as Answer['rows'], how: how(call, p) }
  if (result.tool === 'unknown' || call.tool === 'unknown') {
    return {
      text: p ? 'I no understand this one well. Try ask am another way, like the ones below.' : 'I did not understand that. Try asking another way, like the questions below.',
      figure: null,
      rows: [],
      how: '',
    }
  }
  switch (result.tool) {
    case 'total': {
      const c = call as Extract<AskCall, { tool: 'total' }>
      const what = c.kind === 'sale' ? (p ? 'you sell' : 'you sold') : p ? 'you spend' : 'you spent'
      if (result.lines === 0)
        return { ...base, text: p ? `I no see any ${c.kind === 'sale' ? 'sale' : 'expense'}${c.item ? ` of ${c.item}` : ''} ${when(c, p)}.` : `No ${c.kind === 'sale' ? 'sales' : 'expenses'}${c.item ? ` of ${c.item}` : ''} written ${when(c, p)}.`, figure: null }
      return {
        ...base,
        text: p ? `Na ${formatNaira(result.amountKobo)} ${what}${c.item ? ` for ${c.item}` : ''} ${when(c, p)}.` : `${what[0].toUpperCase()}${what.slice(1)} ${formatNaira(result.amountKobo)}${c.item ? ` of ${c.item}` : ''} ${when(c, p)}.`,
        figure: { value: formatNaira(result.amountKobo), label: `${result.lines} ${result.lines === 1 ? 'line' : 'lines'}` },
      }
    }
    case 'top_items': {
      const c = call as Extract<AskCall, { tool: 'top_items' }>
      if (result.items.length === 0) return { ...base, text: p ? `Nothing dey ${when(c, p)}.` : `Nothing written ${when(c, p)}.`, figure: null }
      const top = result.items[0]
      return {
        ...base,
        text: c.kind === 'sale'
          ? p ? `${top.item} na your oga: e bring ${formatNaira(top.amountKobo)}.` : `${top.item} brought in the most: ${formatNaira(top.amountKobo)}.`
          : p ? `${top.item} chop the most money: ${formatNaira(top.amountKobo)}.` : `You spent the most on ${top.item}: ${formatNaira(top.amountKobo)}.`,
        figure: null,
        rows: result.items.map((i) => ({ icon: itemIcon(i.item, c.kind), label: i.item, value: formatNaira(i.amountKobo) })),
      }
    }
    case 'item': {
      if (result.sold === 0 && result.bought === 0) return { ...base, text: p ? `I no see ${result.item} for this notebook.` : `${result.item} is not in this notebook.`, figure: null }
      const parts: Answer['rows'] = []
      if (result.sold) parts.push({ icon: '🧾', label: p ? 'Times you sell am' : 'Times sold', value: String(result.sold) })
      if (result.qty) parts.push({ icon: '📦', label: p ? 'Quantity' : 'Quantity', value: String(result.qty) })
      if (result.salesKobo) parts.push({ icon: '💰', label: p ? 'Money wey enter' : 'Sales', value: formatNaira(result.salesKobo) })
      if (result.expensesKobo) parts.push({ icon: '💸', label: p ? 'Money wey you spend' : 'Spent', value: formatNaira(result.expensesKobo) })
      if (result.lastDate) parts.push({ icon: '📅', label: p ? 'Last time' : 'Last time', value: formatDay(result.lastDate) })
      return {
        ...base,
        text: result.sold
          ? p ? `You sell ${result.item} ${result.sold} ${result.sold === 1 ? 'time' : 'times'}.` : `You sold ${result.item} ${result.sold} ${result.sold === 1 ? 'time' : 'times'}.`
          : p ? `You buy ${result.item} ${result.bought} ${result.bought === 1 ? 'time' : 'times'}.` : `You bought ${result.item} ${result.bought} ${result.bought === 1 ? 'time' : 'times'}.`,
        figure: { value: `${itemIcon(result.item)} ${result.item}`, label: '' },
        rows: parts,
      }
    }
    case 'best_day': {
      const c = call as Extract<AskCall, { tool: 'best_day' }>
      if (!result.day) return { ...base, text: p ? `Nothing dey ${when(c, p)}.` : `Nothing written ${when(c, p)}.`, figure: null }
      return {
        ...base,
        text: c.kind === 'sale'
          ? p ? `${formatDay(result.day.date)} na your best day: you sell ${formatNaira(result.day.amountKobo)}.` : `Your best day was ${formatDay(result.day.date)}: ${formatNaira(result.day.amountKobo)} in sales.`
          : p ? `${formatDay(result.day.date)} na the day wey you spend pass: ${formatNaira(result.day.amountKobo)}.` : `You spent the most on ${formatDay(result.day.date)}: ${formatNaira(result.day.amountKobo)}.`,
        figure: { value: formatDay(result.day.date), label: formatNaira(result.day.amountKobo) },
      }
    }
    case 'days': {
      const c = call as Extract<AskCall, { tool: 'days' }>
      if (result.days.length === 0) return { ...base, text: p ? `Nothing dey ${when(c, p)}.` : `Nothing written ${when(c, p)}.`, figure: null }
      return {
        ...base,
        text: p ? `See am day by day ${when(c, p)}:` : `Day by day ${when(c, p)}:`,
        figure: null,
        rows: result.days.map((d) => ({ icon: '📅', label: formatDay(d.date), value: formatNaira(d.amountKobo) })),
      }
    }
    case 'profit': {
      const c = call as Extract<AskCall, { tool: 'profit' }>
      const net = result.salesKobo - result.expensesKobo
      const rows = [
        { icon: '💰', label: p ? 'Wetin enter' : 'Money in', value: formatNaira(result.salesKobo) },
        { icon: '💸', label: p ? 'Wetin comot' : 'Money out', value: formatNaira(result.expensesKobo) },
      ]
      return {
        ...base,
        text: net >= 0
          ? p ? `${formatNaira(net)} remain for your hand ${when(c, p)}.` : `You kept ${formatNaira(net)} ${when(c, p)}.`
          : p ? `You spend ${formatNaira(-net)} pass wetin you sell ${when(c, p)}. Na investment.` : `You spent ${formatNaira(-net)} more than you sold ${when(c, p)}. That is stock for tomorrow.`,
        figure: { value: `${net < 0 ? '−' : ''}${formatNaira(Math.abs(net))}`, label: net >= 0 ? (p ? 'remain for hand' : 'kept') : p ? 'investment' : 'invested' },
        rows,
      }
    }
  }
}

/** Questions to tap, so nobody faces an empty box. */
export const SUGGESTIONS: Record<Language, string[]> = {
  pidgin: ['Wetin I sell pass?', 'Which day I sell pass?', 'Wetin chop my money pass?', 'Wetin remain for my hand?', 'How much I sell for Friday?'],
  english: ['What sold the most?', 'What was my best day?', 'What did I spend the most on?', 'Did I make profit?', 'How much did I sell on Friday?'],
}
