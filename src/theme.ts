import { useEffect, useState } from 'react'

export const ACCENTS = [
  { id: 'blau', name: 'Apple-Blau', hex: '#0066CC' },
  { id: 'gruen', name: 'Grün', hex: '#2E6B4E' },
  { id: 'terracotta', name: 'Terracotta', hex: '#B4501F' },
  { id: 'lila', name: 'Lila', hex: '#6B4FB5' },
  { id: 'graphit', name: 'Graphit', hex: '#3A3F45' },
] as const

export type AccentId = (typeof ACCENTS)[number]['id']

const KEY = 'weekl.accent'

function applyAccent(id: AccentId) {
  const accent = ACCENTS.find((a) => a.id === id) ?? ACCENTS[0]
  document.documentElement.style.setProperty('--accent', accent.hex)
}

/** Akzentfarbe: vorerst auf dem Gerät gespeichert, ab Phase 2 im Familienkonto. */
export function useAccent() {
  const [accent, setAccent] = useState<AccentId>(() => {
    const saved = localStorage.getItem(KEY) as AccentId | null
    return saved && ACCENTS.some((a) => a.id === saved) ? saved : 'blau'
  })
  useEffect(() => {
    applyAccent(accent)
    localStorage.setItem(KEY, accent)
  }, [accent])
  return [accent, setAccent] as const
}
