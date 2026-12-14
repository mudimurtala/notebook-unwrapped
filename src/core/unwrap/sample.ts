// Mama Bisi Provisions, the sample notebook. The same lines feed the static unwrap file (public/sample/notebook.json,
// built by test/sample.test.ts) and the copy in the database that anyone can ask questions of.

export const SAMPLE = {
  slug: 'sample-mama-bisi',
  shopName: 'Mama Bisi Provisions',
  // Not a real key hash, so no phone can ever open, change or delete the sample.
  ownerKeyHash: 'sample-notebook-read-only',
}

type L = [item: string, naira: number, qty?: number, unit?: string]
const sales = (date: string, lines: L[]) => ({ date, kind: 'sale' as const, lines })
const expenses = (date: string, lines: L[]) => ({ date, kind: 'expense' as const, lines })

export const SAMPLE_PAGES = [
  expenses('2026-12-01', [['Restock, Ipata market', 310000], ['Shop rent, December', 35000], ['Transport', 3500], ['Nylon bags', 2000]]),
  sales('2026-12-02', [['Rice', 78000, 1, 'bag'], ['Maggi', 9500, 1, 'carton'], ['Indomie', 13500, 1, 'carton'], ['Peak milk', 7200, 6, 'tin'], ['Eggs', 5500, 1, 'crate']]),
  sales('2026-12-03', [['Maggi', 19000, 2, 'carton'], ['Semovita', 16000, 1, 'bag'], ['Kings oil', 14500, 1, 'gallon'], ['Sugar', 3600, 2, 'pack'], ['Bournvita', 4800, 1, 'tin']]),
  sales('2026-12-04', [['Rice', 156000, 2, 'bag'], ['Spaghetti', 19000, 1, 'carton'], ['Maggi', 9500, 1, 'carton'], ['Eggs', 11000, 2, 'crate']]),
  sales('2026-12-05', [['Indomie', 27000, 2, 'carton'], ['Maggi', 9500, 1, 'carton'], ['Peak milk', 3600, 3, 'tin'], ['Kings oil', 14500, 1, 'gallon'], ['Sugar', 1800, 1, 'pack'], ['Rice', 39000, 0.5, 'bag']]),
  expenses('2026-12-05', [['Light bill', 6000], ['Transport', 2500]]),
  sales('2026-12-06', [['Maggi', 9500, 1, 'carton'], ['Semovita', 32000, 2, 'bag'], ['Eggs', 5500, 1, 'crate'], ['Bournvita', 9600, 2, 'tin']]),
]

/** Each sample page as the confirmed lines the database stores. */
export function sampleLines() {
  return SAMPLE_PAGES.map((page) =>
    page.lines.map(([item, naira, qty, unit]) => ({
      item,
      qty: qty ?? null,
      unit: unit ?? null,
      unitPriceKobo: null,
      amountKobo: naira * 100,
      kind: page.kind,
      entryDate: page.date,
    })),
  )
}
