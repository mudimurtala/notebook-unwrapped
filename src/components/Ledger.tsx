import { formatNaira } from '../core/money'

export type LedgerLine = {
  key: string
  item: string
  qty: number | null
  unit: string | null
  amountKobo: number
  kind: 'sale' | 'expense'
  confidence?: 'sure' | 'unsure'
  note?: string | null
}

type Props = { lines: LedgerLine[]; onTap?: (line: LedgerLine) => void; empty?: string; sticky?: boolean }

const qtyText = (l: LedgerLine) => (l.qty === null ? '' : `×${l.qty}${l.unit ? ` ${l.unit}` : ''}`)

/** Lines as they sit in the notebook: one ruled line each, grouped under Sales and Expenses with a subtotal. */
export function Ledger({ lines, onTap, empty = 'No lines yet.', sticky = false }: Props) {
  if (lines.length === 0) {
    return (
      <div className="nu-ledger">
        <p className="nu-ledger__empty m-0">{empty}</p>
      </div>
    )
  }
  const groups = (['sale', 'expense'] as const)
    .map((kind) => ({ kind, lines: lines.filter((l) => l.kind === kind) }))
    .filter((g) => g.lines.length > 0)

  return (
    <div className={`nu-ledger${sticky ? ' nu-ledger--sticky' : ''}`}>
      {groups.map((g) => (
        <div key={g.kind} role="group" aria-label={g.kind === 'sale' ? 'Sales' : 'Expenses'}>
          <div className="nu-ledger__group">
            <span>
              {g.kind === 'sale' ? 'Sales' : 'Expenses'}, {g.lines.length === 1 ? '1 line' : `${g.lines.length} lines`}
            </span>
            <b>{formatNaira(g.lines.reduce((s, l) => s + l.amountKobo, 0))}</b>
          </div>
          {g.lines.map((l) => {
            const unsure = l.confidence === 'unsure'
            const label = `${l.item} ${qtyText(l)}, ${formatNaira(l.amountKobo)}${unsure ? `, check this line${l.note ? `: ${l.note}` : ''}` : ''}`
            const content = (
              <>
                {unsure && <span className="nu-entry__flag" aria-hidden="true">?</span>}
                <span className="nu-entry__item">
                  {l.item} {l.qty !== null && <span className="nu-entry__qty">{qtyText(l)}</span>}
                </span>
                <span className="nu-entry__amount">{formatNaira(l.amountKobo)}</span>
              </>
            )
            const cls = `nu-entry ${unsure ? 'nu-entry--unsure' : 'nu-entry--sure'}`
            return onTap ? (
              <button key={l.key} type="button" className={cls} aria-label={label} onClick={() => onTap(l)}>
                {content}
              </button>
            ) : (
              <div key={l.key} className={cls} style={{ cursor: 'default' }} aria-label={label} role="listitem">
                {content}
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}
