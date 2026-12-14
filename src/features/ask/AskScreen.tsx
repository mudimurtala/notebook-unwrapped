import { useEffect, useRef, useState, type FormEvent } from 'react'
import { SUGGESTIONS, type Language } from '../../core/ask/answer'
import { SAMPLE } from '../../core/unwrap/sample'
import { api, type AskView } from '../../lib/api'
import { navigate } from '../../lib/router'
import { ownerKeyFor, savedNotebooks } from '../../lib/store'

type Props = { slug: string } | { sample: true }
type Turn = { id: number; question: string; view: AskView | null; error: string | null }

/** "Ask your notebook": a short chat where every number comes from fixed SQL over the trader's own lines. */
export default function AskScreen(props: Props) {
  const isSample = 'sample' in props
  const slug = isSample ? SAMPLE.slug : props.slug
  const ownerKey = isSample ? null : ownerKeyFor(slug)
  const shopName = isSample ? SAMPLE.shopName : (savedNotebooks().find((n) => n.slug === slug)?.shopName ?? 'My notebook')
  const back = () => navigate(isSample ? '/' : `/n/${slug}`)

  const [language, setLanguage] = useState<Language>('pidgin')
  const [question, setQuestion] = useState('')
  const [turns, setTurns] = useState<Turn[]>([])
  const [busy, setBusy] = useState(false)
  const nextId = useRef(1)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [turns])

  async function ask(q: string) {
    const text = q.trim()
    if (!text || busy) return
    const id = nextId.current++
    setTurns((t) => [...t, { id, question: text, view: null, error: null }])
    setQuestion('')
    setBusy(true)
    try {
      const view = await api.ask(slug, ownerKey, text, language)
      setTurns((t) => t.map((x) => (x.id === id ? { ...x, view } : x)))
    } catch (err) {
      setTurns((t) => t.map((x) => (x.id === id ? { ...x, error: err instanceof Error ? err.message : String(err) } : x)))
    } finally {
      setBusy(false)
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    void ask(question)
  }

  if (!isSample && !ownerKey) {
    return (
      <main className="mx-auto min-h-dvh max-w-[var(--column-max)] bg-paper px-4">
        <section className="nu-empty">
          <h1 className="nu-empty__title">This notebook is on another phone</h1>
          <button type="button" className="nu-btn nu-btn--primary" onClick={() => navigate('/sample/ask')}>Ask the sample notebook</button>
        </section>
      </main>
    )
  }

  const p = language === 'pidgin'
  return (
    <main className="nu-ask mx-auto min-h-dvh max-w-[var(--column-max)] bg-paper px-4 pb-40">
      <header className="nu-topbar">
        <button type="button" className="nu-iconbtn" aria-label="Back" onClick={back}>‹</button>
        <div className="min-w-0 flex-1">
          <h1 className="nu-topbar__title nu-topbar__title--sm">Ask your notebook</h1>
          <p className="nu-topbar__meta">{shopName}{isSample ? ', sample' : ''}</p>
        </div>
        <button
          type="button"
          className="nu-chip"
          style={{ minHeight: 36, padding: '0 12px' }}
          aria-label={p ? 'Answer in English' : 'Answer in Pidgin'}
          onClick={() => setLanguage(p ? 'english' : 'pidgin')}
        >
          {p ? 'In English' : 'For Pidgin'}
        </button>
      </header>

      {turns.length === 0 && (
        <section className="nu-ask__intro mt-6 grid gap-3" aria-labelledby="try-title">
          <h2 id="try-title" className="title-2 m-0">{p ? 'Wetin you wan know?' : 'What do you want to know?'}</h2>
          <p className="small m-0 text-text-muted">
            {p ? 'Ask about your sales, wetin you spend, any item or any day. The answer na from your own lines.' : 'Ask about your sales, your spending, any item or any day. Answers come from your own lines.'}
          </p>
          <p className="nu-desk nu-ask__start">{p ? 'Pick one question for left, or type your own for down.' : 'Pick a question on the left, or type your own below.'}</p>
        </section>
      )}

      {turns.length === 0 ? (
        // First visit: every question in plain view, so nobody has to discover a swipe.
        <div className="nu-suggest mt-4" role="group" aria-label={p ? 'Questions you fit ask' : 'Questions to try'}>
          {SUGGESTIONS[language].map((s) => (
            <button key={s} type="button" className="nu-suggest__item" disabled={busy} onClick={() => void ask(s)}>
              <span>{s}</span>
              <span aria-hidden="true">›</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="nu-chips-wrap mt-4">
          <div className="nu-chips" role="group" aria-label="More questions">
            {SUGGESTIONS[language].map((s) => (
              <button key={s} type="button" className="nu-chip" disabled={busy} onClick={() => void ask(s)}>{s}</button>
            ))}
          </div>
          <span className="nu-chips-hint" aria-hidden="true">Swipe for more ›</span>
        </div>
      )}

      {/* Desktop only (hidden on phones): the questions stay in a sidebar for the whole conversation. */}
      <aside className="nu-desk nu-ask__side" aria-label={p ? 'Questions you fit ask' : 'Questions to try'}>
        <h2 className="nu-ask__sidetitle">{p ? 'Questions you fit ask' : 'Questions to try'}</h2>
        <div className="nu-suggest">
          {SUGGESTIONS[language].map((s) => (
            <button key={s} type="button" className="nu-suggest__item" disabled={busy} onClick={() => void ask(s)}>
              <span>{s}</span>
              <span aria-hidden="true">›</span>
            </button>
          ))}
        </div>
        <p className="nu-ask__how">
          {p
            ? '🧮 Every answer na from the lines wey you check and save. We count the naira with SQL; AI no dey guess any number.'
            : '🧮 Every answer comes from the lines you checked and saved. The naira is counted with SQL; AI never guesses a number.'}
        </p>
      </aside>

      <section className="nu-ask__chat mt-6 grid gap-5" aria-live="polite">
        {turns.map((t) => (
          <article key={t.id} className="grid gap-2">
            <p className="nu-bubble">{t.question}</p>
            {t.error && <p className="nu-toast nu-toast--error m-0" role="alert">{t.error}</p>}
            {!t.error && !t.view && (
              <div className="nu-answer" aria-label={p ? 'Dey count' : 'Counting'}>
                <div className="nu-skeleton"><span style={{ width: '70%' }} /><span style={{ width: '45%' }} /></div>
              </div>
            )}
            {t.view && <AnswerCard view={t.view} />}
          </article>
        ))}
        {/* Scroll margin = the ask bar, so the newest answer ends above it, not behind it. */}
        <div ref={endRef} style={{ scrollMarginBottom: 96 }} />
      </section>

      <form className="nu-askbar" onSubmit={submit}>
        <div className="nu-askbar__inner">
          <label className="sr-only" htmlFor="ask-input">Your question</label>
          <input
            id="ask-input"
            className="nu-field__input"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={p ? 'Ask am, e.g. How much I sell for Friday?' : 'Ask, e.g. How much did I sell on Friday?'}
            maxLength={200}
            autoComplete="off"
            enterKeyHint="send"
          />
          <button type="submit" className="nu-btn nu-btn--primary px-4" disabled={busy || !question.trim()}>Ask</button>
        </div>
      </form>
    </main>
  )
}

function AnswerCard({ view }: { view: AskView }) {
  const a = view.answer
  return (
    <div className="nu-answer">
      {a.figure && (
        <div className="nu-answer__figure">
          <span className="nu-answer__value">{a.figure.value}</span>
          {a.figure.label && <span className="nu-answer__label">{a.figure.label}</span>}
        </div>
      )}
      <p className="nu-answer__text">{a.text}</p>
      {a.rows.length > 0 && (
        <ul className="nu-answer__rows">
          {a.rows.map((r) => (
            <li key={`${r.label}-${r.value}`}>
              <span aria-hidden="true">{r.icon}</span>
              <span className="nu-answer__rowlabel">{r.label}</span>
              <b>{r.value}</b>
            </li>
          ))}
        </ul>
      )}
      {a.how && (
        <p className="nu-answer__how">🧮 {a.how}</p>
      )}
    </div>
  )
}
