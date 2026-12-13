import { useState } from 'react'
import { totalsOf, type ConfirmedLine, type DraftLine } from '../../core/notebook'
import { formatNaira } from '../../core/money'
import type { PageReadingView } from '../../lib/api'
import { EditLineSheet } from './EditLineSheet'

type Props = {
  reading: PageReadingView
  preview: string | null
  saving: boolean
  onSave: (lines: ConfirmedLine[]) => void
  onDiscard: () => void
}

const blankLine = (n: number, date: string | null): DraftLine => ({
  key: `new${n}`,
  item: '',
  qty: null,
  unit: null,
  unitPriceKobo: null,
  amountKobo: 0,
  kind: 'sale',
  entryDate: date,
  confidence: 'sure',
  note: null,
})

/** The trader checks every line the AI read before anything is saved (ADR 0003: numbers are confirmed, never assumed). */
export function ReviewPanel({ reading, preview, saving, onSave, onDiscard }: Props) {
  const [lines, setLines] = useState<DraftLine[]>(reading.drafts)
  const [editing, setEditing] = useState<{ line: DraftLine; isNew: boolean } | null>(null)
  const [added, setAdded] = useState(0)

  const totals = totalsOf(lines)
  const pageSum = totals.salesKobo > 0 ? totals.salesKobo : totals.expensesKobo
  const written = reading.writtenTotalsKobo
  const matches = written.length === 0 ? null : written.some((t) => Math.abs(t - pageSum) <= 100)
  const unsure = lines.filter((l) => l.confidence === 'unsure').length
  const notNaira = reading.currency !== 'NGN' && reading.currency !== 'unknown'

  function save() {
    onSave(lines.map(({ key: _k, confidence: _c, note: _n, ...line }) => line))
  }

  return (
    <section className="grid gap-4" aria-labelledby="review-title">
      <div>
        <h2 id="review-title" className="title-2 m-0">Check these lines</h2>
        <p className="small m-0 mt-1 text-text-muted">Tap a line to fix it. Nothing is saved until you tap Save lines.</p>
      </div>

      {preview && <img src={preview} alt="The page you sent" className="max-h-56 w-full rounded-md object-cover" />}
      {reading.transcript && <p className="ink-note m-0 text-ink">“{reading.transcript}”</p>}

      {reading.pageType === 'not_a_ledger' && (
        <p className="nu-toast nu-toast--error m-0" role="alert">This doesn't look like a sales notebook. Add the lines yourself or try another page.</p>
      )}
      {notNaira && (
        <p className="small m-0 text-pencil">This page looks like it is in {reading.currency}, not naira. Check the amounts.</p>
      )}

      <div className="nu-page" style={{ minHeight: 0, paddingTop: 20, backgroundPosition: '0 20px' }}>
        {lines.length === 0 && <p className="ink-note m-0 text-text-muted">No lines found. Add them below.</p>}
        {lines.map((l) => (
          <button
            key={l.key}
            type="button"
            className={`nu-entry ${l.confidence === 'unsure' ? 'nu-entry--unsure' : 'nu-entry--sure'}`}
            onClick={() => setEditing({ line: l, isNew: false })}
          >
            <span className="nu-entry__item">{l.qty !== null ? `${l.item} ×${l.qty}${l.unit ? ` ${l.unit}` : ''}` : l.item}</span>
            <span className="nu-entry__amount">{formatNaira(l.amountKobo)}</span>
            <span className="nu-entry__mark">
              {l.kind === 'sale' ? 'Sale' : 'Expense'}
              {l.confidence === 'unsure' ? `, check this line${l.note ? `: ${l.note}` : ''}` : ''}
            </span>
          </button>
        ))}
      </div>

      <button type="button" className="nu-btn nu-btn--quiet justify-self-start" onClick={() => setEditing({ line: blankLine(added, reading.pageDate), isNew: true })}>
        Add a line
      </button>

      <dl className="body m-0 grid grid-cols-[1fr_auto] gap-x-4">
        {totals.salesKobo > 0 && (<><dt>Sales on this page</dt><dd className="m-0 text-right font-semibold">{formatNaira(totals.salesKobo)}</dd></>)}
        {totals.expensesKobo > 0 && (<><dt>Expenses on this page</dt><dd className="m-0 text-right font-semibold">{formatNaira(totals.expensesKobo)}</dd></>)}
        {written.length > 0 && (<><dt>Total written on page</dt><dd className="m-0 text-right">{written.map(formatNaira).join(', ')}</dd></>)}
      </dl>

      {matches === false && (
        <p className="small m-0 text-pencil" role="status">
          Our sum ({formatNaira(pageSum)}) is not the same as the total on the page. Check the amounts before you save.
        </p>
      )}
      {matches === true && <p className="small m-0 text-confirmed">Matches the total on the page.</p>}
      {unsure > 0 && <p className="small m-0 text-pencil">{unsure === 1 ? '1 line needs a look.' : `${unsure} lines need a look.`}</p>}

      <div className="grid gap-2">
        <button type="button" className="nu-btn nu-btn--primary nu-btn--block" disabled={saving || lines.length === 0} onClick={save}>
          {saving ? 'Saving…' : `Save ${lines.length === 1 ? '1 line' : `${lines.length} lines`}`}
        </button>
        <button type="button" className="nu-btn nu-btn--quiet nu-btn--block" disabled={saving} onClick={onDiscard}>Discard this page</button>
      </div>

      {editing && (
        <EditLineSheet
          line={editing.line}
          isNew={editing.isNew}
          onClose={() => setEditing(null)}
          onRemove={() => {
            setLines((all) => all.filter((l) => l.key !== editing.line.key))
            setEditing(null)
          }}
          onSave={(line) => {
            setLines((all) => (editing.isNew ? [...all, line] : all.map((l) => (l.key === line.key ? line : l))))
            if (editing.isNew) setAdded((n) => n + 1)
            setEditing(null)
          }}
        />
      )}
    </section>
  )
}
