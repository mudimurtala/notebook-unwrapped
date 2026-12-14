import type { Facts } from '../../core/unwrap/facts'
import { formatNaira } from '../../core/money'
import { itemIcon } from '../../core/unwrap/icons'
import type { Story } from '../../core/unwrap/story'

// The share card for WhatsApp Status, drawn on a canvas so it needs no library and works offline.
// 1080 x 1920 (9:16, the shape of a Status). Same look as the design system ShareCard: green band,
// gold edge, ruled notebook body with the red margin line, numbers in biro blue.

const W = 1080
const H = 1920
const C = { paper: '#f8f9f4', rule: '#b9cdeb', margin: '#d94a4f', ink: '#1e3a9e', text: '#1c1f26', muted: '#5a6070', cover: '#0b6b4f', gold: '#f2b40c' }
const HAND = '"Kalam", "Segoe Print", cursive'
const SANS = '"Schibsted Grotesk", system-ui, sans-serif'

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let current = ''
  for (const w of words) {
    const next = current ? `${current} ${w}` : w
    if (ctx.measureText(next).width > maxWidth && current) {
      lines.push(current)
      current = w
    } else current = next
  }
  if (current) lines.push(current)
  return lines
}

/** Fits text on one line by shrinking it, down to a floor. Returns the size used. */
function fit(ctx: CanvasRenderingContext2D, text: string, font: (px: number) => string, start: number, min: number, maxWidth: number) {
  let px = start
  ctx.font = font(px)
  while (px > min && ctx.measureText(text).width > maxWidth) {
    px -= 4
    ctx.font = font(px)
  }
  return px
}

export async function drawShareCard(facts: Facts, story: Story): Promise<HTMLCanvasElement> {
  if (document.fonts) {
    await Promise.all([document.fonts.load(`700 120px ${HAND}`), document.fonts.load(`400 48px ${HAND}`), document.fonts.load(`700 48px ${SANS}`), document.fonts.load(`500 40px ${SANS}`)]).catch(() => undefined)
  }
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This phone cannot draw the card.')
  const p = story.language === 'pidgin'

  // Body: paper, rules, margin
  ctx.fillStyle = C.paper
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = C.rule
  for (let y = 420; y < H - 160; y += 72) ctx.fillRect(0, y, W, 2)
  ctx.fillStyle = C.margin
  ctx.fillRect(130, 330, 4, H - 490)

  // Band with gold edge
  ctx.fillStyle = C.cover
  ctx.fillRect(0, 0, W, 330)
  ctx.fillStyle = C.gold
  ctx.fillRect(0, 318, W, 18)
  ctx.fillRect(W - 190, 0, 48, 336) // ribbon tail
  ctx.fillStyle = '#ffffff'
  ctx.font = `600 40px ${SANS}`
  ctx.fillText(p ? 'My notebook don open' : 'My notebook, unwrapped', 72, 110)
  const nameSize = fit(ctx, facts.shopName, (px) => `700 ${px}px ${HAND}`, 92, 52, W - 330)
  ctx.font = `700 ${nameSize}px ${HAND}`
  ctx.fillText(facts.shopName, 72, 230)

  const x = 176
  const maxW = W - x - 80
  let y = 520

  const block = (label: string, value: string, size: number) => {
    ctx.fillStyle = C.muted
    ctx.font = `500 40px ${SANS}`
    ctx.fillText(label, x, y)
    y += size + 16
    ctx.fillStyle = C.ink
    const px = fit(ctx, value, (n) => `700 ${n}px ${HAND}`, size, 56, maxW)
    ctx.font = `700 ${px}px ${HAND}`
    ctx.fillText(value, x, y)
    y += 120
  }

  if (facts.salesKobo > 0) block(p ? 'Wetin I sell' : 'Total sales', formatNaira(facts.salesKobo), 150)
  else block(p ? 'Wetin I spend for shop' : 'Spent on the shop', formatNaira(facts.expensesKobo), 150)
  if (facts.topSales[0]) block(p ? 'Wetin carry my shop' : 'My top seller', `${itemIcon(facts.topSales[0].item)} ${facts.topSales[0].item}`, 96)
  else if (facts.topExpenses[0]) block(p ? 'Wetin chop money pass' : 'Biggest expense', `${itemIcon(facts.topExpenses[0].item, 'expense')} ${facts.topExpenses[0].item}`, 96)
  block(p ? 'Lines for my notebook' : 'Lines in my notebook', facts.lines.toLocaleString('en-NG'), 96)

  // Personality stamp
  const cy = Math.max(y + 170, 1450)
  ctx.save()
  ctx.translate(W / 2 + 40, cy)
  ctx.rotate(-0.07)
  ctx.strokeStyle = C.gold
  ctx.lineWidth = 12
  ctx.beginPath()
  ctx.roundRect(-400, -150, 800, 300, 40)
  ctx.stroke()
  ctx.fillStyle = C.text
  ctx.textAlign = 'center'
  ctx.font = `500 38px ${SANS}`
  ctx.fillText(p ? 'I be' : 'I am', 0, -66)
  ctx.fillStyle = C.ink
  const lines = (() => {
    ctx.font = `700 76px ${HAND}`
    return wrap(ctx, story.personality.name, 720).slice(0, 2)
  })()
  lines.forEach((l, i) => ctx.fillText(l, 0, lines.length === 1 ? 40 : 10 + i * 84))
  ctx.restore()

  // Footer
  ctx.fillStyle = C.cover
  ctx.fillRect(0, H - 160, W, 160)
  ctx.fillStyle = '#ffffff'
  ctx.font = `600 40px ${SANS}`
  ctx.textAlign = 'center'
  ctx.fillText('notebook-unwrapped.netlify.app', W / 2, H - 66)
  return canvas
}

/** Opens the phone's share sheet with the card (WhatsApp shows up there), or downloads it where sharing files is not supported. */
export async function shareCard(canvas: HTMLCanvasElement, shopName: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('This phone cannot save the card.')
  const file = new File([blob], 'notebook-unwrapped.png', { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: `${shopName}: notebook unwrapped` })
      return 'shared'
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled'
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'notebook-unwrapped.png'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
  return 'downloaded'
}
