import { Ledger } from '../../components/Ledger'
import { formatNaira } from '../../core/money'
import { totalsOf } from '../../core/notebook'
import type { NotebookView } from '../../lib/api'
import { formatWhen } from '../../lib/when'

type Page = NotebookView['pages'][number]

type Props = { page: Page; number: number; open: boolean; onToggle: () => void; onDelete: () => void }

/** A saved page, folded to one row so ten pages still fit on a phone screen. Tap to open it. */
export function PageCard({ page, number, open, onToggle, onDelete }: Props) {
  const totals = totalsOf(page.lines)
  const main = totals.salesKobo >= totals.expensesKobo ? { label: 'sales', kobo: totals.salesKobo } : { label: 'expenses', kobo: totals.expensesKobo }
  const lineCount = page.lines.length === 1 ? '1 line' : `${page.lines.length} lines`
  const bodyId = `page-${page.id}`

  return (
    <article className="nu-pagecard">
      <button type="button" className="nu-pagecard__head" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}>
        <span className="nu-pagecard__num" aria-hidden="true">{number}</span>
        <span className="min-w-0">
          <span className="nu-pagecard__title block">Page {number}, {page.source === 'voice' ? 'voice note' : 'photo'}</span>
          <span className="nu-pagecard__meta block">{formatWhen(page.createdAt)}, {lineCount}</span>
        </span>
        <span className="nu-pagecard__sum">
          {formatNaira(main.kobo)}
          <span className="nu-pagecard__chev">{open ? 'Close' : main.label}</span>
        </span>
      </button>
      {open && (
        <div className="nu-pagecard__body" id={bodyId}>
          <Ledger lines={page.lines.map((l) => ({ ...l, key: l.id }))} />
          <button type="button" className="nu-btn nu-btn--quiet mt-2" style={{ color: 'var(--danger)' }} onClick={onDelete}>
            Delete page {number}
          </button>
        </div>
      )}
    </article>
  )
}
