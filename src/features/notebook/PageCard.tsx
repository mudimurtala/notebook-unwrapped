import { formatNaira } from '../../core/money'
import { totalsOf } from '../../core/notebook'
import type { NotebookView } from '../../lib/api'
import { formatWhen } from '../../lib/when'

type Page = NotebookView['pages'][number]

/** A saved page as one row. Tapping it opens the page on its own screen, so the notebook stays short. */
export function PageCard({ page, number, onOpen }: { page: Page; number: number; onOpen: () => void }) {
  const totals = totalsOf(page.lines)
  const sales = totals.salesKobo >= totals.expensesKobo
  const lineCount = page.lines.length === 1 ? '1 line' : `${page.lines.length} lines`
  const source = page.source === 'voice' ? 'voice note' : 'photo'

  return (
    <button type="button" className="nu-pagecard nu-pagerow" onClick={onOpen} aria-label={`Page ${number}, ${source}`}>
      <span className="nu-pagecard__num" aria-hidden="true">{number}</span>
      <span className="nu-pagerow__title">Page {number}, {source}</span>
      <span className="nu-pagerow__sum">{formatNaira(sales ? totals.salesKobo : totals.expensesKobo)}</span>
      <span className="nu-pagerow__meta">{sales ? 'Sales' : 'Expenses'}, {lineCount}</span>
      <span className="nu-pagerow__when">{formatWhen(page.createdAt)}</span>
      <span className="nu-pagecard__go" aria-hidden="true">›</span>
    </button>
  )
}
