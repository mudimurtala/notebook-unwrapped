import { parseModelText, type PageReader } from '../netlify/lib/read-page'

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

const hausaVoiceNote = {
  type: 'sales',
  currency: 'NGN',
  transcript: 'Yau na sayar da maggi kwali daya akan dubu tara da dari biyar',
  summary: 'Sold one carton of Maggi.',
  lines: [{ item: 'Maggi', qty: 1, unit: 'carton', price: null, amount: 9500, kind: 'sale' }],
}

export const mockReader: PageReader = async ({ mimeType }) => {
  await new Promise((r) => setTimeout(r, 600))
  const page = mimeType.startsWith('audio/') ? hausaVoiceNote : shoppingList
  return parseModelText(JSON.stringify(page), {
    model: 'mock',
    ms: 600,
    usage: { input: 0, output: 0, thinking: 0 },
    estCredits: 0,
  })
}
