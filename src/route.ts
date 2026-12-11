import { useEffect, useState } from 'react'
import type { Tab } from './components/BottomNav'

export type Route =
  | { name: 'heute' | 'einkauf' | 'einstellungen' }
  | { name: 'kalender'; day?: string }
  | { name: 'termin'; id: string | null; day?: string }
  | { name: 'vorrat' }
  | { name: 'woche'; day?: string }
  | { name: 'waehlen'; day: string }
  | { name: 'rezepte' }
  | { name: 'rezept'; id: string }
  | { name: 'rezept-bearbeiten'; id: string | null; day?: string; imported?: boolean }
  | { name: 'rezept-import'; day?: string }

export function parse(hash: string): Route {
  const [path, query] = hash.replace(/^#\/?/, '').split('?')
  const parts = path.split('/').filter(Boolean)
  const q = new URLSearchParams(query ?? '')
  switch (parts[0]) {
    case 'kalender':
      return { name: 'kalender', day: parts[1] }
    case 'termin':
      if (parts[1] === 'neu') return { name: 'termin', id: null, day: q.get('tag') ?? undefined }
      if (parts[1]) return { name: 'termin', id: parts[1] }
      break
    case 'einkauf':
    case 'einstellungen':
      return { name: parts[0] }
    case 'woche':
      return { name: 'woche', day: parts[1] }
    case 'waehlen':
      if (parts[1]) return { name: 'waehlen', day: parts[1] }
      break
    case 'rezepte':
      return { name: 'rezepte' }
    case 'vorrat':
      return { name: 'vorrat' }
    case 'rezept':
      if (parts[1] === 'neu') return { name: 'rezept-bearbeiten', id: null, day: q.get('tag') ?? undefined, imported: q.get('import') === '1' }
      if (parts[1] === 'import') return { name: 'rezept-import', day: q.get('tag') ?? undefined }
      if (parts[1] && parts[2] === 'bearbeiten') return { name: 'rezept-bearbeiten', id: parts[1] }
      if (parts[1]) return { name: 'rezept', id: parts[1] }
  }
  return { name: 'heute' }
}

export function tabOf(r: Route): Tab {
  if (r.name === 'waehlen' || r.name === 'rezepte' || r.name === 'rezept' || r.name === 'rezept-bearbeiten' || r.name === 'rezept-import') return 'woche'
  if (r.name === 'vorrat') return 'einkauf'
  if (r.name === 'termin') return 'kalender'
  return r.name
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parse(window.location.hash))
  useEffect(() => {
    let last = parse(window.location.hash).name
    const on = () => {
      const next = parse(window.location.hash)
      setRoute(next)
      // Nur bei Wechsel der Seite nach oben scrollen, nicht beim Tag-Antippen im Kalender
      if (next.name !== last || next.name !== 'kalender') window.scrollTo(0, 0)
      last = next.name
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

export function go(path: string) {
  window.location.hash = path
}

/** Hash ändern, ohne einen neuen Eintrag im Verlauf anzulegen. */
export function replace(path: string) {
  window.location.replace(`#${path}`)
}

/** Zurück zur vorherigen Seite, sonst zum angegebenen Ziel. */
export function back(fallback: string) {
  if (window.history.length > 1) window.history.back()
  else go(fallback)
}
