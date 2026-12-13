import { z } from 'zod'
import { formatNaira } from '../money'
import { netKobo, type Facts } from './facts'

// How a notebook becomes story slides. The plan (which slides, which numbers) is decided here from SQL facts.
// The model only writes a headline and a line for each slide (ADR 0003). Anything it writes with a digit in it
// is thrown away for our own template, so a wrong number can never reach the screen.

export type Language = 'pidgin' | 'english'

export const SLIDE_IDS = ['opening', 'sales_total', 'top_item', 'most_often', 'biggest_sale', 'busiest_day', 'expenses', 'net', 'personality', 'closing'] as const
export type SlideId = (typeof SLIDE_IDS)[number]

export type Figure = { value: string; label: string }
export type Slide = { id: SlideId; headline: string; line: string; figure: Figure | null }
export type Personality = { id: PersonalityId; name: string; line: string }
export type Story = { language: Language; slides: Slide[]; personality: Personality; source: 'ai' | 'template' }

/** The slides this notebook has something to say for, in order. */
export function planSlides(f: Facts): SlideId[] {
  const top = f.topSales[0]
  const plan: SlideId[] = ['opening']
  if (f.salesKobo > 0) plan.push('sales_total')
  if (top) plan.push('top_item')
  if (f.mostOften && f.mostOften.times >= 2 && f.mostOften.item.toLowerCase() !== top?.item.toLowerCase()) plan.push('most_often')
  if (f.biggestSale && f.salesLines >= 3) plan.push('biggest_sale')
  if (f.busiestDay && f.days >= 2) plan.push('busiest_day')
  if (f.expensesKobo > 0) plan.push('expenses')
  if (f.salesKobo > 0 && f.expensesKobo > 0) plan.push('net')
  plan.push('personality', 'closing')
  return plan
}

export const PERSONALITY_IDS = ['big_ticket', 'market_general', 'steady_hand', 'everything_shop', 'rising_star'] as const
export type PersonalityId = (typeof PERSONALITY_IDS)[number]

/** The trader's personality, picked by rules over the facts, so it is the same every time. */
export function pickPersonality(f: Facts): PersonalityId {
  if (f.biggestSale && f.salesLines >= 3 && f.biggestSale.amountKobo >= 0.4 * f.salesKobo) return 'big_ticket'
  if (f.expensesKobo > f.salesKobo) return 'market_general'
  if (f.mostOften && f.mostOften.times >= 3) return 'steady_hand'
  if (f.distinctItems >= 10) return 'everything_shop'
  return 'rising_star'
}

const PERSONALITY_NAMES: Record<PersonalityId, Record<Language, string>> = {
  big_ticket: { pidgin: 'Oga Big Ticket', english: 'The Big Ticket Boss' },
  market_general: { pidgin: 'Market General', english: 'The Market General' },
  steady_hand: { pidgin: 'Steady Hand', english: 'The Steady Hand' },
  everything_shop: { pidgin: 'Shop Wey Get Everything', english: 'The One-Stop Shop' },
  rising_star: { pidgin: 'Hustler Wey Dey Rise', english: 'The Rising Star' },
}

const PERSONALITY_LINES: Record<PersonalityId, Record<Language, string>> = {
  big_ticket: {
    pidgin: 'You no dey do small small. When customer enter, big money dey follow am comot.',
    english: 'You do not play small. When a customer walks in, big money walks out with them.',
  },
  market_general: {
    pidgin: 'You dey stock up like general wey dey prepare for war. Sales go soon catch up.',
    english: 'You stock up like a general preparing for battle. The sales will catch up.',
  },
  steady_hand: {
    pidgin: 'Customers sabi your shop. Dem dey come back again and again for the same thing.',
    english: 'Customers know your shop. They keep coming back for the same thing.',
  },
  everything_shop: {
    pidgin: 'Anything wey person want, e dey your shop. Nobody dey waka comot empty hand.',
    english: 'Whatever people need, your shop has it. Nobody leaves empty handed.',
  },
  rising_star: {
    pidgin: 'Notebook still dey fill, but the hustle don show. Keep am up, the year go sweet.',
    english: 'The notebook is still filling up, but the hustle shows. Keep going.',
  },
}

const dayFmt = new Intl.DateTimeFormat('en-NG', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })
export const formatDay = (ymd: string) => dayFmt.format(new Date(`${ymd}T12:00:00Z`)).replace(',', '')

const plural = (n: number, one: string, many: string) => `${n.toLocaleString('en-NG')} ${n === 1 ? one : many}`

/** The number on each slide, straight from the facts. */
export function figureFor(id: SlideId, f: Facts, lang: Language): Figure | null {
  const p = lang === 'pidgin'
  const top = f.topSales[0]
  switch (id) {
    case 'opening':
      return { value: plural(f.lines, 'line', 'lines'), label: p ? `from ${plural(f.pages, 'page', 'pages')} for your notebook` : `from ${plural(f.pages, 'page', 'pages')} of your notebook` }
    case 'sales_total':
      return { value: formatNaira(f.salesKobo), label: p ? 'na wetin you sell' : 'in sales' }
    case 'top_item':
      return top ? { value: top.item, label: `${formatNaira(top.amountKobo)} ${p ? 'enter from am' : 'came from it'}` } : null
    case 'most_often':
      return f.mostOften ? { value: f.mostOften.item, label: p ? `${plural(f.mostOften.times, 'time', 'times')} for notebook` : `written ${plural(f.mostOften.times, 'time', 'times')}` } : null
    case 'biggest_sale':
      return f.biggestSale ? { value: formatNaira(f.biggestSale.amountKobo), label: f.biggestSale.item } : null
    case 'busiest_day':
      return f.busiestDay ? { value: formatDay(f.busiestDay.date), label: `${formatNaira(f.busiestDay.salesKobo)} ${p ? 'for one day' : 'in one day'}` } : null
    case 'expenses': {
      const e = f.topExpenses[0]
      return { value: formatNaira(f.expensesKobo), label: e ? (p ? `the biggest one na ${e.item}` : `the biggest was ${e.item}`) : p ? 'wey you spend' : 'spent' }
    }
    case 'net': {
      const n = netKobo(f)
      return { value: `${n < 0 ? '−' : ''}${formatNaira(Math.abs(n))}`, label: n >= 0 ? (p ? 'wey remain for hand' : 'left after expenses') : p ? 'wey you put for ground' : 'invested beyond sales' }
    }
    case 'personality':
    case 'closing':
      return null
  }
}

type Caption = { headline: string; line: string }

/** Our own words for every slide. Used when the AI is off, over the daily cap, fails, or writes a number. */
export function templateCaption(id: SlideId, f: Facts, lang: Language): Caption {
  const p = lang === 'pidgin'
  const top = f.topSales[0]?.item ?? ''
  const often = f.mostOften?.item ?? ''
  const name = PERSONALITY_NAMES[pickPersonality(f)][lang]
  const net = netKobo(f)
  const t: Record<SlideId, Caption> = p
    ? {
        opening: { headline: 'Your notebook don open!', line: 'We don count every line wey you write. Make we show you how your market take go.' },
        sales_total: { headline: 'Na this much you sell', line: 'Every naira wey enter this notebook, we add am together.' },
        top_item: { headline: `${top} carry your shop for head`, line: 'Na im bring the most money. Customers no fit do without am.' },
        most_often: { headline: `${often} no dey rest`, line: 'Na im people buy pass. E dey comot for shelf every time.' },
        biggest_sale: { headline: 'Your biggest sale for one line', line: 'One customer, one line, big money. E sweet you, abi?' },
        busiest_day: { headline: 'This day, market hot!', line: 'Na this day you sell pass for the whole notebook.' },
        expenses: { headline: 'Wetin you spend for shop', line: 'Stock no dey cheap, but na im dey keep shop alive.' },
        net: net >= 0
          ? { headline: 'Wetin remain for your hand', line: 'Sales minus expenses. Hold am well, no let am waka.' }
          : { headline: 'You don plant money for ground', line: 'You spend pass wetin you sell for this notebook. Na investment, the gain go come.' },
        personality: { headline: `You be ${name}`, line: PERSONALITY_LINES[pickPersonality(f)].pidgin },
        closing: { headline: 'Your notebook, unwrapped', line: 'Share am for your Status make your people see as you dey hustle.' },
      }
    : {
        opening: { headline: 'Your notebook is open!', line: 'We counted every line you wrote. Here is how your market went.' },
        sales_total: { headline: 'This is what you sold', line: 'Every naira written in this notebook, added up.' },
        top_item: { headline: `${top} carried your shop`, line: 'It brought in the most money. Your customers cannot do without it.' },
        most_often: { headline: `${often} never rests`, line: 'People bought it more often than anything else.' },
        biggest_sale: { headline: 'Your biggest single sale', line: 'One line, one customer, serious money.' },
        busiest_day: { headline: 'Your busiest day', line: 'No other day in this notebook came close.' },
        expenses: { headline: 'What you spent on the shop', line: 'Stock is not cheap, but it keeps the shop alive.' },
        net: net >= 0
          ? { headline: 'What stayed in your hand', line: 'Sales minus expenses. Guard it well.' }
          : { headline: 'You invested in the shop', line: 'You spent more than you sold in this notebook. That is stock for tomorrow.' },
        personality: { headline: `You are ${name}`, line: PERSONALITY_LINES[pickPersonality(f)].english },
        closing: { headline: 'Your notebook, unwrapped', line: 'Share it on your Status and let your people see the hustle.' },
      }
  return t[id]
}

/** What we ask the model for: words only, keyed by slide id. */
export const WrittenStorySchema = z.object({
  captions: z.array(z.object({ id: z.enum(SLIDE_IDS), headline: z.string(), line: z.string() })),
  personality_line: z.string(),
})
export type WrittenStory = z.infer<typeof WrittenStorySchema>
export const writtenStoryJsonSchema = z.toJSONSchema(WrittenStorySchema)

/** Item names may hold digits ("Rentage (6mms)"), so take them out before looking for numbers the model made up. */
function hasInventedNumber(text: string, f: Facts): boolean {
  let rest = text
  const names = [...f.topSales, ...f.topExpenses, ...(f.mostOften ? [f.mostOften] : []), ...(f.biggestSale ? [f.biggestSale] : [])].map((i) => i.item)
  for (const n of [...names, f.shopName].sort((a, b) => b.length - a.length)) rest = rest.split(n).join(' ')
  return /\d/.test(rest)
}

const fits = (c: { headline: string; line: string }, f: Facts) =>
  c.headline.trim().length > 0 &&
  c.headline.length <= 70 &&
  c.line.trim().length > 0 &&
  c.line.length <= 180 &&
  !hasInventedNumber(c.headline, f) &&
  !hasInventedNumber(c.line, f)

/** Puts the story together: our plan and numbers, the model's words where they pass the checks, our words elsewhere. */
export function buildStory(f: Facts, lang: Language, written: WrittenStory | null): Story {
  const pid = pickPersonality(f)
  const byId = new Map((written?.captions ?? []).map((c) => [c.id, c]))
  let usedAi = false
  const slides = planSlides(f).map((id) => {
    const ai = byId.get(id)
    const ok = ai && fits(ai, f)
    if (ok) usedAi = true
    const c = ok ? { headline: ai.headline.trim(), line: ai.line.trim() } : templateCaption(id, f, lang)
    return { id, headline: c.headline, line: c.line, figure: figureFor(id, f, lang) }
  })
  const aiLine = written?.personality_line?.trim() ?? ''
  const personalityLine = aiLine && aiLine.length <= 180 && !hasInventedNumber(aiLine, f) ? aiLine : PERSONALITY_LINES[pid][lang]
  return {
    language: lang,
    slides,
    personality: { id: pid, name: PERSONALITY_NAMES[pid][lang], line: personalityLine },
    source: usedAi ? 'ai' : 'template',
  }
}

/** The facts the model sees: the plan and the numbers, already formatted, so it can refer to them in words. */
export function storyRequest(f: Facts, lang: Language) {
  const pid = pickPersonality(f)
  return {
    language: lang,
    shop: f.shopName,
    slides: planSlides(f).map((id) => ({ id, shows: figureFor(id, f, 'english') })),
    personality: PERSONALITY_NAMES[pid].english,
    top_items: f.topSales.map((i) => i.item),
    top_expenses: f.topExpenses.map((i) => i.item),
    profit: netKobo(f) >= 0,
  }
}

export const STORY_PROMPT = `You write the captions for a Nigerian trader's "notebook unwrapped", a year in review in the style of Spotify Wrapped, from a JSON of slides. The app shows each slide's number in big ink above your words.
For every slide id given, write a headline (at most 8 words) and a line (at most 22 words). Also write personality_line, one warm sentence about the personality.
Never write any number or digit, not even in words like "two thousand": the app shows the numbers. You may use item names exactly as given.
Tone: warm, proud, playful, like a friend in the market. Celebrate the hustle; never shame a loss, call it investment.
pidgin: natural Nigerian Pidgin as spoken in Lagos or Ilorin markets (e.g. "E sweet you abi?", "Market hot!", "Na im carry the shop"). english: simple Nigerian English.
Only use slide ids from the input.`
