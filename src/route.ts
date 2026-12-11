import { useEffect, useState } from 'react'
import type { Tab } from './components/BottomNav'

export type Route =
  | { name: 'heute' | 'kalender' | 'einkauf' | 'einstellungen' }
  | { name: 'vorrat' }
  | { name: 'woche'; day?: string }
  | { name: 'waehlen'; day: string }
  | { name: 'rezepte' }
  | { name: 'rezept'; id: string }
  | { name: 'rezept-bearbeiten'; id: string | null; day?: string }

export function parse(hash: string): Route {
  const [path, query] = hash.replace(/^#\/?/, '').split('?')
  const parts = path.split('/').filter(Boolean)
  const q = new URLSearchParams(query ?? '')
  switch (parts[0]) {
    case 'kalender':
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
      if (parts[1] === 'neu') return { name: 'rezept-bearbeiten', id: null, day: q.get('tag') ?? undefined }
      if (parts[1] && parts[2] === 'bearbeiten') return { name: 'rezept-bearbeiten', id: parts[1] }
      if (parts[1]) return { name: 'rezept', id: parts[1] }
  }
  return { name: 'heute' }
}

export function tabOf(r: Route): Tab {
  if (r.name === 'waehlen' || r.name === 'rezepte' || r.name === 'rezept' || r.name === 'rezept-bearbeiten') return 'woche'
  if (r.name === 'vorrat') return 'einkauf'
  return r.name
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parse(window.location.hash))
  useEffect(() => {
    const on = () => {
      setRoute(parse(window.location.hash))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

export function go(path: string) {
  window.location.hash = path
}
