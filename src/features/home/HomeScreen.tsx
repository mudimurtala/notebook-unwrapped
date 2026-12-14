import { useLayoutEffect, useRef, useState } from 'react'
import { navigate } from '../../lib/router'
import { savedNotebooks } from '../../lib/store'
import { StartSheet } from './StartSheet'

type Theme = 'day' | 'night'
const currentTheme = (): Theme => (document.documentElement.getAttribute('data-theme') === 'night' ? 'night' : 'day')

/**
 * The first screen: a real notebook page next to the story it becomes, so the value is clear in one look
 * (research: show, do not tell). Everything fits a 360 x 640 phone view without scrolling.
 */
export default function HomeScreen() {
  const [starting, setStarting] = useState(false)
  const [theme, setTheme] = useState<Theme>(currentTheme)
  const mine = savedNotebooks()
  const stage = useRef<HTMLDivElement>(null)

  // Scale the before and after demo to whatever height is left, so the screen never needs to scroll.
  useLayoutEffect(() => {
    const el = stage.current
    if (!el) return
    // The largest scale comes from CSS (--demo-max): 1.35 on a phone, bigger on a desktop.
    const fit = () => {
      const max = Number.parseFloat(getComputedStyle(el).getPropertyValue('--demo-max')) || 1.35
      el.style.setProperty('--demo-scale', String(Math.min(el.clientWidth / 324, el.clientHeight / 300, max)))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  function toggleTheme() {
    const next: Theme = theme === 'day' ? 'night' : 'day'
    document.documentElement.setAttribute('data-theme', next)
    try {
      localStorage.setItem('nu-theme', next)
    } catch {
      // Storage off: the choice lasts for this visit.
    }
    setTheme(next)
  }

  return (
    <main className="nu-home">
      <header className="nu-home__brand">
        <span>📒 Notebook Unwrapped</span>
        <button type="button" className="nu-iconbtn" style={{ width: 40, height: 40, fontSize: 20 }} aria-label={theme === 'day' ? 'Switch to night mode' : 'Switch to day mode'} onClick={toggleTheme}>
          {theme === 'day' ? '🌙' : '☀️'}
        </button>
      </header>

      <div className="nu-home__stage" ref={stage} aria-hidden="true">
        <div className="nu-demo">
        <div className="nu-demo-page">
          <b>Tue 2 Dec</b>
          <span>Rice 1 bag 78,000</span>
          <span>Maggi 1 ctn 9,500</span>
          <span>Indomie 13,500</span>
          <span>Peak ×6 7,200</span>
          <span>Eggs 1 crate 5,500</span>
          <span>Sugar 2 pk 3,600</span>
        </div>
        <div className="nu-demo-story">
          <div className="nu-demo-story__bars"><i /><i /><i /><i /><i /></div>
          <div className="nu-demo-card"><small>Notebook recharge</small><div>₦519,100</div></div>
          <h3>Na this much you sell</h3>
          <p>Every naira wey enter this notebook.</p>
          <span className="nu-demo-story__stk" style={{ right: '5%', top: '6%' }}>🍲</span>
          <span className="nu-demo-story__stk" style={{ left: '6%', bottom: '4%' }}>🍚</span>
        </div>
        </div>
      </div>

      <h1 className="nu-home__title">Your biro notebook, <em>unwrapped.</em></h1>
      <p className="nu-home__sub">Snap a page or send a voice note. Check the lines. Get your year in Pidgin or English.</p>

      {mine.length > 0 && (
        <nav className="nu-home__mine" aria-label="Your notebooks">
          {mine.map((n) => (
            <button key={n.slug} type="button" className="nu-home__nb" onClick={() => navigate(`/n/${n.slug}`)}>
              <b>{n.shopName}</b>
              <span>Open notebook ›</span>
            </button>
          ))}
        </nav>
      )}

      <div className="nu-home__cta">
        <button type="button" className="nu-btn nu-btn--primary nu-btn--block nu-btn--hero" onClick={() => setStarting(true)}>
          📸 {mine.length ? 'Start another notebook' : 'Start my notebook'}
        </button>
        <div className="nu-home__pair">
          <button type="button" className="nu-btn" onClick={() => navigate('/sample')}>🎁 Unwrap sample</button>
          <button type="button" className="nu-btn" onClick={() => navigate('/sample/ask')}>💬 Ask sample</button>
        </div>
      </div>

      {/* Desktop only (hidden on phones): how it works, in three exercise book cards. */}
      <ol className="nu-desk nu-home__steps" aria-label="How it works">
        <li>
          <b>Snap or speak</b>
          <span>Photograph a notebook page or send a voice note in Pidgin, Yoruba, Hausa or English. AI reads it into lines through Netlify AI Gateway.</span>
        </li>
        <li>
          <b>Check every line</b>
          <span>You confirm each line before it is kept in Netlify Database. Photos and voice notes are read, then deleted.</span>
        </li>
        <li>
          <b>Unwrap and ask</b>
          <span>Every total is counted with SQL, then told as a story you can share to WhatsApp Status. Ask your notebook anything.</span>
        </li>
      </ol>
      <p className="nu-desk nu-home__foot">Made in Ilorin for Netlify Unwrapped 2026. No sign up: the notebook key stays on this device.</p>

      {starting && <StartSheet onClose={() => setStarting(false)} />}
    </main>
  )
}
