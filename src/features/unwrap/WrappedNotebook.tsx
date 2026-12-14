import { useState } from 'react'

type Props = { shopName: string; year: string; onOpened: () => void; onTap?: () => void }

/** The one big moment: an exercise book tied with a gold ribbon. Tap it and the ribbon slides off and the cover opens. */
export function WrappedNotebook({ shopName, year, onOpened, onTap }: Props) {
  const [opening, setOpening] = useState(false)
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  function open() {
    if (opening) return
    setOpening(true)
    onTap?.()
    window.setTimeout(onOpened, reduced ? 50 : 1500)
  }

  return (
    <div className="nu-wrap">
      <button type="button" className={`nu-book ${opening ? 'is-opening' : ''}`} onClick={open} aria-label="Unwrap your notebook">
        <span className="nu-book__page" aria-hidden="true" />
        <span className="nu-book__cover" aria-hidden="true">
          <span className="nu-book__label">
            <span className="nu-book__field">Name: <b>{shopName}</b></span>
            <span className="nu-book__field">Subject: <b>Sales {year}</b></span>
          </span>
          <span className="nu-book__brand">Exercise book, 40 leaves</span>
        </span>
        <span className="nu-book__ribbon-v" aria-hidden="true" />
        <span className="nu-book__ribbon-h" aria-hidden="true" />
        <span className="nu-book__bow" aria-hidden="true"><i /><i /></span>
      </button>
      <button type="button" className="nu-btn nu-btn--unwrap mt-8" onClick={open} disabled={opening}>
        {opening ? 'Unwrapping…' : 'Tap to unwrap'}
      </button>
      {/* Desktop only (hidden on phones). */}
      <p className="nu-desk nu-wrap__hint">Click the book or press Enter. Turn your sound on.</p>
    </div>
  )
}
