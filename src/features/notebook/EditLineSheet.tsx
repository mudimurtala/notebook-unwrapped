import { useState, type FormEvent } from 'react'
import { BottomSheet } from '../../components/BottomSheet'
import type { DraftLine } from '../../core/notebook'
import { formatNaira, nairaToKobo } from '../../core/money'

type Props = {
  line: DraftLine
  isNew: boolean
  onSave: (line: DraftLine) => void
  onRemove: () => void
  onClose: () => void
}

/** Edit one line before saving: item, quantity, amount and whether it was a sale or an expense. */
export function EditLineSheet({ line, isNew, onSave, onRemove, onClose }: Props) {
  const [item, setItem] = useState(line.item)
  const [qty, setQty] = useState(line.qty === null ? '' : String(line.qty))
  const [amount, setAmount] = useState(line.amountKobo ? formatNaira(line.amountKobo).replace('₦', '') : '')
  const [kind, setKind] = useState(line.kind)
  const [error, setError] = useState<string | null>(null)

  function save(e: FormEvent) {
    e.preventDefault()
    if (!item.trim()) return setError('Write what was sold or bought.')
    let amountKobo: number
    try {
      amountKobo = nairaToKobo(amount)
    } catch {
      return setError('Write the amount in numbers, like 18000.')
    }
    let parsedQty: number | null = null
    if (qty.trim()) {
      parsedQty = qty.trim() === '1/2' ? 0.5 : Number(qty)
      if (!Number.isFinite(parsedQty) || parsedQty <= 0) return setError('Quantity must be a number, like 2 or 0.5.')
    }
    onSave({
      ...line,
      item: item.trim(),
      qty: parsedQty,
      amountKobo,
      unitPriceKobo: parsedQty && parsedQty === line.qty ? line.unitPriceKobo : null,
      kind,
      confidence: 'sure',
      note: null,
    })
  }

  return (
    <BottomSheet title={isNew ? 'Add a line' : 'Check this line'} onClose={onClose}>
      {line.note && !isNew && <p className="small m-0 text-pencil">{line.note}</p>}
      <form className="grid gap-4" onSubmit={save} noValidate>
        <label className="nu-field">
          <span className="nu-field__label">Item</span>
          <input className="nu-field__input" value={item} onChange={(e) => setItem(e.target.value)} maxLength={120} />
        </label>
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-3">
          <label className="nu-field">
            <span className="nu-field__label">Quantity</span>
            <input className="nu-field__input" value={qty} onChange={(e) => setQty(e.target.value)} inputMode="decimal" placeholder="Optional" />
          </label>
          <label className="nu-field">
            <span className="nu-field__label">Amount (₦)</span>
            <input className="nu-field__input" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="18000" />
          </label>
        </div>
        <div className="nu-toggle justify-self-start" role="group" aria-label="Sale or expense">
          <button type="button" aria-pressed={kind === 'sale'} onClick={() => setKind('sale')}>Sale</button>
          <button type="button" aria-pressed={kind === 'expense'} onClick={() => setKind('expense')}>Expense</button>
        </div>
        {error && <p className="small m-0 text-danger" role="alert">{error}</p>}
        <div className="nu-sheet__actions">
          <button type="submit" className="nu-btn nu-btn--primary nu-btn--block">{isNew ? 'Add line' : 'Save line'}</button>
          {!isNew && <button type="button" className="nu-btn nu-btn--danger nu-btn--block" onClick={onRemove}>Remove line</button>}
          <button type="button" className="nu-btn nu-btn--quiet nu-btn--block" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </BottomSheet>
  )
}
