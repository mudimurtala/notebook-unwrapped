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

/** Width and height from a JPEG's frame header, or null if it isn't a JPEG we can read. */
export function jpegSize(data: Uint8Array): { width: number; height: number } | null {
  if (data[0] !== 0xff || data[1] !== 0xd8) return null
  let i = 2
  while (i + 9 < data.length) {
    if (data[i] !== 0xff) return null
    const marker = data[i + 1]
    const length = (data[i + 2] << 8) | data[i + 3]
    // SOF0 to SOF15 carry the size, except DHT (C4), JPG (C8) and DAC (CC).
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: (data[i + 5] << 8) | data[i + 6], width: (data[i + 7] << 8) | data[i + 8] }
    }
    i += 2 + length
  }
  return null
}

// Picks a fixture from the photo itself, so every run reads the same way whatever ran before:
// an upright photo is the shopping list, a sideways one is the page written in thousands.
export const mockReader: PageReader = async ({ data, mimeType }) => {
  await new Promise((r) => setTimeout(r, 600))
  const size = jpegSize(data)
  const sideways = size !== null && size.width > size.height
  const page = mimeType.startsWith('audio/') ? hausaVoiceNote : sideways ? thousandsPage : shoppingList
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
