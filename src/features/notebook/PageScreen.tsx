import { useState } from 'react'
import { BottomSheet } from '../../components/BottomSheet'
import { Ledger } from '../../components/Ledger'
import { formatNaira } from '../../core/money'
import { totalsOf } from '../../core/notebook'
import type { NotebookView } from '../../lib/api'
import { formatWhen } from '../../lib/when'

type Page = NotebookView['pages'][number]

type Props = {
  page: Page
  number: number
  pageCount: number
  shopName: string
  onBack: () => void
  onGo: (number: number) => void
  onDelete: () => void
}

/** One saved page on its own screen, like opening a chat: a fixed header, pinned Sales and Expenses headings, and page to page buttons. */
export function PageScreen({ page, number, pageCount, shopName, onBack, onGo, onDelete }: Props) {
  const [menu, setMenu] = useState(false)
  const totals = totalsOf(page.lines)
  const lineCount = page.lines.length === 1 ? '1 line' : `${page.lines.length} lines`

  return (
    <div className="nu-pagescreen pb-8">
      <header className="nu-topbar">
        <button type="button" className="nu-iconbtn" aria-label={`Back to ${shopName}`} onClick={onBack}>‹</button>
        <div className="min-w-0 flex-1">
          <h1 className="nu-topbar__title">Page {number}, {page.source === 'voice' ? 'voice note' : 'photo'}</h1>
          <p className="nu-topbar__meta">{formatWhen(page.createdAt)}, {lineCount}</p>
        </div>
        <button type="button" className="nu-iconbtn" aria-label="Page options" onClick={() => setMenu(true)}>⋯</button>
      </header>

      <section className="nu-pagescreen__stats mt-4 grid grid-cols-2 gap-3" aria-label="Totals on this page">
        <div className="nu-stat"><div className="nu-stat__label">Sales</div><div className="nu-stat__value">{formatNaira(totals.salesKobo)}</div></div>
        <div className="nu-stat"><div className="nu-stat__label">Expenses</div><div className="nu-stat__value">{formatNaira(totals.expensesKobo)}</div></div>
      </section>

      <div className="nu-pagescreen__ledger mt-4">
        <Ledger lines={page.lines.map((l) => ({ ...l, key: l.id }))} sticky />
      </div>

      <nav className="nu-pagescreen__nav mt-6 grid grid-cols-2 gap-3" aria-label="Other pages">
        {number > 1 ? (
          <button type="button" className="nu-btn nu-btn--secondary" onClick={() => onGo(number - 1)}>‹ Page {number - 1}</button>
        ) : (
          <span />
        )}
        {number < pageCount && (
          <button type="button" className="nu-btn nu-btn--secondary" onClick={() => onGo(number + 1)}>Page {number + 1} ›</button>
        )}
      </nav>

      {menu && (
        <BottomSheet title={`Page ${number}`} onClose={() => setMenu(false)}>
          <div className="nu-sheet__actions">
            <button
              type="button"
              className="nu-btn nu-btn--danger nu-btn--block"
              onClick={() => {
                setMenu(false)
                onDelete()
              }}
            >
              Delete page {number}
            </button>
            <button type="button" className="nu-btn nu-btn--quiet nu-btn--block" onClick={() => setMenu(false)}>Cancel</button>
          </div>
        </BottomSheet>
      )}
    </div>
  )
}
