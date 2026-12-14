import { useState, type FormEvent } from 'react'
import type { StoryLanguage } from '../../core/notebook'
import { api } from '../../lib/api'
import { navigate } from '../../lib/router'
import { saveNotebook, savedNotebooks } from '../../lib/store'

export default function HomeScreen() {
  const [shopName, setShopName] = useState('')
  const [language, setLanguage] = useState<StoryLanguage>('pidgin')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const mine = savedNotebooks()

  async function create(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const nb = await api.createNotebook(shopName, language)
      saveNotebook({ slug: nb.slug, shopName: nb.shopName, ownerKey: nb.ownerKey, createdAt: new Date().toISOString() })
      navigate(`/n/${nb.slug}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto min-h-dvh max-w-[var(--column-max)] bg-paper px-4 pb-12">
      <header className="pt-12 pb-8">
        <h1 className="title-1 m-0 text-text">Notebook Unwrapped</h1>
        <p className="body m-0 mt-2 text-text-muted">Snap your sales notebook. Get your year unwrapped.</p>
      </header>

      <section className="nu-sample mb-8" aria-labelledby="sample-title">
        <div className="min-w-0">
          <h2 id="sample-title" className="nu-sample__title">See it first</h2>
          <p className="nu-sample__text">Unwrap Mama Bisi's sample notebook. No photo needed.</p>
          <button type="button" className="nu-sample__link" onClick={() => navigate('/sample/ask')}>Or ask it a question</button>
        </div>
        <button type="button" className="nu-btn nu-btn--unwrap" onClick={() => navigate('/sample')}>Unwrap</button>
      </section>

      {mine.length > 0 && (
        <section className="mb-8 grid gap-3" aria-labelledby="mine-title">
          <h2 id="mine-title" className="title-2 m-0">Your notebooks</h2>
          {mine.map((n) => (
            <button key={n.slug} type="button" className="nu-page text-left" style={{ minHeight: 0, padding: '16px 16px 16px 52px', backgroundImage: 'none' }} onClick={() => navigate(`/n/${n.slug}`)}>
              <span className="nu-ink block" style={{ fontSize: 22, lineHeight: '28px' }}>{n.shopName}</span>
              <span className="small text-text-muted">Open notebook</span>
            </button>
          ))}
        </section>
      )}

      <form className="nu-page grid gap-6" style={{ minHeight: 0 }} onSubmit={create} aria-labelledby="new-title">
        <h2 id="new-title" className="title-2 m-0">{mine.length ? 'Start another notebook' : 'Start your notebook'}</h2>
        <label className="nu-field">
          <span className="nu-field__label">Shop name</span>
          <input
            className="nu-field__input"
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
            placeholder="Baba Tunde Spare Parts"
            autoComplete="organization"
            maxLength={60}
            required
            minLength={2}
          />
          <span className="nu-field__help">This shows on your story and share card.</span>
        </label>
        <div className="grid gap-2">
          <span className="nu-field__label">Story language</span>
          <div className="nu-toggle justify-self-start" role="group" aria-label="Story language">
            <button type="button" aria-pressed={language === 'pidgin'} onClick={() => setLanguage('pidgin')}>Pidgin</button>
            <button type="button" aria-pressed={language === 'english'} onClick={() => setLanguage('english')}>English</button>
          </div>
        </div>
        {error && <p className="small m-0 text-danger" role="alert">{error}</p>}
        <button type="submit" className="nu-btn nu-btn--primary nu-btn--block" disabled={busy || shopName.trim().length < 2}>
          {busy ? 'Creating…' : 'Create notebook'}
        </button>
        <p className="small m-0 text-text-muted">No sign up. This phone keeps the key to your notebook.</p>
      </form>
    </main>
  )
}
