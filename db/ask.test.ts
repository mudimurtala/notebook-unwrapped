import { beforeEach, describe, expect, it } from 'vitest'
import { testDb } from '../test/db'
import { SAMPLE } from '../src/core/unwrap/sample'
import * as repo from './repo'

let db: repo.Db
let id: string
beforeEach(async () => {
  db = await testDb()
  id = (await repo.ensureSample(db)).id
})

const k = (naira: number) => naira * 100

describe('ask queries against the sample notebook (real migrations, real SQL)', () => {
  it('seeds the sample once, and only once', async () => {
    const again = await repo.ensureSample(db)
    expect(again.id).toBe(id)
    expect((await repo.listPages(db, id)).length).toBe(7)
    expect(again.ownerKeyHash).toBe(SAMPLE.ownerKeyHash)
    expect((await repo.itemNames(db, id))[0]).toBe('Maggi') // most written item first
  })

  it('totals by kind, item and day', async () => {
    expect(await repo.runAsk(db, id, { tool: 'total', kind: 'sale', item: null, from: null, to: null })).toEqual({ tool: 'total', amountKobo: k(519100), lines: 24 })
    expect(await repo.runAsk(db, id, { tool: 'total', kind: 'sale', item: 'rice ', from: null, to: null })).toEqual({ tool: 'total', amountKobo: k(273000), lines: 3 })
    expect(await repo.runAsk(db, id, { tool: 'total', kind: 'expense', item: 'Transport', from: null, to: null })).toEqual({ tool: 'total', amountKobo: k(6000), lines: 2 })
    expect(await repo.runAsk(db, id, { tool: 'total', kind: 'sale', item: null, from: '2026-12-04', to: '2026-12-04' })).toEqual({ tool: 'total', amountKobo: k(195500), lines: 4 })
    expect(await repo.runAsk(db, id, { tool: 'total', kind: 'sale', item: null, from: '2026-12-20', to: '2026-12-21' })).toEqual({ tool: 'total', amountKobo: 0, lines: 0 })
  })

  it('ranks items, finds the best day and lists days', async () => {
    const top = await repo.runAsk(db, id, { tool: 'top_items', kind: 'sale', limit: 3, from: null, to: null })
    expect(top).toEqual({ tool: 'top_items', items: [{ item: 'Rice', amountKobo: k(273000), times: 3 }, { item: 'Maggi', amountKobo: k(57000), times: 5 }, { item: 'Semovita', amountKobo: k(48000), times: 2 }] })
    expect(await repo.runAsk(db, id, { tool: 'best_day', kind: 'sale', from: null, to: null })).toEqual({ tool: 'best_day', day: { date: '2026-12-04', amountKobo: k(195500) } })
    const days = await repo.runAsk(db, id, { tool: 'days', kind: 'sale', from: '2026-12-02', to: '2026-12-03' })
    expect(days).toEqual({ tool: 'days', days: [{ date: '2026-12-02', amountKobo: k(113700) }, { date: '2026-12-03', amountKobo: k(57900) }] })
  })

  it('describes one item and works out profit', async () => {
    expect(await repo.runAsk(db, id, { tool: 'item', item: 'MAGGI' })).toEqual({
      tool: 'item', item: 'Maggi', salesKobo: k(57000), sold: 5, qty: 6, expensesKobo: 0, bought: 0, firstDate: '2026-12-02', lastDate: '2026-12-06',
    })
    expect(await repo.runAsk(db, id, { tool: 'profit', from: null, to: null })).toEqual({ tool: 'profit', salesKobo: k(519100), expensesKobo: k(359000) })
  })

  it('treats a question\'s words as values, never as SQL', async () => {
    const sneaky = "rice'); DROP TABLE entries; --"
    expect(await repo.runAsk(db, id, { tool: 'total', kind: 'sale', item: sneaky, from: null, to: null })).toEqual({ tool: 'total', amountKobo: 0, lines: 0 })
    expect((await repo.runAsk(db, id, { tool: 'total', kind: 'sale', item: null, from: null, to: null })).tool).toBe('total')
  })
})
