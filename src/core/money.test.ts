import { describe, expect, it } from 'vitest'
import { formatNaira, nairaToKobo } from './money'

describe('nairaToKobo', () => {
  it('reads plain and formatted amounts', () => {
    expect(nairaToKobo('18000')).toBe(1_800_000)
    expect(nairaToKobo('₦18,000')).toBe(1_800_000)
    expect(nairaToKobo(' 4,500.50 ')).toBe(450_050)
    expect(nairaToKobo('4500.5')).toBe(450_050)
    expect(nairaToKobo(250)).toBe(25_000)
  })

  it('rejects things that are not amounts', () => {
    expect(() => nairaToKobo('18,0O0')).toThrow()
    expect(() => nairaToKobo('')).toThrow()
    expect(() => nairaToKobo('12.345')).toThrow()
  })
})

describe('formatNaira', () => {
  it('shows whole naira without kobo', () => {
    expect(formatNaira(1_800_000)).toBe('₦18,000')
    expect(formatNaira(482_000_000)).toBe('₦4,820,000')
    expect(formatNaira(0)).toBe('₦0')
  })

  it('shows kobo only when present', () => {
    expect(formatNaira(450_050)).toBe('₦4,500.50')
  })

  it('handles negatives and rejects fractions of kobo', () => {
    expect(formatNaira(-25_000)).toBe('-₦250')
    expect(() => formatNaira(1.5)).toThrow()
  })
})
