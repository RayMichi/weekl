export const ACCENTS = [
  { id: 'blau', name: 'Apple-Blau', hex: '#0066CC' },
  { id: 'gruen', name: 'Grün', hex: '#2E6B4E' },
  { id: 'terracotta', name: 'Terracotta', hex: '#B4501F' },
  { id: 'lila', name: 'Lila', hex: '#6B4FB5' },
  { id: 'graphit', name: 'Graphit', hex: '#3A3F45' },
] as const

export type AccentId = (typeof ACCENTS)[number]['id']

const KEY = 'weekl.accent'

export function toAccentId(v: string | null | undefined): AccentId {
  return ACCENTS.some((a) => a.id === v) ? (v as AccentId) : 'blau'
}

/** Setzt die Farbe sofort und merkt sie sich auf dem Gerät (für den nächsten Start vor dem Laden). */
export function applyAccent(id: AccentId) {
  const accent = ACCENTS.find((a) => a.id === id) ?? ACCENTS[0]
  document.documentElement.style.setProperty('--accent', accent.hex)
  localStorage.setItem(KEY, id)
}

export function cachedAccent(): AccentId {
  return toAccentId(localStorage.getItem(KEY))
}
