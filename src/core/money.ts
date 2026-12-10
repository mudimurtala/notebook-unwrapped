// Money helpers. Amounts are stored and computed in kobo (100 kobo = 1 naira) as integers.

export type Kobo = number

/** Turns what a trader wrote ("₦18,000", "18000", "4,500.50") into kobo. Throws on anything else. */
export function nairaToKobo(input: string | number): Kobo {
  const raw = typeof input === 'number' ? String(input) : input
  const cleaned = raw.replace(/₦|ngn|naira|,|\s/gi, '')
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    throw new Error(`Not a naira amount: "${raw}"`)
  }
  const [whole, fraction = ''] = cleaned.split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}

const nairaFormat = new Intl.NumberFormat('en-NG', { maximumFractionDigits: 0 })
const nairaFormatWithKobo = new Intl.NumberFormat('en-NG', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** Shows kobo as naira: 1800000 -> "₦18,000". Kobo appear only when they are not zero. */
export function formatNaira(kobo: Kobo): string {
  if (!Number.isInteger(kobo)) throw new Error(`Kobo must be a whole number: ${kobo}`)
  const sign = kobo < 0 ? '-' : ''
  const abs = Math.abs(kobo)
  const body = abs % 100 === 0 ? nairaFormat.format(abs / 100) : nairaFormatWithKobo.format(abs / 100)
  return `${sign}₦${body}`
}
