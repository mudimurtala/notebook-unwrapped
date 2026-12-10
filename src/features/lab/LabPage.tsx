import { useRef, useState } from 'react'
import { AI_MODELS } from '../../core/ai-models'
import type { CheckedReading } from '../../core/extract/check'
import { formatNaira } from '../../core/money'
import { compressImage, toWav16k } from '../../lib/media'

type LabResult = CheckedReading & {
  model: string
  source: 'photo' | 'voice'
  ms: number
  usage: { input: number | null; output: number | null; thinking: number | null }
  estCredits: number | null
}

type Status = { kind: 'idle' } | { kind: 'busy'; message: string } | { kind: 'error'; message: string }

const money = (kobo: number | null) => (kobo === null ? '' : formatNaira(kobo))

export default function LabPage() {
  const [model, setModel] = useState<string>(AI_MODELS.main)
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [preview, setPreview] = useState<string | null>(null)
  const [result, setResult] = useState<LabResult | null>(null)
  const [recording, setRecording] = useState(false)
  const [showJson, setShowJson] = useState(false)
  const recorder = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])

  async function send(file: File) {
    setResult(null)
    setStatus({ kind: 'busy', message: 'Reading…' })
    const body = new FormData()
    body.append('file', file)
    body.append('model', model)
    try {
      const res = await fetch('/api/lab/read', { method: 'POST', body })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`)
      setResult(data as LabResult)
      setStatus({ kind: 'idle' })
    } catch (err) {
      setStatus({ kind: 'error', message: err instanceof Error ? err.message : String(err) })
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return
    try {
      if (file.type.startsWith('image/')) {
        setStatus({ kind: 'busy', message: 'Preparing photo…' })
        const small = await compressImage(file)
        setPreview(URL.createObjectURL(small))
        await send(small)
      } else {
        setStatus({ kind: 'busy', message: 'Preparing voice note…' })
        setPreview(null)
        await send(await toWav16k(file))
      }
    } catch (err) {
      setStatus({ kind: 'error', message: err instanceof Error ? err.message : String(err) })
    }
  }

  async function toggleRecording() {
    if (recording && recorder.current) {
      recorder.current.stop()
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const rec = new MediaRecorder(stream)
      chunks.current = []
      rec.ondataavailable = (e) => chunks.current.push(e.data)
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop())
        setRecording(false)
        setPreview(null)
        setStatus({ kind: 'busy', message: 'Preparing voice note…' })
        try {
          await send(await toWav16k(new Blob(chunks.current, { type: rec.mimeType })))
        } catch (err) {
          setStatus({ kind: 'error', message: err instanceof Error ? err.message : String(err) })
        }
      }
      recorder.current = rec
      rec.start()
      setRecording(true)
    } catch {
      setStatus({ kind: 'error', message: 'Allow the microphone to record a voice note.' })
    }
  }

  const busy = status.kind === 'busy'

  return (
    <main className="mx-auto min-h-dvh max-w-[var(--column-max)] bg-paper px-4 pb-12">
      <header className="pt-12 pb-6">
        <h1 className="title-1 m-0 text-text">Reading lab</h1>
        <p className="small m-0 mt-2 text-text-muted">
          Test how the AI reads a notebook page or voice note. Preview only; nothing is saved.
        </p>
      </header>

      <section className="grid gap-3" aria-label="Add a page">
        <div className="nu-toggle" role="group" aria-label="Model">
          {[AI_MODELS.main, AI_MODELS.strong].map((m) => (
            <button key={m} type="button" aria-pressed={model === m} onClick={() => setModel(m)}>
              {m === AI_MODELS.main ? 'Flash Lite (default)' : 'Flash (6x cost)'}
            </button>
          ))}
        </div>
        <label className="nu-btn nu-btn--primary nu-btn--block">
          Snap or choose a photo
          <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        <button type="button" className="nu-btn nu-btn--secondary nu-btn--block" disabled={busy && !recording} onClick={toggleRecording}>
          {recording ? 'Stop and read voice note' : 'Record voice note'}
        </button>
        <label className="nu-btn nu-btn--quiet nu-btn--block">
          Upload a voice note file
          <input type="file" accept="audio/*,.opus,.ogg,.m4a" className="sr-only" disabled={busy} onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
      </section>

      {status.kind === 'busy' && (
        <p className="body mt-6 text-text-muted" role="status">{status.message}</p>
      )}
      {status.kind === 'error' && (
        <div className="nu-toast nu-toast--error mt-6" role="alert">{status.message}</div>
      )}

      {preview && <img src={preview} alt="Page sent for reading" className="mt-6 w-full rounded-md" />}

      {result && (
        <section className="mt-6 grid gap-4" aria-label="What the AI read">
          <div className="small text-text-muted">
            {result.model} · {(result.ms / 1000).toFixed(1)}s · tokens in {result.usage.input ?? '?'}, out {result.usage.output ?? '?'}
            {result.usage.thinking ? `, thinking ${result.usage.thinking}` : ''}
            {result.estCredits !== null ? ` · about ${result.estCredits.toFixed(2)} credits` : ''}
          </div>
          <p className="body m-0">
            <strong>{result.reading.pageType.replace('_', ' ')}</strong> in {result.reading.currency}
            {result.reading.pageDate ? `, dated ${result.reading.pageDate}` : ''}. {result.reading.summary}
          </p>
          {result.reading.transcript && <p className="ink-note m-0 text-ink">“{result.reading.transcript}”</p>}

          <div className="nu-page" style={{ paddingTop: 20, backgroundPosition: '0 20px', minHeight: 0 }}>
            {result.lines.map((l, i) => (
              <div key={i} className={`nu-entry ${l.confidence === 'unsure' ? 'nu-entry--unsure' : 'nu-entry--sure'}`}>
                <span className="nu-entry__item" style={l.counts ? undefined : { opacity: 0.55 }}>
                  {l.qty !== null ? `${l.item} x${l.qty}${l.unit ? ` ${l.unit}` : ''}` : l.item}
                </span>
                <span className="nu-entry__amount">{money(l.amountKobo)}</span>
                <span className="nu-entry__mark">
                  {l.kind}
                  {l.crossedOut ? ', crossed out' : ''}
                  {l.confidence === 'unsure' ? `, check: ${[l.note, ...l.flags].filter(Boolean).join('; ')}` : ''}
                </span>
              </div>
            ))}
          </div>

          <dl className="body m-0 grid grid-cols-[1fr_auto] gap-x-4">
            <dt>Sales counted</dt><dd className="m-0 text-right">{formatNaira(result.salesKobo)}</dd>
            <dt>Expenses counted</dt><dd className="m-0 text-right">{formatNaira(result.expensesKobo)}</dd>
            <dt>Totals written on page</dt>
            <dd className="m-0 text-right">
              {result.writtenTotalsKobo.length ? result.writtenTotalsKobo.map((t) => formatNaira(t)).join(', ') : 'none'}
            </dd>
            <dt>Total matches</dt>
            <dd className="m-0 text-right">{result.totalMatches === null ? 'no total' : result.totalMatches ? 'yes' : 'no'}</dd>
            <dt>Lines to check</dt><dd className="m-0 text-right">{result.unsureCount}</dd>
          </dl>

          <button type="button" className="nu-btn nu-btn--quiet" onClick={() => setShowJson((v) => !v)}>
            {showJson ? 'Hide raw JSON' : 'Show raw JSON'}
          </button>
          {showJson && (
            <pre className="small overflow-x-auto rounded-md bg-paper-raised p-3">{JSON.stringify(result, null, 2)}</pre>
          )}
        </section>
      )}
    </main>
  )
}
