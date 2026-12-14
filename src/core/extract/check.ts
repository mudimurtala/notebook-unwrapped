import type { PageReading, ReadLine } from './schema'

// Our own checks on what the model read. Numbers are verified in code, never trusted (ADR 0003).

export type CheckedLine = ReadLine & {
  amountKobo: number | null
  unitPriceKobo: number | null
  flags: string[]
  counts: boolean
}

export type CheckedReading = {
  reading: PageReading
  lines: CheckedLine[]
  salesKobo: number
  expensesKobo: number
  writtenTotalsKobo: number[]
  /** The written total that matches our sum, else the first one written, else null. */
  writtenTotalKobo: number | null
  totalMatches: boolean | null
  unsureCount: number
}

export function nairaNumberToKobo(n: number | null): number | null {
  if (n === null || !Number.isFinite(n) || n < 0) return null
  return Math.round(n * 100)
}

export function checkReading(reading: PageReading): CheckedReading {
  const lines: CheckedLine[] = reading.lines.map((line) => {
    const flags: string[] = []
    const unitPriceKobo = nairaNumberToKobo(line.unitPriceNaira)
    let amountKobo = nairaNumberToKobo(line.amountNaira)

    if (amountKobo === null && unitPriceKobo !== null && line.qty !== null) {
      amountKobo = Math.round(unitPriceKobo * line.qty)
      flags.push('amount worked out from qty and unit price')
    }

    // A fraction such as "1/2" with price equal to amount means the price is already for that portion.
    const priceIsForPortion = line.qty !== null && line.qty < 1 && unitPriceKobo === amountKobo
    if (
      line.amountNaira !== null &&
      unitPriceKobo !== null &&
      line.qty !== null &&
      amountKobo !== null &&
      !priceIsForPortion &&
      Math.abs(Math.round(unitPriceKobo * line.qty) - amountKobo) > 100
    ) {
      flags.push('qty times unit price does not match the amount')
    }

    if ((line.kind === 'sale' || line.kind === 'expense') && amountKobo === null) {
      flags.push('no amount found')
    }

    const counts = !line.crossedOut && (line.kind === 'sale' || line.kind === 'expense') && amountKobo !== null
    const confidence = flags.some((f) => f.includes('does not match') || f.includes('no amount'))
      ? 'unsure'
      : line.confidence

    return { ...line, confidence, amountKobo, unitPriceKobo, flags, counts }
  })

  const sum = (kind: 'sale' | 'expense') =>
    lines.filter((l) => l.counts && l.kind === kind).reduce((acc, l) => acc + (l.amountKobo ?? 0), 0)

  const salesKobo = sum('sale')
  const expensesKobo = sum('expense')
  const writtenTotalsKobo = reading.writtenTotalsNaira
    .map(nairaNumberToKobo)
    .filter((k): k is number => k !== null)
  const pageSum = salesKobo > 0 ? salesKobo : expensesKobo
  const matching = writtenTotalsKobo.find((t) => Math.abs(t - pageSum) <= 100)
  const writtenTotalKobo = matching ?? writtenTotalsKobo[0] ?? null
  const totalMatches = writtenTotalsKobo.length === 0 ? null : matching !== undefined

  return {
    reading,
    lines,
    salesKobo,
    expensesKobo,
    writtenTotalsKobo,
    writtenTotalKobo,
    totalMatches,
    unsureCount: lines.filter((l) => l.confidence === 'unsure').length,
  }
}
