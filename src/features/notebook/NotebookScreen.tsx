import { useCallback, useEffect, useState } from 'react'
import { BottomSheet } from '../../components/BottomSheet'
import type { ConfirmedLine } from '../../core/notebook'
import { formatNaira } from '../../core/money'
import { api, type NotebookView, type PageReadingView } from '../../lib/api'
import { compressImage, toWav16k } from '../../lib/media'
import { navigate } from '../../lib/router'
import { cachedView, cacheView, forgetNotebook, ownerKeyFor } from '../../lib/store'
import { useVoiceRecorder } from '../../lib/useVoiceRecorder'
import { CapturePreview, type Capture } from './CapturePreview'
import { PageCard } from './PageCard'
import { PageScreen } from './PageScreen'
import { ReviewPanel } from './ReviewPanel'

type Stage =
  | { kind: 'view' }
  | { kind: 'preview'; capture: Capture }
  | { kind: 'reading'; message: string }
  | { kind: 'review'; reading: PageReadingView; preview: string | null }

export default function NotebookScreen({ slug, pageId }: { slug: string; pageId?: string }) {
  const ownerKey = ownerKeyFor(slug)
  const [view, setView] = useState<NotebookView | null>(() => cachedView<NotebookView>(slug))
  const [loadError, setLoadError] = useState<string | null>(null)
  const [stage, setStage] = useState<Stage>({ kind: 'view' })
  const [sheet, setSheet] = useState<'add' | 'menu' | 'delete' | null>(null)
  const [deletingPage, setDeletingPage] = useState<{ id: string; number: number } | null>(null)
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    if (!ownerKey) return
    try {
      const fresh = await api.getNotebook(slug, ownerKey)
      setView(fresh)
      cacheView(slug, fresh)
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

  async function read(capture: Capture) {
    if (!ownerKey) return
    setToast(null)
    const preview = capture.kind === 'photo' ? capture.url : null
    setStage({ kind: 'reading', message: capture.kind === 'voice' ? 'Listening to your voice note…' : 'Reading your page…' })
    try {
      const reading = await api.readPage(slug, ownerKey, capture.file)
      if (capture.kind === 'voice') URL.revokeObjectURL(capture.url)
      setStage({ kind: 'review', reading, preview })
    } catch (err) {
      // Keep the photo on screen so the trader can try again without snapping it twice.
      setStage({ kind: 'preview', capture })
      setToast({ text: err instanceof Error ? err.message : String(err), error: true })
    }
  }

  function showPreview(capture: Capture) {
    setSheet(null)
    setToast(null)
    setStage({ kind: 'preview', capture })
  }

  function dropCapture() {
    if (stage.kind === 'preview') URL.revokeObjectURL(stage.capture.url)
    if (stage.kind === 'review' && stage.preview) URL.revokeObjectURL(stage.preview)
    setStage({ kind: 'view' })
  }

  /** Close the sheet and say what is happening before the phone does the slow work. */
  async function preparing(message: string) {
    setSheet(null)
    setToast(null)
    setStage({ kind: 'reading', message })
    await nextPaint()
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return
    await preparing('Getting your photo ready…')
    try {
      const small = await compressImage(file)
      showPreview({ kind: 'photo', file: small, url: URL.createObjectURL(small) })
    } catch {
      setStage({ kind: 'view' })
      setToast({ text: "This photo couldn't be prepared. Try another one.", error: true })
    }
  }

  async function onAudio(blob: Blob | undefined) {
    if (!blob) return
    await preparing('Getting your voice note ready…')
    try {
      const wav = await toWav16k(blob)
      showPreview({ kind: 'voice', file: wav, url: URL.createObjectURL(wav) })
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
      await load()
      dropCapture()
      setToast({ text: `Page saved. ${res.saved === 1 ? '1 line' : `${res.saved} lines`} added.` })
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

  async function removePage() {
    if (!ownerKey || !deletingPage) return
    try {
      await api.deletePage(slug, ownerKey, deletingPage.id)
      await load()
      navigate(`/n/${slug}`, { replace: true })
      setToast({ text: `Page ${deletingPage.number} deleted.` })
      setDeletingPage(null)
    } catch (err) {
      setDeletingPage(null)
      setToast({ text: err instanceof Error ? err.message : String(err), error: true })
    }
  }

  const pageIndex = view && pageId ? view.pages.findIndex((p) => p.id === pageId) : -1
  const openPage = (number: number) => view && navigate(`/n/${slug}/p/${view.pages[number - 1].id}`)

  useEffect(() => {
    // A page link for a page that no longer exists goes back to the notebook.
    if (view && pageId && pageIndex === -1) navigate(`/n/${slug}`, { replace: true })
  }, [view, pageId, pageIndex, slug])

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
      {stage.kind === 'view' && view && pageIndex >= 0 ? (
        <PageScreen
          page={view.pages[pageIndex]}
          number={pageIndex + 1}
          pageCount={view.pages.length}
          shopName={view.notebook.shopName}
          onBack={() => navigate(`/n/${slug}`)}
          onGo={(n) => {
            const target = view.pages[n - 1]
            if (target) navigate(`/n/${slug}/p/${target.id}`, { replace: true })
          }}
          onDelete={() => setDeletingPage({ id: view.pages[pageIndex].id, number: pageIndex + 1 })}
        />
      ) : (
        <header className="flex items-start justify-between gap-3 pt-6 pb-4">
          <div className="min-w-0">
            <button type="button" className="nu-btn nu-btn--quiet -ml-3" style={{ minHeight: 40 }} onClick={() => navigate('/')}>All notebooks</button>
            <h1 className="title-1 m-0 break-words text-text">{view?.notebook.shopName ?? ' '}</h1>
          </div>
          {view && stage.kind === 'view' && (
            <button type="button" className="nu-iconbtn mt-1" aria-label="Notebook options" onClick={() => setSheet('menu')}>⋯</button>
          )}
        </header>
      )}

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

      {stage.kind === 'preview' && (
        <CapturePreview
          capture={stage.capture}
          readsLeft={view?.readsLeftToday ?? 0}
          onChange={(capture) => setStage({ kind: 'preview', capture })}
          onRead={() => void read(stage.capture)}
          onRetake={() => {
            dropCapture()
            setSheet('add')
          }}
        />
      )}

      {stage.kind === 'review' && (
        <ReviewPanel
          reading={stage.reading}
          preview={stage.preview}
          saving={saving}
          onSave={(lines) => void save(lines)}
          onDiscard={dropCapture}
        />
      )}

      {stage.kind === 'view' && view && pageIndex < 0 && !pageId && (
        <>
          <section className="grid grid-cols-2 gap-3" aria-label="Totals so far">
            <Stat label="Sales" value={formatNaira(view.totals.salesKobo)} />
            <Stat label="Expenses" value={formatNaira(view.totals.expensesKobo)} />
          </section>

          <div className="mt-6 grid gap-2">
            <button type="button" className="nu-btn nu-btn--primary nu-btn--block" onClick={() => setSheet('add')} disabled={view.readsLeftToday === 0}>
              Add a page
            </button>
            {view.pages.length > 0 && (
              <button type="button" className="nu-btn nu-btn--unwrap nu-btn--block" onClick={() => navigate(`/n/${slug}/unwrap`)}>
                Unwrap my notebook
              </button>
            )}
            {view.pages.length > 0 && (
              <button type="button" className="nu-btn nu-btn--secondary nu-btn--block" onClick={() => navigate(`/n/${slug}/ask`)}>
                Ask your notebook
              </button>
            )}
            {view.readsLeftToday === 0 && (
              <p className="small m-0 text-center text-text-muted">Page reading is resting for today. Come back tomorrow to add more pages.</p>
            )}
          </div>

          {view.pages.length === 0 ? (
            <section className="nu-empty mt-4">
              <h2 className="nu-empty__title">Your notebook is empty</h2>
              <p className="nu-empty__text">Snap your first page or send a voice note. We'll read the lines for you to check.</p>
            </section>
          ) : (
            <section className="mt-8 grid gap-3" aria-labelledby="pages-title">
              <h2 id="pages-title" className="small m-0 font-semibold text-text-muted">
                {view.pages.length === 1 ? '1 page' : `${view.pages.length} pages`}, newest first
              </h2>
              {view.pages
                .map((page, i) => ({ page, number: i + 1 }))
                .reverse()
                .map(({ page, number }) => (
                  <PageCard key={page.id} page={page} number={number} onOpen={() => openPage(number)} />
                ))}
            </section>
          )}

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
            <button type="button" className="nu-btn nu-btn--secondary nu-btn--block" disabled={recorder.starting} onClick={() => void recorder.toggle()}>
              {recorder.starting ? 'Opening the microphone…' : recorder.recording ? 'Stop recording' : 'Record voice note'}
            </button>
            <label className="nu-btn nu-btn--quiet nu-btn--block">
              Upload a WhatsApp voice note
              <input type="file" accept="audio/*,.opus,.ogg,.m4a" className="sr-only" onChange={(e) => void onAudio(e.target.files?.[0])} />
            </label>
          </div>
        </BottomSheet>
      )}

      {sheet === 'menu' && view && (
        <BottomSheet title={view.notebook.shopName} onClose={() => setSheet(null)}>
          <p className="small m-0 text-text-muted">
            {view.pages.length === 1 ? '1 page' : `${view.pages.length} pages`}, kept on this phone only. Anyone with this phone can open it.
          </p>
          <div className="nu-sheet__actions">
            <button type="button" className="nu-btn nu-btn--danger nu-btn--block" onClick={() => setSheet('delete')}>Delete notebook</button>
            <button type="button" className="nu-btn nu-btn--quiet nu-btn--block" onClick={() => setSheet(null)}>Cancel</button>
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

      {deletingPage && (
        <BottomSheet title={`Delete page ${deletingPage.number}?`} onClose={() => setDeletingPage(null)}>
          <p className="small m-0 text-text-muted">Its lines come off your totals. You can snap the page again afterwards.</p>
          <div className="nu-sheet__actions">
            <button type="button" className="nu-btn nu-btn--danger nu-btn--block" onClick={() => void removePage()}>Delete page</button>
            <button type="button" className="nu-btn nu-btn--quiet nu-btn--block" onClick={() => setDeletingPage(null)}>Keep it</button>
          </div>
        </BottomSheet>
      )}

      {toast && (
        <div className={`fixed inset-x-4 z-50 mx-auto max-w-[calc(var(--column-max)-32px)] ${stage.kind === 'review' ? 'bottom-36' : 'bottom-4'}`}>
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

/** Wait until the browser has painted, so a status message shows before heavy work starts. */
function nextPaint(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
}
