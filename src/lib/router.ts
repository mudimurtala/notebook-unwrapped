import { useEffect, useState } from 'react'

// A tiny router: the app has a handful of screens, so no library is needed.
// It remembers where each screen was scrolled, so the phone's back button returns to the same spot.

const scrollFor = new Map<string, number>()
if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) window.history.scrollRestoration = 'manual'

export function navigate(path: string, { replace = false } = {}) {
  if (path === window.location.pathname) return
  scrollFor.set(window.location.pathname, window.scrollY)
  if (replace) window.history.replaceState(null, '', path)
  else window.history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate', { state: 'app' }))
  window.scrollTo(0, 0)
}

export function usePath() {
  const [path, setPath] = useState(window.location.pathname)
  useEffect(() => {
    const update = (e: PopStateEvent) => {
      const next = window.location.pathname
      setPath(next)
      // Back or forward from the browser: put the screen back where it was once it has drawn.
      if (e.state !== 'app') requestAnimationFrame(() => window.scrollTo(0, scrollFor.get(next) ?? 0))
    }
    window.addEventListener('popstate', update)
    return () => window.removeEventListener('popstate', update)
  }, [])
  return path
}
