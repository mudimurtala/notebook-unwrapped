import { describe, expect, it } from 'vitest'
import sample from '../../../public/sample/notebook.json'
import type { Facts } from './facts'
import { iconsFor, isInteractive, MAX_FLOATING_ICONS } from './slides'
import { SLIDE_IDS } from './story'

const facts = sample.facts as Facts

describe('isInteractive', () => {
  it('turns the sales total and a real top three into games', () => {
    expect(isInteractive('sales_total', facts)).toBe(true)
    expect(isInteractive('top_item', facts)).toBe(true)
    expect(isInteractive('expenses', facts)).toBe(false)
  })

  it('skips the top seller game when there are fewer than three items to guess from', () => {
    expect(isInteractive('top_item', { ...facts, topSales: facts.topSales.slice(0, 2) })).toBe(false)
  })
})

describe('iconsFor', () => {
  it('never floats more pictures than a slide has room for', () => {
    for (const id of SLIDE_IDS) expect(iconsFor(id, facts).length).toBeLessThanOrEqual(MAX_FLOATING_ICONS)
  })

  it('leaves slides that already carry their own pictures alone', () => {
    expect(iconsFor('top_item', facts)).toEqual([])
    expect(iconsFor('busiest_day', facts)).toEqual([])
  })
})
