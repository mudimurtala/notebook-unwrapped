// Notebooks this phone owns, kept in the browser (ADR 0006). Storage can be missing or full, so every access is guarded.

export type SavedNotebook = { slug: string; shopName: string; ownerKey: string; createdAt: string }

const KEY = 'nu-notebooks'

export function savedNotebooks(): SavedNotebook[] {
  try {
    const raw = localStorage.getItem(KEY)
    const list = raw ? (JSON.parse(raw) as SavedNotebook[]) : []
    return Array.isArray(list) ? list.filter((n) => n && n.slug && n.ownerKey) : []
  } catch {
    return []
  }
}

export function saveNotebook(n: SavedNotebook) {
  try {
    const rest = savedNotebooks().filter((x) => x.slug !== n.slug)
    localStorage.setItem(KEY, JSON.stringify([n, ...rest]))
  } catch {
    // Private mode or full storage: the notebook still works until the tab closes.
  }
}

export function forgetNotebook(slug: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify(savedNotebooks().filter((x) => x.slug !== slug)))
  } catch {
    // Nothing to do.
  }
}

export function ownerKeyFor(slug: string): string | null {
  return savedNotebooks().find((n) => n.slug === slug)?.ownerKey ?? null
}
