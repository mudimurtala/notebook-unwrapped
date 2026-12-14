import type { Facts } from './facts'
import { itemIcon } from './icons'
import type { SlideId } from './story'

/** How many item pictures can float around one slide (one per corner, one on the top edge). */
export const MAX_FLOATING_ICONS = 5

/** Whether a slide waits for the trader (a game to play) before it moves on by itself. */
export function isInteractive(id: SlideId, facts: Facts): boolean {
  return id === 'sales_total' || (id === 'top_item' && facts.topSales.length >= 3)
}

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
  return pick.slice(0, MAX_FLOATING_ICONS)
}
