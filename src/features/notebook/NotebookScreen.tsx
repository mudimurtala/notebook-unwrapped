import { useCallback, useEffect, useState } from 'react'
import { BottomSheet } from '../../components/BottomSheet'
import type { ConfirmedLine } from '../../core/notebook'
import { formatNaira } from '../../core/money'
import { api, type NotebookView, type PageReadingView } from '../../lib/api'
import { compressImage, toWav16k } from '../../lib/media'
import { navigate } from '../../lib/router'
import { forgetNotebook, ownerKeyFor } from '../../lib/store'
import { useVoiceRecorder } from '../../lib/useVoiceRecorder'
import { ReviewPanel } from './ReviewPanel'

type Stage =
  | { kind: 'view' }
  | { kind: 'reading'; message: string }
  | { kind: 'review'; reading: PageReadingView; preview: string | null }

export default function NotebookScreen({ slug }: { slug: string }) {
  const ownerKey = ownerKeyFor(slug)
  const [view, setView] = useState<NotebookView | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [stage, setStage] = useState<Stage>({ kind: 'view' })
  const [sheet, setSheet] = useState<'add' | 'delete' | null>(null)
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    if (!ownerKey) return
    try {
      setView(await api.getNotebook(slug, ownerKey))
      setLoadError(null)
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err))
    }
  }, [slug, ownerKey])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!toast || toast.error) return
    const t = window.setTimeout(() => setToast(null), 4000)
    return () => window.clearTimeout(t)
  }, [toast])

  async function read(file: File, preview: string | null) {
    if (!ownerKey) return
    setSheet(null)
    setToast(null)
    setStage({ kind: 'reading', message: file.type.startsWith('audio/') ? 'Listening to your voice note…' : 'Reading your page…' })
    try {
      const reading = await api.readPage(slug, ownerKey, file)
      setStage({ kind: 'review', reading, preview })
    } catch (err) {
      setStage({ kind: 'view' })
      setToast({ text: err instanceof Error ? err.message : String(err), error: true })
    }
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return
    try {
      const small = await compressImage(file)
      await read(small, URL.createObjectURL(small))
    } catch {
      setToast({ text: "This photo couldn't be prepared. Try another one.", error: true })
    }
  }

  async function onAudio(blob: Blob | undefined) {
    if (!blob) return
    try {
      await read(await toWav16k(blob), null)
    } catch {
      setStage({ kind: 'view' })
      setToast({ text: "This voice note couldn't be opened. Try recording again.", error: true })
    }
  }

  const recorder = useVoiceRecorder(
    (audio) => void onAudio(audio),
    (message) => setToast({ text: message, error: true }),
  )

  async function save(lines: ConfirmedLine[]) {
    if (!ownerKey || stage.kind !== 'review') return
    setSaving(true)
    try {
      const res = await api.saveLines(slug, ownerKey, stage.reading.pageId, lines)
      setStage({ kind: 'view' })
      setToast({ text: `Page saved. ${res.saved === 1 ? '1 line' : `${res.saved} lines`} added.` })
      await load()
    } catch (err) {
      setToast({ text: err instanceof Error ? err.message : String(err), error: true })
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!ownerKey) return
    try {
      await api.deleteNotebook(slug, ownerKey)
      forgetNotebook(slug)
      navigate('/')
    } catch (err) {
      setSheet(null)
      setToast({ text: err instanceof Error ? err.message : String(err), error: true })
    }
  }

  if (!ownerKey) {
    return (
      <Shell>
        <section className="nu-empty">
          <h1 className="nu-empty__title">This notebook is on another phone</h1>
          <p className="nu-empty__text">Only the phone that created a notebook can open it.</p>
          <button type="button" className="nu-btn nu-btn--primary" onClick={() => navigate('/')}>Start your own notebook</button>
        </section>
      </Shell>
    )
  }

  return (
    <Shell>
      <header className="flex items-start justify-between gap-3 pt-6 pb-4">
        <div className="min-w-0">
          <button type="button" className="nu-btn nu-btn--quiet -ml-3" style={{ minHeight: 40 }} onClick={() => navigate('/')}>All notebooks</button>
          <h1 className="title-1 m-0 break-words text-text">{view?.notebook.shopName ?? ' '}</h1>
        </div>
      </header>

      {loadError && (
        <div className="nu-toast nu-toast--error mb-4" role="alert">
          {loadError}
          <button type="button" onClick={() => void load()}>Retry</button>
        </div>
      )}

      {stage.kind === 'reading' && (
        <section className="grid gap-4 py-6" role="status" aria-live="polite">
          <p className="body m-0">{stage.message}</p>
          <div className="nu-skeleton"><span style={{ width: '82%' }} /><span style={{ width: '64%' }} /><span style={{ width: '74%' }} /><span style={{ width: '58%' }} /></div>
        </section>
      )}

      {stage.kind === 'review' && (
        <ReviewPanel
          reading={stage.reading}
          preview={stage.preview}
          saving={saving}
          onSave={(lines) => void save(lines)}
          onDiscard={() => setStage({ kind: 'view' })}
        />
      )}

      {stage.kind === 'view' && view && (
        <>
          <section className="grid grid-cols-2 gap-3" aria-label="Totals so far">
            <Stat label="Sales" value={formatNaira(view.totals.salesKobo)} />
            <Stat label="Expenses" value={formatNaira(view.totals.expensesKobo)} />
          </section>

          <div className="mt-6 grid gap-2">
            <button type="button" className="nu-btn nu-btn--primary nu-btn--block" onClick={() => setSheet('add')} disabled={view.readsLeftToday === 0}>
              Add a page
            </button>
            {view.readsLeftToday <= 5 && (
              <p className="small m-0 text-center text-text-muted">
                {view.readsLeftToday === 0 ? "Today's free reading limit is reached. Try again tomorrow." : `${view.readsLeftToday} free reads left today.`}
              </p>
            )}
          </div>

          {view.pages.length === 0 ? (
            <section className="nu-empty mt-4">
              <h2 className="nu-empty__title">Your notebook is empty</h2>
              <p className="nu-empty__text">Snap your first page or send a voice note. We'll read the lines for you to check.</p>
            </section>
          ) : (
            <section className="mt-8 grid gap-6" aria-label="Saved pages">
              {view.pages.map((page, i) => (
                <article key={page.id} className="nu-page" style={{ minHeight: 0 }} aria-label={`Page ${i + 1}`}>
                  <div className="nu-page__head">
                    <span>Page {i + 1}, {page.source === 'voice' ? 'voice note' : 'photo'}</span>
                    <span>{page.lines.length === 1 ? '1 line' : `${page.lines.length} lines`}</span>
                  </div>
                  {page.lines.map((l) => (
                    <div key={l.id} className="nu-entry nu-entry--sure" style={{ cursor: 'default' }}>
                      <span className="nu-entry__item">{l.qty !== null ? `${l.item} ×${l.qty}${l.unit ? ` ${l.unit}` : ''}` : l.item}</span>
                      <span className="nu-entry__amount">{formatNaira(l.amountKobo)}</span>
                      <span className="nu-entry__mark">{l.kind === 'sale' ? 'Sale' : 'Expense'}</span>
                    </div>
                  ))}
                </article>
              ))}
            </section>
          )}

          <button type="button" className="nu-btn nu-btn--quiet mt-10" onClick={() => setSheet('delete')}>Delete this notebook</button>
        </>
      )}

      {sheet === 'add' && (
        <BottomSheet title="Add a page" onClose={() => setSheet(null)}>
          <p className="small m-0 text-text-muted">Photos and voice notes are read, then deleted. Only the lines you confirm are kept.</p>
          <div className="nu-sheet__actions">
            <label className="nu-btn nu-btn--primary nu-btn--block">
              Snap a page
              <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => void onPhoto(e.target.files?.[0])} />
            </label>
            <label className="nu-btn nu-btn--secondary nu-btn--block">
              Choose a photo
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => void onPhoto(e.target.files?.[0])} />
            </label>
            <button type="button" className="nu-btn nu-btn--secondary nu-btn--block" onClick={() => void recorder.toggle()}>
              {recorder.recording ? 'Stop and read voice note' : 'Record voice note'}
            </button>
            <label className="nu-btn nu-btn--quiet nu-btn--block">
              Upload a WhatsApp voice note
              <input type="file" accept="audio/*,.opus,.ogg,.m4a" className="sr-only" onChange={(e) => void onAudio(e.target.files?.[0])} />
            </label>
          </div>
        </BottomSheet>
      )}

      {sheet === 'delete' && (
        <BottomSheet title="Delete this notebook?" onClose={() => setSheet(null)}>
          <p className="small m-0 text-text-muted">All pages and lines will be removed for good. This cannot be undone.</p>
          <div className="nu-sheet__actions">
            <button type="button" className="nu-btn nu-btn--danger nu-btn--block" onClick={() => void remove()}>Delete notebook</button>
            <button type="button" className="nu-btn nu-btn--quiet nu-btn--block" onClick={() => setSheet(null)}>Keep it</button>
          </div>
        </BottomSheet>
      )}

      {toast && (
        <div className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-[calc(var(--column-max)-32px)]">
          <div className={`nu-toast ${toast.error ? 'nu-toast--error' : ''}`} role={toast.error ? 'alert' : 'status'}>
            {toast.text}
            <button type="button" onClick={() => setToast(null)}>Close</button>
          </div>
        </div>
      )}
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto min-h-dvh max-w-[var(--column-max)] bg-paper px-4 pb-16">{children}</main>
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-paper-raised p-4" style={{ boxShadow: 'var(--shadow-page)' }}>
      <div className="small text-text-muted">{label}</div>
      <div className="nu-ink" style={{ fontSize: 26, lineHeight: '32px', fontWeight: 700 }}>{value}</div>
    </div>
  )
}
