import { describe, expect, it } from 'vitest'
import { findItem, findRange, routeQuestion } from './route'

const TODAY = '2026-12-14' // a Monday
const ITEMS = ['Rice', 'Maggi', 'Indomie', 'Peak milk', 'Eggs', 'Semovita', 'Kings oil', 'Sugar', 'Bournvita', 'Spaghetti', 'Restock, Ipata market', 'Shop rent, December', 'Transport', 'Nylon bags', 'Light bill']
const route = (q: string) => routeQuestion(q, ITEMS, TODAY)

describe('findRange', () => {
  it('reads days the way traders say them, relative to today in Lagos', () => {
    expect(findRange('how much I sell today', TODAY)).toEqual({ from: TODAY, to: TODAY })
    expect(findRange('yesterday sales', TODAY)).toEqual({ from: '2026-12-13', to: '2026-12-13' })
    expect(findRange('wetin I sell for Friday', TODAY)).toEqual({ from: '2026-12-11', to: '2026-12-11' })
    expect(findRange('monday', TODAY)).toEqual({ from: TODAY, to: TODAY })
    expect(findRange('this week', TODAY)).toEqual({ from: TODAY, to: TODAY })
    expect(findRange('last week', TODAY)).toEqual({ from: '2026-12-07', to: '2026-12-13' })
    expect(findRange('on 4 Dec', TODAY)).toEqual({ from: '2026-12-04', to: '2026-12-04' })
    expect(findRange('December 4th', TODAY)).toEqual({ from: '2026-12-04', to: '2026-12-04' })
    expect(findRange('4th of december', TODAY)).toEqual({ from: '2026-12-04', to: '2026-12-04' })
    expect(findRange('20 dec', TODAY)).toEqual({ from: '2025-12-20', to: '2025-12-20' }) // a future date means last year
    expect(findRange('this month', TODAY)).toEqual({ from: '2026-12-01', to: TODAY })
    expect(findRange('wetin I sell pass', TODAY)).toEqual({ from: null, to: null })
  })
})

describe('findItem', () => {
  it('matches the trader\'s own item names, plural and partial', () => {
    expect(findItem('how much maggi I sell', ITEMS)).toBe('Maggi')
    expect(findItem('how many eggs', ITEMS)).toBe('Eggs')
    expect(findItem('how much I spend on rent', ITEMS)).toBe('Shop rent, December')
    expect(findItem('oil', ITEMS)).toBe('Kings oil')
    expect(findItem('milk', ITEMS)).toBe('Peak milk')
  })
  it('ignores words that are not the item', () => {
    expect(findItem('how much I sell in December', ITEMS)).toBeNull()
    expect(findItem('wetin I sell for market today', ITEMS)).toBeNull()
    expect(findItem('how much I sell this week', ITEMS)).toBeNull()
  })
})

describe('routeQuestion', () => {
  it.each([
    ['Wetin I sell pass?', { tool: 'top_items', kind: 'sale', limit: 3, from: null, to: null }],
    ['What sold the most?', { tool: 'top_items', kind: 'sale', limit: 3, from: null, to: null }],
    ['Which item sell pass this week?', { tool: 'top_items', kind: 'sale', limit: 3, from: TODAY, to: TODAY }],
    ['Wetin chop my money pass?', { tool: 'top_items', kind: 'expense', limit: 3, from: null, to: null }],
    ['What did I spend the most on?', { tool: 'top_items', kind: 'expense', limit: 3, from: null, to: null }],
    ['How much I sell for Friday?', { tool: 'total', kind: 'sale', item: null, from: '2026-12-11', to: '2026-12-11' }],
    ['How much did I sell in total?', { tool: 'total', kind: 'sale', item: null, from: null, to: null }],
    ['How much I spend on transport?', { tool: 'total', kind: 'expense', item: 'Transport', from: null, to: null }],
    ['How much rice I sell?', { tool: 'total', kind: 'sale', item: 'Rice', from: null, to: null }],
    ['How much money enter for 4 Dec?', { tool: 'total', kind: 'sale', item: null, from: '2026-12-04', to: '2026-12-04' }],
    ['Which day I sell pass?', { tool: 'best_day', kind: 'sale', from: null, to: null }],
    ['What was my best day?', { tool: 'best_day', kind: 'sale', from: null, to: null }],
    ['How much I sell each day this week?', { tool: 'days', kind: 'sale', from: TODAY, to: TODAY }],
    ['How many times I sell Maggi?', { tool: 'item', item: 'Maggi' }],
    ['How often do I sell eggs', { tool: 'item', item: 'Eggs' }],
    ['Indomie', { tool: 'item', item: 'Indomie' }],
    ['Did I make profit?', { tool: 'profit', from: null, to: null }],
    ['Wetin remain for my hand?', { tool: 'profit', from: null, to: null }],
    ['How much I gain last week?', { tool: 'profit', from: '2026-12-07', to: '2026-12-13' }],
  ])('%s', (q, call) => {
    expect(route(q)).toEqual(call)
  })

  it('says it is unsure instead of guessing', () => {
    expect(route('who be the president?')).toBeNull()
    expect(route('')).toBeNull()
    expect(route('should I open another shop in Lagos and hire two people?')).toBeNull()
  })
})
