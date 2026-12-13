import { useState } from 'react'
import { ImageViewer } from '../../components/ImageViewer'
import { rotateImage } from '../../lib/media'

export type Capture = { kind: 'photo' | 'voice'; file: File; url: string }

type Props = {
  capture: Capture
  readsLeft: number
  onChange: (capture: Capture) => void
  onRead: () => void
  onRetake: () => void
}

/** A pause between the camera and the AI: the trader checks, turns or zooms the photo (or replays the voice note) first. */
export function CapturePreview({ capture, readsLeft, onChange, onRead, onRetake }: Props) {
  const [viewing, setViewing] = useState(false)
  const [turning, setTurning] = useState(false)
  const photo = capture.kind === 'photo'

  async function turn(quarterTurns: number) {
    setTurning(true)
    try {
      const file = await rotateImage(capture.file, quarterTurns)
      URL.revokeObjectURL(capture.url)
      onChange({ ...capture, file, url: URL.createObjectURL(file) })
    } finally {
      setTurning(false)
    }
  }

  return (
    <section className="grid gap-4" aria-labelledby="preview-title">
      <div>
        <h2 id="preview-title" className="title-2 m-0">{photo ? 'Check your photo' : 'Check your voice note'}</h2>
        <p className="small m-0 mt-1 text-text-muted">
          {photo ? 'Every line and amount should be clear. Tap the photo to zoom.' : 'Play it back to be sure it recorded well.'}
        </p>
      </div>

      {photo ? (
        <>
          <div className="nu-preview">
            <img src={capture.url} alt="The page you snapped" onClick={() => setViewing(true)} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" className="nu-btn nu-btn--secondary whitespace-nowrap px-2" disabled={turning} onClick={() => void turn(-1)} aria-label="Turn left">
              ↺ Left
            </button>
            <button type="button" className="nu-btn nu-btn--secondary whitespace-nowrap px-2" onClick={() => setViewing(true)}>Zoom</button>
            <button type="button" className="nu-btn nu-btn--secondary whitespace-nowrap px-2" disabled={turning} onClick={() => void turn(1)} aria-label="Turn right">
              Right ↻
            </button>
          </div>
        </>
      ) : (
        <audio controls src={capture.url} className="w-full" />
      )}

      <div className="grid gap-2">
        <button type="button" className="nu-btn nu-btn--primary nu-btn--block" disabled={turning || readsLeft === 0} onClick={onRead}>
          {photo ? 'Read this page' : 'Read this voice note'}
        </button>
        <button type="button" className="nu-btn nu-btn--quiet nu-btn--block" onClick={onRetake}>
          {photo ? 'Retake or choose another' : 'Record again'}
        </button>
        <p className="small m-0 text-center text-text-muted">
          {readsLeft === 0 ? "Today's free reading limit is reached. Try again tomorrow." : `Uses 1 of your ${readsLeft} free reads left today.`}
        </p>
      </div>

      {viewing && <ImageViewer src={capture.url} onClose={() => setViewing(false)} />}
    </section>
  )
}
