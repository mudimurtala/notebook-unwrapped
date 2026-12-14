import { describe, expect, it } from 'vitest'
import { itemIcon } from './icons'

describe('itemIcon', () => {
  it('knows the items from the real test pages', () => {
    const seen = {
      Rice: '🍚', Maggi: '🍲', Indomie: '🍜', 'Peak milk': '🥛', Eggs: '🥚', Semovita: '🥣', 'Kings oil': '🫗', Sugar: '🍬', Bournvita: '☕', Spaghetti: '🍝',
      'Restock, Ipata market': '📦', 'Shop rent, December': '🏠', Transport: '🚌', 'Nylon bags': '🛍️', 'Light bill': '💡',
      'Tecno Screenguard': '📱', 'Nokia phone': '📱', Earpod: '🎧', 'Type C cable': '🔌', 'Oraimo Speaker': '🔊', 'Oraimo eyepiece': '👓',
      'Rentage (6mms)': '🏠', Counter: '🪑', 'Grinding Engine': '⚙️', Garri: '🥣', Pepper: '🌶️', Tatashi: '🫑', Egusi: '🍈', Ogbono: '🥜',
      Crayfish: '🦐', 'Stock fish': '🐟', 'Fresh fish': '🐟', Okazi: '🥬', Baskets: '🧺', Salt: '🧂', Selophine: '🛍️', Matches: '🔥', Keys: '🔑',
      Transporting: '🚌', Onions: '🧅', Table: '🪑', 'Jerican for oil': '🛢️', 'Tin tomato': '🥫', 'Fresh tomatoes': '🍅', 'Red oil': '🫗', 'G/oil': '🫗',
    }
    for (const [item, icon] of Object.entries(seen)) expect([item, itemIcon(item)]).toEqual([item, icon])
  })
  it('does not match short words hiding inside longer ones', () => {
    expect(itemIcon('Restock, Ipata market')).toBe('📦') // "ata" (pepper) inside Ipata
    expect(itemIcon('Turkey')).toBe('🍗') // not "key"
    expect(itemIcon('Lighter')).toBe('🔥') // not light bill
    expect(itemIcon('Business card')).toBe('🛒') // not bus
    expect(itemIcon('Current bill')).toBe('🛒') // not rent
    expect(itemIcon('Cabbage')).toBe('🛒') // not bag
    expect(itemIcon('Oraimo Speaker')).toBe('🔊') // not Peak milk
  })
  it('falls back by kind', () => {
    expect(itemIcon('Something new')).toBe('🛒')
    expect(itemIcon('Something new', 'expense')).toBe('💸')
  })
})
