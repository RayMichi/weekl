import type { ReactNode } from 'react'
import { BagIcon, CalendarIcon, SlidersIcon, SunIcon, WeekIcon } from './Icons'

export type Tab = 'kalender' | 'woche' | 'heute' | 'einkauf' | 'einstellungen'

const ITEMS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'kalender', label: 'Kalender', icon: <CalendarIcon /> },
  { id: 'woche', label: 'Woche', icon: <WeekIcon /> },
  { id: 'heute', label: 'Heute', icon: <SunIcon size={26} strokeWidth={2} /> },
  { id: 'einkauf', label: 'Einkauf', icon: <BagIcon /> },
  { id: 'einstellungen', label: 'Einstellungen', icon: <SlidersIcon /> },
]

export function BottomNav({ active }: { active: Tab }) {
  return (
    <nav className="bottom-nav" aria-label="Hauptnavigation">
      {ITEMS.map((item) => {
        const isActive = item.id === active
        const isCenter = item.id === 'heute'
        return (
          <a
            key={item.id}
            href={`#/${item.id}`}
            className={`nav-item${isCenter ? ' nav-center' : ''}${isActive ? ' active' : ''}`}
            aria-current={isActive ? 'page' : undefined}
          >
            <span className="nav-icon">{item.icon}</span>
            {item.label}
          </a>
        )
      })}
    </nav>
  )
}
