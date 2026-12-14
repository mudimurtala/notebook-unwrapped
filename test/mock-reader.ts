import { parseModelText, type PageReader } from '../netlify/lib/read-page'
import type { StoryWriter } from '../netlify/lib/write-story'
import type { AskRouter } from '../netlify/lib/ask-router'

// A stand-in for the AI so the app can run and be tested without spending credits.
// Photos return the real shopping list read (with the Garri misread); voice notes return the Hausa note.

const shoppingList = {
  type: 'shopping_list',
  currency: 'NGN',
  totals: [124500, 134000],
  summary: 'Market list of food items.',
  lines: [
    ['Fresh fish', 10000], ['Meat', 20000], ['Oha', 2000], ['Thickner', 1000], ['Crayfish', 16000],
    ['Egusi', 4000], ['Ogbono', 5000], ['Garri', 19000], ['Semo', 6500], ['Red oil', 8000], ['G/oil', 8000],
    ['Fresh tomatoes', 7000], ['Fresh pepper', 2000], ['Tatashi', 2000], ['Shombo', 2000], ['Onions', 3000],
    ['Ginger', 1500], ['Garlic', 1000], ['Tin tomato', 3000], ['Spices', 2500], ['Stock fish', 10000], ['Salt', 1000],
  ].map(([item, amount]) => ({ item, price: null, amount, kind: 'expense' })),
}

// The expenditure page from phone testing on Dec 13, as it was misread: thousands written "350.000" read as ₦350.
const thousandsPage = {
  type: 'expenses',
  currency: 'NGN',
  totals: [],
  summary: 'Shop setup expenses.',
  lines: [
    ['Rentage (6mms)', 300], ['Counter', 307], ['Grinding Engine', 340], ['Rice', 350], ['Garri', 125], ['Pepper', 50],
    ['Egusi', 107.5], ['Ogbono', 110], ['Crayfish', 110], ['Okazi', 14], ['Tiyae', 23], ['Baskets', 36], ['Salt', 56.5],
    ['Selophine', 5], ['Maggi', 15], ['Matches', 26], ['Keys', 30], ['Transporting', 15], ['Onions', 9], ['Table', 50], ['Jerican for oil', 25],
  ].map(([item, amount]) => ({ item, price: null, amount, kind: 'expense' })),
}

const hausaVoiceNote = {
  type: 'sales',
  currency: 'NGN',
  transcript: 'Yau na sayar da maggi kwali daya akan dubu tara da dari biyar',
  summary: 'Sold one carton of Maggi.',
  lines: [{ item: 'Maggi', qty: 1, unit: 'carton', price: null, amount: 9500, kind: 'sale' }],
}

let photos = 0

export const mockReader: PageReader = async ({ mimeType }) => {
  await new Promise((r) => setTimeout(r, 600))
  const page = mimeType.startsWith('audio/') ? hausaVoiceNote : photos++ % 2 === 0 ? shoppingList : thousandsPage
  return parseModelText(JSON.stringify(page), {
    model: 'mock',
    ms: 600,
    usage: { input: 0, output: 0, thinking: 0 },
    estCredits: 0,
  })
}

// A stand-in story writer: returns nothing usable, so the app shows our own template words (free and predictable).
export const mockWriter: StoryWriter = async ({ model }) => {
  await new Promise((r) => setTimeout(r, 800))
  return { ok: false, error: 'mock writer', model, estCredits: 0 }
}

// A stand-in question router: always unsure, so only our own rules answer in dev mode (free).
export const mockRouter: AskRouter = async () => ({ ok: false, error: 'mock router', estCredits: 0 })
