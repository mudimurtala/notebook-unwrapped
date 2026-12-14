const time = new Intl.DateTimeFormat('en-NG', { timeZone: 'Africa/Lagos', hour: 'numeric', minute: '2-digit', hour12: true })
const day = new Intl.DateTimeFormat('en-NG', { timeZone: 'Africa/Lagos', weekday: 'short', day: 'numeric', month: 'short' })
const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' })

/** "Today, 4:33 am", "Yesterday, 9:10 pm" or "Fri 11 Dec, 9:10 pm", in Lagos time. */
export function formatWhen(iso: string, now = new Date()): string {
  const when = new Date(iso)
  const t = time.format(when).toLowerCase()
  const d = ymd.format(when)
  if (d === ymd.format(now)) return `Today, ${t}`
  if (d === ymd.format(new Date(now.getTime() - 86_400_000))) return `Yesterday, ${t}`
  return `${day.format(when).replace(',', '')}, ${t}`
}
