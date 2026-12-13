import { useEffect, useState } from 'react'

/** Full screen photo with zoom, so a trader can check small figures before or after a read. */
export function ImageViewer({ src, onClose }: { src: string; onClose: () => void }) {
  const [zoom, setZoom] = useState(1)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  const next = zoom >= 3 ? 1 : zoom + 1
  return (
    <div className="nu-viewer" role="dialog" aria-modal="true" aria-label="Your page">
      <div className="nu-viewer__stage">
        <img
          src={src}
          alt="Your page"
          style={{ width: `${zoom * 100}%`, maxHeight: zoom === 1 ? '100%' : 'none', objectFit: 'contain' }}
          onDoubleClick={() => setZoom(next)}
        />
      </div>
      <div className="nu-viewer__bar">
        <button type="button" onClick={() => setZoom(next)}>{zoom >= 3 ? 'Fit to screen' : `Zoom ${next}×`}</button>
        <button type="button" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}
