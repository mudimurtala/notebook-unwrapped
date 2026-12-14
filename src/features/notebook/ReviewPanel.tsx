import { useEffect, useRef, useState } from 'react'
import { BottomSheet } from '../../components/BottomSheet'
import { ImageViewer } from '../../components/ImageViewer'
import { Ledger } from '../../components/Ledger'
import { formatNaira } from '../../core/money'
import { looksLikeThousands, timesThousand, totalsOf, type ConfirmedLine, type DraftLine } from '../../core/notebook'
import type { PageReadingView } from '../../lib/api'
import { EditLineSheet } from './EditLineSheet'

type Props = {
  reading: PageReadingView
  preview: string | null
  saving: boolean
  onSave: (lines: ConfirmedLine[]) => void
  onDiscard: () => void
  /** Goes up by one each time the back arrow above the panel is tapped: ask before dropping unsaved lines. */
  discardAsked?: number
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
export function ReviewPanel({ reading, preview, saving, onSave, onDiscard, discardAsked = 0 }: Props) {
  const [lines, setLines] = useState<DraftLine[]>(reading.drafts)
  const [editing, setEditing] = useState<{ line: DraftLine; isNew: boolean } | null>(null)
  const [added, setAdded] = useState(0)
  const [viewing, setViewing] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  // Only a tap after this panel opened counts, not one left over from an earlier page.
  const askedAtOpen = useRef(discardAsked)
  useEffect(() => {
    if (discardAsked !== askedAtOpen.current) setConfirmDiscard(true)
  }, [discardAsked])
  const [scaled, setScaled] = useState(false)

  const totals = totalsOf(lines)
  const pageSum = totals.salesKobo > 0 ? totals.salesKobo : totals.expensesKobo
  const written = scaled ? reading.writtenTotalsKobo.map((t) => t * 1000) : reading.writtenTotalsKobo
  const matches = written.length === 0 ? null : written.some((t) => Math.abs(t - pageSum) <= 100)
  const unsure = lines.filter((l) => l.confidence === 'unsure').length
  const notNaira = reading.currency !== 'NGN' && reading.currency !== 'unknown'
  const smallAmounts = !scaled && looksLikeThousands(lines)

  function save() {
    onSave(lines.map(({ key: _k, confidence: _c, note: _n, ...line }) => line))
  }

  let status: { text: string; tone: 'ok' | 'warn' | 'plain' }
  if (matches === true) status = { text: 'Matches the total on the page', tone: 'ok' }
  else if (matches === false) status = { text: `Page total says ${written.map(formatNaira).join(' or ')}`, tone: 'warn' }
  else if (unsure > 0) status = { text: unsure === 1 ? '1 line needs a look' : `${unsure} lines need a look`, tone: 'warn' }
  else status = { text: totals.salesKobo > 0 && totals.expensesKobo > 0 ? `Expenses ${formatNaira(totals.expensesKobo)}` : 'Total of these lines', tone: 'plain' }

  return (
    <section className={`nu-review${preview ? ' nu-review--photo' : ''} grid gap-4 pb-40`} aria-labelledby="review-title">
      {/* Desktop only (hidden on phones): the page stays in view beside the lines, so checking needs no zooming in and out. */}
      {preview && (
        <figure className="nu-desk nu-review__photo">
          <img src={preview} alt="The page you snapped" onClick={() => setViewing(true)} />
          <figcaption>Your page. Click to zoom.</figcaption>
        </figure>
      )}
      {/* Phones lay these out straight in the section (display: contents); a desktop puts them in a column. */}
      <div className="nu-review__main">
      <div>
        <h2 id="review-title" className="title-2 m-0">Check these lines</h2>
        <p className="small m-0 mt-1 text-text-muted">Tap a line to fix it. Nothing is saved until you tap Save.</p>
      </div>

      {preview && (
        <button type="button" className="nu-thumb" onClick={() => setViewing(true)}>
          <img src={preview} alt="" />
          <span>Compare with your page</span>
        </button>
      )}
      {reading.transcript && <p className="ink-note m-0 text-ink">“{reading.transcript}”</p>}

      {reading.pageType === 'not_a_ledger' && (
        <p className="nu-toast nu-toast--error m-0" role="alert">This doesn't look like a sales notebook. Add the lines yourself or try another page.</p>
      )}
      {notNaira && <p className="small m-0 text-pencil">This page looks like it is in {reading.currency}, not naira. Check the amounts.</p>}

      {smallAmounts && (
        <div className="grid gap-2 rounded-md p-4" style={{ border: '1.5px solid var(--pencil)' }} role="status">
          <p className="small m-0">
            These amounts look small. Was the page written in thousands, like <span className="text-ink">350.000</span> for ₦350,000?
          </p>
          <button
            type="button"
            className="nu-btn nu-btn--secondary justify-self-start"
            onClick={() => {
              setLines((all) => timesThousand(all))
              setScaled(true)
            }}
          >
            Multiply all by 1,000
          </button>
        </div>
      )}

      <Ledger lines={lines} onTap={(l) => setEditing({ line: l as DraftLine, isNew: false })} empty="No lines found. Add them below." />

      <button type="button" className="nu-btn nu-btn--quiet justify-self-start" onClick={() => setEditing({ line: blankLine(added, reading.pageDate), isNew: true })}>
        Add a line
      </button>
      </div>

      <div className="nu-actionbar">
        <div className="nu-actionbar__inner">
          <div className="nu-actionbar__status" role="status">
            <span style={{ color: status.tone === 'ok' ? 'var(--confirmed)' : status.tone === 'warn' ? 'var(--pencil)' : undefined }}>
              {status.tone === 'ok' ? '✓ ' : ''}
              {status.text}
            </span>
            <b>{formatNaira(pageSum)}</b>
          </div>
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <button type="button" className="nu-btn nu-btn--quiet px-3" disabled={saving} onClick={() => setConfirmDiscard(true)}>
              Discard
            </button>
            <button type="button" className="nu-btn nu-btn--primary" disabled={saving || lines.length === 0} onClick={save}>
              {saving ? 'Saving…' : `Save ${lines.length === 1 ? '1 line' : `${lines.length} lines`}`}
            </button>
          </div>
        </div>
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

      {confirmDiscard && (
        <BottomSheet title="Discard this page?" onClose={() => setConfirmDiscard(false)}>
          <p className="small m-0 text-text-muted">The lines above will not be saved. You can snap the page again.</p>
          <div className="nu-sheet__actions">
            <button type="button" className="nu-btn nu-btn--danger nu-btn--block" onClick={onDiscard}>Discard page</button>
            <button type="button" className="nu-btn nu-btn--quiet nu-btn--block" onClick={() => setConfirmDiscard(false)}>Keep checking</button>
          </div>
        </BottomSheet>
      )}

      {viewing && preview && <ImageViewer src={preview} onClose={() => setViewing(false)} />}
    </section>
  )
}
