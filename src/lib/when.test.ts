import { describe, expect, it } from 'vitest'
import { formatWhen } from './when'

describe('formatWhen', () => {
  const now = new Date('2026-12-13T03:40:00Z') // 4:40 am in Lagos
  it('says today, yesterday or the date, in Lagos time', () => {
    expect(formatWhen('2026-12-13T03:33:00Z', now)).toMatch(/^Today, 4:33\sam$/)
    expect(formatWhen('2026-12-12T22:30:00Z', now)).toMatch(/^Yesterday, 11:30\spm$/)
    expect(formatWhen('2026-12-11T20:10:00Z', now)).toMatch(/^Fri 11 Dec, 9:10\spm$/)
  })
  it('treats 11:30 pm UTC as the next day in Lagos', () => {
    expect(formatWhen('2026-12-12T23:30:00Z', now)).toMatch(/^Today, 12:30\sam$/)
  })
})
