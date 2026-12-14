import { useEffect, useRef, type ReactNode } from 'react'

/** Choices and edits slide up from the thumb (design system: BottomSheet). Escape or the scrim closes it. */
export function BottomSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    // Keep focus where a field inside the sheet put it (autoFocus); otherwise move it into the sheet.
    if (!panel.current?.contains(document.activeElement)) panel.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      previous?.focus()
    }
  }, [onClose])

  return (
    <div className="fixed inset-0 z-40">
      <div className="nu-scrim" onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        tabIndex={-1}
        className="nu-sheet mx-auto max-h-[90dvh] max-w-[var(--column-max)] overflow-y-auto outline-none"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <span className="nu-sheet__grip" aria-hidden="true" />
        {/* Desktop only: a dialog needs a visible way out (phones swipe or tap the scrim). */}
        <button type="button" className="nu-desk nu-iconbtn nu-sheet__close" aria-label="Close" onClick={onClose}>×</button>
        <h2 className="title-2 m-0">{title}</h2>
        {children}
      </div>
    </div>
  )
}
