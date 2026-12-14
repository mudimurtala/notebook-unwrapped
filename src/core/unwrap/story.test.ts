import { describe, expect, it } from 'vitest'
import { factsKey, type Facts } from './facts'
import { buildStory, figureFor, formatDay, pickPersonality, planSlides, storyRequest, templateCaption, SLIDE_IDS } from './story'

const k = (n: number) => n * 100
const facts = (over: Partial<Facts> = {}): Facts => ({
  shopName: 'Mama Bisi Provisions',
  pages: 3,
  lines: 8,
  distinctItems: 5,
  salesKobo: k(176500),
  expensesKobo: k(30200),
  salesLines: 6,
  topSales: [
    { item: 'Rice', amountKobo: k(142000), times: 2 },
    { item: 'Maggi', amountKobo: k(28500), times: 3 },
  ],
  topExpenses: [{ item: 'Shop rent', amountKobo: k(30000), times: 1 }],
  mostOften: { item: 'Maggi', amountKobo: k(28500), times: 3 },
  biggestSale: { item: 'Rice', amountKobo: k(72000), times: 1 } as never,
  busiestDay: { date: '2026-12-11', salesKobo: k(91000) },
  days: 3,
  firstDate: '2026-12-01',
  lastDate: '2026-12-11',
  dailySales: [{ date: '2026-12-10', salesKobo: k(85500) }, { date: '2026-12-11', salesKobo: k(91000) }],
  ...over,
})

describe('planSlides', () => {
  it('uses every slide a full notebook has a number for', () => {
    expect(planSlides(facts())).toEqual(['opening', 'sales_total', 'top_item', 'most_often', 'biggest_sale', 'busiest_day', 'expenses', 'net', 'personality', 'closing'])
  })
  it('skips slides with nothing to show', () => {
    const onlyExpenses = facts({ salesKobo: 0, salesLines: 0, topSales: [], mostOften: null, biggestSale: null, busiestDay: null, days: 1 })
    expect(planSlides(onlyExpenses)).toEqual(['opening', 'expenses', 'personality', 'closing'])
    // most often is skipped when it is the same item as the top seller
    expect(planSlides(facts({ mostOften: { item: 'rice', amountKobo: 1, times: 2 } }))).not.toContain('most_often')
  })
})

describe('pickPersonality', () => {
  it('follows simple rules over the facts', () => {
    expect(pickPersonality(facts())).toBe('big_ticket') // 72,000 of 176,500 is over 40%
    expect(pickPersonality(facts({ biggestSale: { item: 'Rice', amountKobo: k(10000) } }))).toBe('steady_hand')
    expect(pickPersonality(facts({ expensesKobo: k(500000), biggestSale: null }))).toBe('market_general')
    expect(pickPersonality(facts({ biggestSale: null, mostOften: null, distinctItems: 12 }))).toBe('everything_shop')
    expect(pickPersonality(facts({ biggestSale: null, mostOften: null }))).toBe('rising_star')
  })
})

describe('figures come from the facts', () => {
  it('formats naira, days and counts', () => {
    expect(figureFor('sales_total', facts(), 'english')).toEqual({ value: '₦176,500', label: 'in sales' })
    expect(figureFor('busiest_day', facts(), 'pidgin')).toEqual({ value: 'Fri 11 Dec', label: '₦91,000 for one day' })
    expect(figureFor('opening', facts(), 'english')).toEqual({ value: '8 lines', label: 'from 3 pages of your notebook' })
    expect(figureFor('net', facts({ expensesKobo: k(200000) }), 'english')?.value).toBe('−₦23,500')
    expect(formatDay('2026-01-05')).toBe('Mon 5 Jan')
  })
})

describe('buildStory', () => {
  it('uses template words for every slide when there is no AI', () => {
    for (const lang of ['pidgin', 'english'] as const) {
      const s = buildStory(facts(), lang, null)
      expect(s.source).toBe('template')
      expect(s.slides.map((x) => x.id)).toEqual(planSlides(facts()))
      for (const slide of s.slides) {
        expect(slide.headline.length).toBeGreaterThan(0)
        expect(slide.line.length).toBeGreaterThan(0)
      }
      expect(s.personality.name).toBe(lang === 'pidgin' ? 'Oga Big Ticket' : 'The Big Ticket Boss')
    }
  })

  it('keeps good AI words and throws away any caption with a number in it', () => {
    const s = buildStory(facts(), 'english', {
      captions: [
        { id: 'opening', headline: 'Look at you go!', line: 'Every line counted, every naira found.' },
        { id: 'sales_total', headline: 'You sold 200,000 naira', line: 'Wow.' },
        { id: 'top_item', headline: 'Rice is king', line: 'Bags of it left your shop.' },
      ],
      personality_line: 'You think big and sell big.',
    })
    expect(s.source).toBe('ai')
    expect(s.slides[0].headline).toBe('Look at you go!')
    expect(s.slides[1].headline).toBe(templateCaption('sales_total', facts(), 'english').headline)
    expect(s.slides[2].headline).toBe('Rice is king')
    expect(s.personality.line).toBe('You think big and sell big.')
  })

  it('allows digits that belong to an item name', () => {
    const f = facts({ topSales: [{ item: 'Rentage (6mms)', amountKobo: k(300000), times: 1 }] })
    const s = buildStory(f, 'english', { captions: [{ id: 'top_item', headline: 'Rentage (6mms) led the way', line: 'Steady money.' }], personality_line: '' })
    expect(s.slides.find((x) => x.id === 'top_item')?.headline).toBe('Rentage (6mms) led the way')
  })

  it('ignores slide ids that are not in the plan and overlong text', () => {
    const f = facts({ busiestDay: null, days: 1 })
    const s = buildStory(f, 'pidgin', {
      captions: [
        { id: 'busiest_day', headline: 'Market hot', line: 'x' },
        { id: 'closing', headline: 'a'.repeat(90), line: 'x' },
      ],
      personality_line: 'x'.repeat(300),
    })
    expect(s.slides.map((x) => x.id)).not.toContain('busiest_day')
    expect(s.slides.at(-1)?.headline).toBe('Your notebook, unwrapped')
    expect(s.source).toBe('template')
  })
})

describe('storyRequest', () => {
  it('sends the model the plan with formatted numbers and nothing else private', () => {
    const r = storyRequest(facts(), 'pidgin')
    expect(r.slides[1]).toEqual({ id: 'sales_total', shows: { value: '₦176,500', label: 'in sales' } })
    expect(r).not.toHaveProperty('ownerKey')
    expect(SLIDE_IDS).toContain(r.slides[0].id)
  })
})

describe('factsKey', () => {
  it('ignores key order (Postgres jsonb reorders keys) but not values', () => {
    expect(factsKey({ a: 1, b: { c: [1, 2], d: null } })).toBe(factsKey({ b: { d: null, c: [1, 2] }, a: 1 }))
    expect(factsKey({ a: 1 })).not.toBe(factsKey({ a: 2 }))
    expect(factsKey({ a: [1, 2] })).not.toBe(factsKey({ a: [2, 1] }))
  })
})
