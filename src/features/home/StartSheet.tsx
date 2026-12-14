import { useState, type FormEvent } from 'react'
import { BottomSheet } from '../../components/BottomSheet'
import type { StoryLanguage } from '../../core/notebook'
import { api } from '../../lib/api'
import { navigate } from '../../lib/router'
import { cacheView, saveNotebook } from '../../lib/store'

/** Start a notebook: the shop name is written on an exercise book label, then the story language is chosen. */
export function StartSheet({ onClose }: { onClose: () => void }) {
  const [shopName, setShopName] = useState('')
  const [language, setLanguage] = useState<StoryLanguage>('pidgin')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function create(e: FormEvent) {
    e.preventDefault()
    if (busy || shopName.trim().length < 2) return
    setBusy(true)
    setError(null)
    try {
      const nb = await api.createNotebook(shopName, language)
      saveNotebook({ slug: nb.slug, shopName: nb.shopName, ownerKey: nb.ownerKey, createdAt: new Date().toISOString() })
      // A new notebook is empty: show it straight away instead of waiting for the first fetch.
      cacheView(nb.slug, { notebook: { slug: nb.slug, shopName: nb.shopName, language, isPublic: false }, pages: [], totals: { salesKobo: 0, expensesKobo: 0, lines: 0 }, readsLeftToday: 1 })
      navigate(`/n/${nb.slug}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setBusy(false)
    }
  }

  return (
    <BottomSheet title="Start your notebook" onClose={onClose}>
      <form className="grid gap-4" onSubmit={create}>
        <p className="small m-0 -mt-2 text-text-muted">Write the shop name the way it is on your signboard.</p>
        <label className="nu-namelabel">
          <span className="nu-namelabel__tag" aria-hidden="true">NAME</span>
          <span className="nu-namelabel__k">Shop name</span>
          <input
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
            placeholder="e.g. Babatunde Spare Parts"
            autoComplete="organization"
            maxLength={60}
            required
            minLength={2}
            autoFocus
          />
        </label>
        <div className="grid gap-2">
          <span className="nu-field__label">Story language</span>
          <div className="nu-langcards" role="group" aria-label="Story language">
            <button type="button" className="nu-langcard" aria-pressed={language === 'pidgin'} onClick={() => setLanguage('pidgin')}>
              Pidgin<b>"Market hot!"</b>
            </button>
            <button type="button" className="nu-langcard" aria-pressed={language === 'english'} onClick={() => setLanguage('english')}>
              English<b>"Busy day!"</b>
            </button>
          </div>
        </div>
        {error && <p className="small m-0 text-danger" role="alert">{error}</p>}
        <button type="submit" className="nu-btn nu-btn--unwrap nu-btn--block" disabled={busy || shopName.trim().length < 2}>
          {busy ? 'Opening…' : 'Open my notebook'}
        </button>
        <p className="small m-0 text-center text-text-muted">No sign up. This phone keeps the key to your notebook.</p>
      </form>
    </BottomSheet>
  )
}
