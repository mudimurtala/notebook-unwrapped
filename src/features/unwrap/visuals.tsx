import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { formatNaira } from '../../core/money'
import type { Facts } from '../../core/unwrap/facts'
import { itemIcon } from '../../core/unwrap/icons'
import { formatDay, type Language, type SlideId } from '../../core/unwrap/story'
import type { StorySound } from './sound'

// The picture on each story slide, drawn from the trader's own numbers (never from the model).
// Big recaps make every card a picture and turn the best moments into games; these do the same with
// things a Nigerian trader knows: a recharge card to scratch, tally marks, a price tag, a podium.

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Counts up to a naira amount once it is shown. */
export function CountUp({ kobo, run }: { kobo: number; run: boolean }) {
  const [shown, setShown] = useState(run && !reducedMotion() ? 0 : kobo)
  useEffect(() => {
    if (!run || reducedMotion()) return setShown(kobo)
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 1300)
      setShown(Math.round(kobo * (1 - Math.pow(1 - t, 3)) / 100) * 100)
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [kobo, run])
  return <>{formatNaira(shown)}</>
}

/** A recharge card: scratch the silver panel with a finger to see the total. */
export function ScratchCard({ kobo, lang, onDone, sound }: { kobo: number; lang: Language; onDone: () => void; sound?: StorySound }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [revealed, setRevealed] = useState(false)
  const drawing = useRef(false)
  const moves = useRef(0)

  useEffect(() => {
    const c = canvas.current
    if (!c) return
    const ratio = window.devicePixelRatio || 1
    const { width, height } = c.getBoundingClientRect()
    c.width = Math.round(width * ratio)
    c.height = Math.round(height * ratio)
    const ctx = c.getContext('2d')
    if (!ctx) return
    ctx.scale(ratio, ratio)
    const g = ctx.createLinearGradient(0, 0, width, height)
    g.addColorStop(0, '#b8bcc4')
    g.addColorStop(0.5, '#e6e8ec')
    g.addColorStop(1, '#a7acb5')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, width, height)
    ctx.fillStyle = 'rgba(0,0,0,.08)'
    for (let x = -height; x < width; x += 14) {
      ctx.beginPath()
      ctx.moveTo(x, height)
      ctx.lineTo(x + height, 0)
      ctx.lineTo(x + height + 6, 0)
      ctx.lineTo(x + 6, height)
      ctx.fill()
    }
    ctx.fillStyle = '#4a4f59'
    ctx.font = '700 15px "Schibsted Grotesk", system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(lang === 'pidgin' ? 'SCRATCH AM HERE' : 'SCRATCH HERE', width / 2, height / 2 + 5)
  }, [lang])

  function reveal() {
    if (revealed) return
    setRevealed(true)
    sound?.reveal()
    onDone()
  }

  function scratch(e: React.PointerEvent<HTMLDivElement>) {
    if (!(drawing.current || e.buttons & 1) || revealed) return
    const c = canvas.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx) return
    const r = c.getBoundingClientRect()
    sound?.scratch()
    ctx.globalCompositeOperation = 'destination-out'
    ctx.beginPath()
    ctx.arc(e.clientX - r.left, e.clientY - r.top, 22, 0, Math.PI * 2)
    ctx.fill()
    if (++moves.current % 6 === 0) {
      const data = ctx.getImageData(0, 0, c.width, c.height).data
      let clear = 0
      for (let i = 3; i < data.length; i += 64) if (data[i] === 0) clear++
      if (clear / (data.length / 64) > 0.45) reveal()
    }
  }

  return (
    <div className="nu-scratch">
      <div
        className="nu-scratch__card"
        onPointerDown={(e) => {
          // Listen on the whole card: a finger often lands on the card first, then slides over the silver.
          drawing.current = true
          e.currentTarget.setPointerCapture(e.pointerId)
          scratch(e)
        }}
        onPointerMove={scratch}
        onPointerUp={() => (drawing.current = false)}
        onPointerCancel={() => (drawing.current = false)}
      >
        <div className="nu-scratch__brand">
          <span>{lang === 'pidgin' ? 'Notebook recharge' : 'Notebook recharge card'}</span>
          <b>₦</b>
        </div>
        <div className="nu-scratch__panel">
          <span className="nu-scratch__value">{revealed ? <CountUp kobo={kobo} run /> : formatNaira(kobo)}</span>
          {!revealed && (
            <canvas ref={canvas} className="nu-scratch__foil" aria-hidden="true" />
          )}
        </div>
        <div className="nu-scratch__foot">{lang === 'pidgin' ? 'Valid for the whole year' : 'Valid all year'}</div>
      </div>
      {!revealed && (
        <button type="button" className="nu-btn nu-btn--on-cover nu-scratch__help" onClick={reveal}>
          {lang === 'pidgin' ? 'Scratch am for me' : 'Scratch it for me'}
        </button>
      )}
    </div>
  )
}

/** Guess the top seller, then see the podium. Like the trivia in YouTube Recap. */
export function TopSellerQuiz({ facts, lang, onDone, sound }: { facts: Facts; lang: Language; onDone: () => void; sound?: StorySound }) {
  const top = facts.topSales.slice(0, 3)
  const quiz = top.length >= 3
  const options = useMemo(() => [...top].sort((a, b) => a.item.localeCompare(b.item)), [top])
  const [pick, setPick] = useState<string | null>(quiz ? null : top[0]?.item ?? '')
  const p = lang === 'pidgin'
  const right = pick === top[0]?.item

  useEffect(() => {
    if (!quiz) onDone()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (pick === null) {
    return (
      <div className="nu-quiz" role="group" aria-label={p ? 'Guess wetin sell pass' : 'Guess your top seller'}>
        <p className="nu-quiz__q">{p ? 'Guess am: which one sell pass?' : 'Guess: which item sold the most?'}</p>
        {options.map((o) => (
          <button
            key={o.item}
            type="button"
            className="nu-quiz__option"
            onClick={() => {
              setPick(o.item)
              sound?.answer(o.item === top[0]?.item)
              onDone()
            }}
          >
            <span className="nu-quiz__icon" aria-hidden="true">{itemIcon(o.item)}</span>
            {o.item}
          </button>
        ))}
      </div>
    )
  }

  const max = Math.max(...top.map((t) => t.amountKobo), 1)
  const order = top.length === 3 ? [top[1], top[0], top[2]] : top
  return (
    <div className="nu-podium-wrap">
      {quiz && <p className={`nu-quiz__verdict ${right ? 'is-right' : ''}`}>{right ? (p ? 'You sabi your shop!' : 'You know your shop!') : p ? `No be am! Na ${top[0].item}` : `Not quite! It was ${top[0].item}`}</p>}
      <div className="nu-podium" aria-label={top.map((t, i) => `${i + 1}. ${t.item}, ${formatNaira(t.amountKobo)}`).join('; ')}>
        {order.map((t) => {
          const rank = top.indexOf(t) + 1
          return (
            <div key={t.item} className={`nu-podium__col nu-podium__col--${rank}`}>
              <span className="nu-podium__icon" aria-hidden="true">{itemIcon(t.item)}</span>
              <span className="nu-podium__item">{t.item}</span>
              <span className="nu-podium__amt">{formatNaira(t.amountKobo)}</span>
              <span className="nu-podium__bar" style={{ '--h': `${Math.max(28, (t.amountKobo / max) * 100)}%` } as CSSProperties}>
                {rank}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Tally marks, the way traders count in the margin: four strokes and one across. */
function Tally({ times, item }: { times: number; item: string }) {
  const shown = Math.min(times, 40)
  const groups = Array.from({ length: Math.ceil(shown / 5) }, (_, g) => Math.min(5, shown - g * 5))
  return (
    <div className="nu-tally-wrap">
    <span className="nu-tally__icon" aria-hidden="true">{itemIcon(item)}</span>
    <div className="nu-tally" aria-label={`${times} times`} style={{ '--tally': shown <= 10 ? '104px' : shown <= 20 ? '72px' : '56px' } as CSSProperties}>
      {groups.map((n, g) => (
        <svg key={g} viewBox="0 0 64 64" className="nu-tally__group" style={{ animationDelay: `${g * 140}ms` }} aria-hidden="true">
          {Array.from({ length: Math.min(n, 4) }, (_, i) => (
            <path key={i} d={`M${12 + i * 12} 8 Q ${10 + i * 12} 32 ${13 + i * 12} 56`} />
          ))}
          {n === 5 && <path d="M4 44 Q 32 30 60 14" className="nu-tally__cross" />}
        </svg>
      ))}
      {times > shown && <span className="nu-tally__more">+{times - shown}</span>}
    </div>
    </div>
  )
}

/** A price tag hanging on a string for the biggest single sale. */
function PriceTag({ item, kobo }: { item: string; kobo: number }) {
  return (
    <div className="nu-tag">
      <span className="nu-tag__string" aria-hidden="true" />
      <div className="nu-tag__body">
        <span className="nu-tag__hole" aria-hidden="true" />
        <span className="nu-tag__icon" aria-hidden="true">{itemIcon(item)}</span>
        <span className="nu-tag__item">{item}</span>
        <span className="nu-tag__price">{formatNaira(kobo)}</span>
      </div>
    </div>
  )
}

/** Sales per day, with the busiest day in gold. */
function DayBars({ days, busiest }: { days: Facts['dailySales']; busiest: string }) {
  const max = Math.max(...days.map((d) => d.salesKobo), 1)
  return (
    <div className="nu-days" aria-hidden="true">
      {days.map((d, i) => (
        <div key={d.date} className={`nu-days__col ${d.date === busiest ? 'is-top' : ''}`} style={{ animationDelay: `${i * 60}ms` }}>
          <span className="nu-days__bar" style={{ height: `${Math.max(6, (d.salesKobo / max) * 100)}%` }} />
          <span className="nu-days__label">{formatDay(d.date).split(' ').slice(1).join(' ')}</span>
        </div>
      ))}
    </div>
  )
}

/** Horizontal bars for what the money went on. */
function SpendBars({ items, total }: { items: Facts['topExpenses']; total: number }) {
  return (
    <div className="nu-spend" aria-hidden="true">
      {items.map((e, i) => (
        <div key={e.item} className="nu-spend__row" style={{ animationDelay: `${i * 120}ms` }}>
          <span className="nu-spend__label"><span aria-hidden="true">{itemIcon(e.item, 'expense')} </span>{e.item}</span>
          <span className="nu-spend__track">
            <span className="nu-spend__fill" style={{ width: `${Math.max(4, (e.amountKobo / Math.max(total, 1)) * 100)}%` }} />
          </span>
          <span className="nu-spend__amt">{formatNaira(e.amountKobo)}</span>
        </div>
      ))}
    </div>
  )
}

/** Sales against expenses, side by side, with what is left. */
function Balance({ facts, lang }: { facts: Facts; lang: Language }) {
  const max = Math.max(facts.salesKobo, facts.expensesKobo, 1)
  const p = lang === 'pidgin'
  return (
    <div className="nu-balance" aria-hidden="true">
      {[
        { label: p ? 'Wetin enter' : 'Money in', kobo: facts.salesKobo, cls: 'in' },
        { label: p ? 'Wetin comot' : 'Money out', kobo: facts.expensesKobo, cls: 'out' },
      ].map((b) => (
        <div key={b.cls} className={`nu-balance__col nu-balance__col--${b.cls}`}>
          <span className="nu-balance__amt">{formatNaira(b.kobo)}</span>
          <span className="nu-balance__bar" style={{ height: `${Math.max(8, (b.kobo / max) * 100)}%` }} />
          <span className="nu-balance__label">{b.label}</span>
        </div>
      ))}
    </div>
  )
}

/** A stack of notebook pages for the opening slide. */
function PageStack({ pages, lines }: { pages: number; lines: number }) {
  const shown = Math.min(pages, 6)
  return (
    <div className="nu-stack" aria-hidden="true">
      {Array.from({ length: shown }, (_, i) => (
        <span key={i} className="nu-stack__page" style={{ '--i': i, '--n': shown } as CSSProperties} />
      ))}
      <span className="nu-stack__count">{lines}</span>
    </div>
  )
}

/** Whether a slide waits for the trader before it moves on by itself. */
export const isInteractive = (id: SlideId, facts: Facts) => id === 'sales_total' || (id === 'top_item' && facts.topSales.length >= 3)

export function SlideVisual({ id, facts, lang, onDone, sound }: { id: SlideId; facts: Facts; lang: Language; onDone: () => void; sound?: StorySound }) {
  switch (id) {
    case 'opening':
      return <PageStack pages={facts.pages} lines={facts.lines} />
    case 'sales_total':
      return <ScratchCard kobo={facts.salesKobo} lang={lang} onDone={onDone} sound={sound} />
    case 'top_item':
      return <TopSellerQuiz facts={facts} lang={lang} onDone={onDone} sound={sound} />
    case 'most_often':
      return facts.mostOften ? <Tally times={facts.mostOften.times} item={facts.mostOften.item} /> : null
    case 'biggest_sale':
      return facts.biggestSale ? <PriceTag item={facts.biggestSale.item} kobo={facts.biggestSale.amountKobo} /> : null
    case 'busiest_day':
      return facts.busiestDay && facts.dailySales?.length ? <DayBars days={facts.dailySales} busiest={facts.busiestDay.date} /> : null
    case 'expenses':
      return <SpendBars items={facts.topExpenses} total={facts.expensesKobo} />
    case 'net':
      return <Balance facts={facts} lang={lang} />
    case 'personality':
      return <div className="nu-sunburst" aria-hidden="true" />
    case 'closing':
      return null
  }
}

// Corners and the top edge only, so a sticker never sits on the slide's picture or text.
const SLOTS: Array<[number, number]> = [[3, 3], [82, 2], [4, 84], [84, 82], [44, -2]]

/** The pictures a slide floats around its edges, from the items it is about. */
export function iconsFor(id: SlideId, f: Facts): string[] {
  const sales = f.topSales.map((t) => itemIcon(t.item))
  const spent = f.topExpenses.map((t) => itemIcon(t.item, 'expense'))
  const pick = (() => {
    switch (id) {
      case 'most_often':
        return f.mostOften ? Array(4).fill(itemIcon(f.mostOften.item)) : sales
      case 'biggest_sale':
        return f.biggestSale ? [itemIcon(f.biggestSale.item), '✨', itemIcon(f.biggestSale.item), '💰'] : sales
      case 'sales_total':
        return [...sales.slice(0, 2), '💰', '🪙']
      case 'personality':
        return [...sales.slice(0, 2), '⭐', '✨']
      case 'opening':
        return [...sales.slice(0, 3), ...spent.slice(0, 1)]
      default:
        // Podium, bars and charts already carry their own pictures; more would crowd them.
        return []
    }
  })()
  return pick.slice(0, SLOTS.length)
}

/** Item pictures drifting around the edges of a slide, behind the main picture. */
export function FloatingItems({ icons }: { icons: string[] }) {
  if (icons.length === 0) return null
  return (
    <div className="nu-float" aria-hidden="true">
      {icons.map((icon, i) => {
        const [x, y] = SLOTS[i % SLOTS.length]
        return (
          <span
            key={i}
            className="nu-float__item"
            style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * -1.3}s`, '--r': `${(i % 2 ? 1 : -1) * (8 + i * 3)}deg` } as CSSProperties}
          >
            {icon}
          </span>
        )
      })}
    </div>
  )
}
