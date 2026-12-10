import { useEffect, useState } from 'react'

/** Aktuelles Datum, aktualisiert sich jede Minute (z. B. nach Mitternacht). */
export function useToday(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(id)
  }, [])
  return now
}
