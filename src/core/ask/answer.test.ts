import { describe, expect, it } from 'vitest'
import { phrase, SUGGESTIONS } from './answer'
import { routeQuestion } from './route'

const k = (n: number) => n * 100
const W = { from: null, to: null }

describe('phrase', () => {
  it('answers a total with the number from SQL and says how it was counted', () => {
    const a = phrase({ tool: 'total', kind: 'sale', item: 'Rice', ...W }, { tool: 'total', amountKobo: k(273000), lines: 3 }, 'pidgin')
    expect(a.text).toBe('Na ₦273,000 you sell for Rice for the whole notebook.')
    expect(a.figure).toEqual({ value: '₦273,000', label: '3 lines' })
    expect(a.how).toBe('I add sales of Rice for the whole notebook.')
    const e = phrase({ tool: 'total', kind: 'sale', item: null, from: '2026-12-04', to: '2026-12-04' }, { tool: 'total', amountKobo: k(195500), lines: 4 }, 'english')
    expect(e.text).toBe('You sold ₦195,500 on Fri 4 Dec.')
  })
  it('says plainly when nothing matches', () => {
    expect(phrase({ tool: 'total', kind: 'expense', item: 'Fuel', ...W }, { tool: 'total', amountKobo: 0, lines: 0 }, 'english').text).toBe('No expenses of Fuel written in the whole notebook.')
    expect(phrase({ tool: 'item', item: 'Bread' }, { tool: 'item', item: 'Bread', salesKobo: 0, sold: 0, qty: null, expensesKobo: 0, bought: 0, firstDate: null, lastDate: null }, 'pidgin').text).toBe('I no see Bread for this notebook.')
  })
  it('lists top items with their pictures', () => {
    const a = phrase({ tool: 'top_items', kind: 'sale', limit: 3, ...W }, { tool: 'top_items', items: [{ item: 'Rice', amountKobo: k(273000), times: 3 }, { item: 'Maggi', amountKobo: k(57000), times: 5 }] }, 'pidgin')
    expect(a.text).toBe('Rice na your oga: e bring ₦273,000.')
    expect(a.rows).toEqual([{ icon: '🍚', label: 'Rice', value: '₦273,000' }, { icon: '🍲', label: 'Maggi', value: '₦57,000' }])
  })
  it('calls a loss an investment, never a failure', () => {
    const a = phrase({ tool: 'profit', ...W }, { tool: 'profit', salesKobo: k(100), expensesKobo: k(300) }, 'english')
    expect(a.text).toBe('You spent ₦200 more than you sold in the whole notebook. That is stock for tomorrow.')
    expect(a.figure?.value).toBe('−₦200')
  })
  it('every suggestion is understood by our own rules, so tapping one never needs AI', () => {
    for (const q of [...SUGGESTIONS.pidgin, ...SUGGESTIONS.english]) expect([q, routeQuestion(q, ['Rice'], '2026-12-14')?.tool]).not.toEqual([q, undefined])
  })
})
