import LabPage from './features/lab/LabPage'

export default function App() {
  if (window.location.pathname.startsWith('/lab')) return <LabPage />

  return (
    <main className="mx-auto min-h-dvh max-w-[var(--column-max)] bg-paper">
      <header className="flex items-center justify-between px-4 pt-12 pb-6">
        <h1 className="title-1 m-0 text-text">Notebook Unwrapped</h1>
      </header>
      <section className="nu-empty" aria-labelledby="empty-title">
        <h2 id="empty-title" className="nu-empty__title">Your notebook is empty</h2>
        <p className="nu-empty__text">
          Snap your first page or send a voice note. We'll read the lines for you to check.
        </p>
        <button type="button" className="nu-btn nu-btn--primary">Snap a page</button>
      </section>
    </main>
  )
}
