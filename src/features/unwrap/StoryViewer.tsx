import { useCallback, useEffect, useRef, useState } from 'react'
import type { Facts } from '../../core/unwrap/facts'
import type { Language, Story } from '../../core/unwrap/story'
import { drawShareCard, shareCard } from './shareCard'
import type { StorySound } from './sound'
import { iconsFor, isInteractive } from '../../core/unwrap/slides'
import { FloatingItems, SlideVisual } from './visuals'

type Props = {
  facts: Facts
  story: Story
  language: Language
  switching: boolean
  sound: StorySound
  onLanguage: (language: Language) => void
  onClose: () => void
  closeLabel: string
  onFinish: () => void
  finishLabel: string
  onAsk?: () => void
}

const SLIDE_MS = 6500

/** Story slides like a status: tap right for next, left for back, hold to pause. The last slide is the share card. */
export function StoryViewer({ facts, story, language, switching, sound, onLanguage, onClose, closeLabel, onFinish, finishLabel, onAsk }: Props) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [card, setCard] = useState<{ url: string; canvas: HTMLCanvasElement } | null>(null)
  const [shareNote, setShareNote] = useState<string | null>(null)
  const [played, setPlayed] = useState<Set<string>>(new Set())
  const [muted, setMuted] = useState(sound.muted)

  // The music moves to a new chord with every slide.
  useEffect(() => {
    if (index > 0) sound.slide(index)
  }, [index, sound])
  const held = useRef(false)
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const slides = story.slides
  const slide = slides[Math.min(index, slides.length - 1)]
  const last = index >= slides.length - 1

  const next = useCallback(() => setIndex((i) => Math.min(i + 1, slides.length - 1)), [slides.length])
  const back = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') next()
      if (e.key === 'ArrowLeft') back()
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, back, onClose])

  // Draw the share card when the last slide is reached, and again if the language changes.
  useEffect(() => {
    if (!last) return
    let cancelled = false
    void drawShareCard(facts, story).then((canvas) => {
      if (!cancelled) setCard({ url: canvas.toDataURL('image/png'), canvas })
    })
    return () => {
      cancelled = true
    }
  }, [last, facts, story])

  async function share() {
    if (!card) return
    const result = await shareCard(card.canvas, facts.shopName)
    setShareNote(result === 'downloaded' ? 'Card saved. Post it on your WhatsApp Status from your gallery.' : null)
  }

  const waiting = isInteractive(slide.id, facts) && !played.has(slide.id)
  const markPlayed = (id: string) => setPlayed((s) => new Set(s).add(id))
  const auto = !reduced && !last && !paused && !waiting

  return (
    <>
    <div className="nu-story" role="dialog" aria-modal="true" aria-label={`${facts.shopName}, notebook unwrapped`}>
      <div className="nu-story__progress" aria-hidden="true">
        {slides.map((s, i) => (
          <span key={s.id} data-done={i < index ? '' : undefined}>
            {i === index && (
              <i
                key={`${index}-${language}`}
                style={{ animationDuration: `${SLIDE_MS}ms`, animationPlayState: auto ? 'running' : 'paused', width: reduced || last ? '100%' : undefined }}
                onAnimationEnd={() => auto && next()}
              />
            )}
          </span>
        ))}
      </div>

      <div className="nu-story__bar">
        <span className="nu-story__shop">{facts.shopName}</span>
        <div className="nu-toggle nu-toggle--on-cover" role="group" aria-label="Story language">
          <button type="button" aria-pressed={language === 'pidgin'} disabled={switching} onClick={() => onLanguage('pidgin')}>Pidgin</button>
          <button type="button" aria-pressed={language === 'english'} disabled={switching} onClick={() => onLanguage('english')}>English</button>
        </div>
        <button
          type="button"
          className="nu-iconbtn nu-iconbtn--on-cover nu-iconbtn--sound"
          aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
          aria-pressed={!muted}
          onClick={() => {
            sound.setMuted(!muted)
            setMuted(!muted)
          }}
        >
          {muted ? '🔇' : '🔊'}
        </button>
        <button type="button" className="nu-iconbtn nu-iconbtn--on-cover" aria-label={closeLabel} onClick={onClose}>×</button>
      </div>

      {!last && (
        <div className="nu-story__taps">
          <button type="button" aria-label="Previous slide" onClick={back} />
          <button
            type="button"
            aria-label="Next slide"
            onClick={() => (held.current ? (held.current = false) : next())}
            onPointerDown={() => {
              const t = window.setTimeout(() => {
                held.current = true
                setPaused(true)
              }, 350)
              const up = () => {
                window.clearTimeout(t)
                setPaused(false)
                window.removeEventListener('pointerup', up)
              }
              window.addEventListener('pointerup', up)
            }}
          />
        </div>
      )}

      <div className={`nu-story__slide nu-story__slide--${slide.id}${waiting ? ' nu-story__slide--play' : ''}`} key={`${slide.id}-${language}`} aria-live="polite">
        {slide.id === 'personality' ? (
          <>
            <div className="nu-story__visual">
              <FloatingItems icons={iconsFor('personality', facts)} />
              <SlideVisual id="personality" facts={facts} lang={language} onDone={() => undefined} />
              <div className="nu-stamp">{story.personality.name}</div>
            </div>
            <div className="nu-story__text">
              <p className="nu-story__kicker">{language === 'pidgin' ? 'Which kind trader you be?' : 'What kind of trader are you?'}</p>
              <p className="nu-story__line">{story.personality.line}</p>
            </div>
          </>
        ) : last ? (
          <>
            <h2 className="nu-story__headline">{slide.headline}</h2>
            <p className="nu-story__line">{slide.line}</p>
            <div className="nu-story__card">
              {card ? <img src={card.url} alt="Your share card" /> : <span className="nu-story__cardwait">Drawing your card…</span>}
            </div>
            <div className="grid gap-2">
              <button type="button" className="nu-btn nu-btn--unwrap nu-btn--block" disabled={!card} onClick={() => void share()}>
                {language === 'pidgin' ? 'Share am for WhatsApp Status' : 'Share to WhatsApp Status'}
              </button>
              {shareNote && <p className="small m-0 text-center" role="status">{shareNote}</p>}
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="nu-btn nu-btn--on-cover" onClick={() => setIndex(0)}>Watch again</button>
                <button type="button" className="nu-btn nu-btn--on-cover" onClick={onFinish}>{finishLabel}</button>
              </div>
              {onAsk && (
                <button type="button" className="nu-btn nu-btn--quiet nu-btn--block" style={{ color: '#fff' }} onClick={onAsk}>
                  {language === 'pidgin' ? 'Ask this notebook question' : 'Ask this notebook a question'}
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <div className={`nu-story__visual${isInteractive(slide.id, facts) ? ' nu-story__visual--play' : ''}`}>
              <FloatingItems icons={iconsFor(slide.id, facts)} />
              <SlideVisual id={slide.id} facts={facts} lang={language} sound={sound} onDone={() => markPlayed(slide.id)} />
            </div>
            {!waiting && (
              <div className="nu-story__text">
                {slide.figure && slide.id !== 'biggest_sale' && (
                  <div className="nu-story__figure">
                    {slide.id !== 'sales_total' && <span className="nu-story__value">{slide.figure.value}</span>}
                    <span className="nu-story__label">{slide.figure.label}</span>
                  </div>
                )}
                <h2 className="nu-story__headline">{slide.headline}</h2>
                <p className="nu-story__line">{slide.line}</p>
              </div>
            )}
          </>
        )}
      </div>
      {paused && <p className="nu-story__paused" aria-live="polite">Paused</p>}
    </div>
    {/* Desktop only (hidden on phones): the story is a card on a stage, with big arrows beside it and a keys hint. */}
    <button type="button" className="nu-desk nu-story__arrow nu-story__arrow--prev" aria-label="Back one slide" disabled={index === 0} onClick={back}>‹</button>
    {!last && <button type="button" className="nu-desk nu-story__arrow nu-story__arrow--next" aria-label="Forward one slide" onClick={next}>›</button>}
    <p className="nu-desk nu-story__keys" aria-hidden="true">
      <kbd>←</kbd> <kbd>→</kbd> {language === 'pidgin' ? 'to waka between slides' : 'to move between slides'}, <kbd>Esc</kbd> {language === 'pidgin' ? 'to comot' : 'to close'}
    </p>
    </>
  )
}
