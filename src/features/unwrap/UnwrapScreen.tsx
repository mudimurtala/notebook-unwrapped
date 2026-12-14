import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Facts } from '../../core/unwrap/facts'
import type { Language, Story } from '../../core/unwrap/story'
import { api, type UnwrapView } from '../../lib/api'
import { navigate } from '../../lib/router'
import { ownerKeyFor, savedNotebooks } from '../../lib/store'
import { StorySound } from './sound'
import { StoryViewer } from './StoryViewer'
import { WrappedNotebook } from './WrappedNotebook'

type Sample = { shopName: string; facts: Facts; stories: Record<Language, Story> }

type Props = { slug: string } | { sample: true }

/**
 * The year in review. A real notebook asks the API (SQL facts, model words, cached). The sample notebook loads a
 * ready-made file, so judges and visitors can try the whole thing without spending a single AI credit.
 */
export default function UnwrapScreen(props: Props) {
  const isSample = 'sample' in props
  const slug = isSample ? null : props.slug
  const ownerKey = slug ? ownerKeyFor(slug) : null
  const [language, setLanguage] = useState<Language>('pidgin')
  const [views, setViews] = useState<Partial<Record<Language, UnwrapView>>>({})
  const [sample, setSample] = useState<Sample | null>(null)
  const [error, setError] = useState<{ text: string; empty?: boolean } | null>(null)
  const [opened, setOpened] = useState(false)
  const [switching, setSwitching] = useState(false)
  const [sound] = useState(() => new StorySound())
  const [year] = useState(() => String(new Date().getFullYear()))

  // On a desktop the story card is drawn at one size and scaled to fit the window (see desktop.css).
  const stage = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const el = stage.current
    if (!el) return
    const fit = () => {
      const css = getComputedStyle(el)
      const w = Number.parseFloat(css.getPropertyValue('--story-w')) || 400
      const h = Number.parseFloat(css.getPropertyValue('--story-h')) || 720
      // Room for the keys hint under the card and the arrows beside it; never more than a little larger.
      const scale = Math.min(1.2, (window.innerHeight - 88) / h, (window.innerWidth - 240) / w)
      el.style.setProperty('--story-scale', String(Math.max(0.5, scale)))
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  })

  // Sound stops when the unwrap closes.
  useEffect(() => () => sound.stop(), [sound])

  /** Without a language the server uses the one chosen when the notebook was made. */
  async function load(lang?: Language) {
    if (isSample) {
      const res = await fetch('/sample/notebook.json')
      if (!res.ok) throw new Error('The sample notebook could not load. Check your data and try again.')
      setSample((await res.json()) as Sample)
      return
    }
    if (!slug || !ownerKey) return
    const view = await api.unwrap(slug, ownerKey, lang)
    setViews((v) => ({ ...v, [view.story.language]: view }))
    if (!lang) setLanguage(view.story.language)
  }

  useEffect(() => {
    // Start counting while the trader looks at the wrapped notebook, so the story is ready when it opens.
    load().catch((err: unknown) => {
      const e = err as { message?: string; code?: string }
      setError({ text: e.message ?? String(err), empty: e.code === 'empty' })
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function changeLanguage(lang: Language) {
    if (lang === language) return
    if (isSample || views[lang]) return setLanguage(lang)
    setSwitching(true)
    try {
      await load(lang)
      setLanguage(lang)
    } catch (err) {
      setError({ text: err instanceof Error ? err.message : String(err) })
    } finally {
      setSwitching(false)
    }
  }

  const back = () => navigate(slug ? `/n/${slug}` : '/')
  const current = isSample
    ? sample && { facts: sample.facts, story: sample.stories[language] }
    : views[language] && { facts: views[language].facts, story: views[language].story }
  const shopName = current?.facts.shopName ?? (isSample ? 'Mama Bisi Provisions' : (savedNotebooks().find((n) => n.slug === slug)?.shopName ?? 'My shop'))

  if (!isSample && !ownerKey) {
    return (
      <main className="nu-unwrap" ref={stage}>
        <section className="nu-unwrap__message">
          <h1 className="title-1 m-0">This notebook is on another phone</h1>
          <button type="button" className="nu-btn nu-btn--unwrap" onClick={() => navigate('/sample')}>Try the sample notebook</button>
        </section>
      </main>
    )
  }

  return (
    <main className="nu-unwrap" ref={stage}>
      {error && (
        <section className="nu-unwrap__message" role="alert">
          <h1 className="title-2 m-0">{error.empty ? 'Nothing to unwrap yet' : 'The unwrap did not load'}</h1>
          <p className="m-0">{error.empty ? 'Save at least one page, then come back to unwrap your notebook.' : error.text}</p>
          <button type="button" className="nu-btn nu-btn--unwrap" onClick={back}>{error.empty ? 'Add a page' : 'Back'}</button>
        </section>
      )}

      {!error && !opened && (
        <>
          <button type="button" className="nu-iconbtn nu-iconbtn--on-cover nu-unwrap__close" aria-label="Close" onClick={back}>×</button>
          {isSample && <p className="nu-unwrap__sample">Sample notebook</p>}
          <WrappedNotebook shopName={shopName} year={year} onOpened={() => setOpened(true)} onTap={() => sound.start()} />
        </>
      )}

      {!error && opened && !current && (
        <section className="nu-unwrap__message" role="status" aria-live="polite">
          <p className="nu-story__headline m-0">{language === 'pidgin' ? 'We dey count your naira…' : 'Counting your naira…'}</p>
        </section>
      )}

      {!error && opened && current && (
        <StoryViewer
          facts={current.facts}
          story={current.story}
          language={language}
          switching={switching}
          sound={sound}
          onLanguage={(l) => void changeLanguage(l)}
          onClose={back}
          closeLabel={isSample ? 'Close sample' : 'Back to notebook'}
          onFinish={isSample ? () => navigate('/') : back}
          finishLabel={isSample ? 'Start my notebook' : 'Back to notebook'}
          onAsk={() => navigate(slug ? `/n/${slug}/ask` : '/sample/ask')}
        />
      )}
    </main>
  )
}
