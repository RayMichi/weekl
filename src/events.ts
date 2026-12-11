import { addDays, daysBetween, dayKey, fromKey } from './dates'

export type Repeat = 'none' | 'weekly' | 'monthly' | 'yearly'

export type CalEvent = {
  id: string
  household_id: string
  title: string
  day: string
  end_day: string | null
  start_time: string | null
  end_time: string | null
  participants: string[]
  repeat: Repeat
  repeat_until: string | null
  note: string | null
  exceptions: string[]
}

export const REPEATS: { id: Repeat; label: string }[] = [
  { id: 'none', label: 'Nie' },
  { id: 'weekly', label: 'Wöchentlich' },
  { id: 'monthly', label: 'Monatlich' },
  { id: 'yearly', label: 'Jährlich' },
]

/** Startet an `start` eine Wiederholung dieses Termins? */
function startsOn(e: CalEvent, start: Date): boolean {
  const first = fromKey(e.day)
  const diff = daysBetween(first, start)
  if (diff < 0) return false
  if (e.repeat_until && dayKey(start) > e.repeat_until) return false
  if (e.exceptions?.includes(dayKey(start))) return false
  switch (e.repeat) {
    case 'none':
      return diff === 0
    case 'weekly':
      return diff % 7 === 0
    case 'monthly':
      return start.getDate() === first.getDate()
    case 'yearly':
      return start.getDate() === first.getDate() && start.getMonth() === first.getMonth()
  }
}

const spanDays = (e: CalEvent) => (e.end_day ? Math.min(daysBetween(fromKey(e.day), fromKey(e.end_day)), 62) : 0)

/** Beginn des Vorkommens, das `date` abdeckt (bei Serien und mehrtägigen Terminen), sonst null. */
export function occurrenceStart(e: CalEvent, date: Date): string | null {
  for (let k = 0; k <= spanDays(e); k++) {
    const s = addDays(date, -k)
    if (startsOn(e, s)) return dayKey(s)
  }
  return null
}

/** Alle Termine, die an `date` stattfinden (inkl. Wiederholungen und mehrtägiger). */
export function eventsOn(events: CalEvent[], date: Date): CalEvent[] {
  const out = events.filter((e) => occurrenceStart(e, date) !== null)
  return out.sort((a, b) => (a.start_time ?? '').localeCompare(b.start_time ?? '') || a.title.localeCompare(b.title))
}

export const hhmm = (t: string | null) => (t ? t.slice(0, 5) : '')

export function timeText(e: CalEvent): string {
  if (!e.start_time) return 'Ganztägig'
  return e.end_time ? `${hhmm(e.start_time)}–${hhmm(e.end_time)}` : hhmm(e.start_time)
}

export type Person = {
  id: string
  household_id: string
  name: string
  color: string
  user_id: string | null
  position: number
}

export const PERSON_COLORS = ['#0066CC', '#7A4FB5', '#2E6B4E', '#B4501F', '#C2185B', '#00838F', '#8A6D1F', '#5F6368']

/** Betrifft der Termin diese Person? Leere Teilnehmerliste = ganze Familie. */
export function involves(e: CalEvent, personId: string | undefined): boolean {
  return e.participants.length === 0 || (!!personId && e.participants.includes(personId))
}

export function participantText(e: CalEvent, people: Person[]): string {
  if (e.participants.length === 0) return 'Ganze Familie'
  const names = e.participants.map((id) => people.find((p) => p.id === id)?.name).filter(Boolean)
  return names.length ? names.join(', ') : 'Ganze Familie'
}

/** Farbe für Punkt und Balken: grau, wenn ich nicht dabei bin. */
export function eventColor(e: CalEvent, people: Person[], myId: string | undefined): string {
  if (!involves(e, myId)) return 'var(--other)'
  if (e.participants.length === 0) return 'var(--warm)'
  const others = e.participants.filter((id) => id !== myId)
  const pick = people.find((p) => p.id === (others[0] ?? e.participants[0]))
  return pick?.color ?? 'var(--accent)'
}
