type P = { size?: number; strokeWidth?: number }

const base = (size: number, sw: number) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: sw,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
})

export const SunIcon = ({ size = 22, strokeWidth = 1.8 }: P) => (
  <svg {...base(size, strokeWidth)}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
)
export const CalendarIcon = ({ size = 22, strokeWidth = 1.8 }: P) => (
  <svg {...base(size, strokeWidth)}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
)
export const WeekIcon = ({ size = 22, strokeWidth = 1.8 }: P) => (
  <svg {...base(size, strokeWidth)}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16M15 4v16" /></svg>
)
export const BagIcon = ({ size = 22, strokeWidth = 1.8 }: P) => (
  <svg {...base(size, strokeWidth)}><path d="M5 7h14l-1.2 13H6.2L5 7z" /><path d="M9 7a3 3 0 0 1 6 0" /></svg>
)
export const SlidersIcon = ({ size = 22, strokeWidth = 1.8 }: P) => (
  <svg {...base(size, strokeWidth)}><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></svg>
)
export const ChevronLeft = ({ size = 20, strokeWidth = 2 }: P) => (
  <svg {...base(size, strokeWidth)}><path d="M15 6l-6 6 6 6" /></svg>
)
export const ChevronRight = ({ size = 20, strokeWidth = 2 }: P) => (
  <svg {...base(size, strokeWidth)}><path d="M9 6l6 6-6 6" /></svg>
)
export const PlusIcon = ({ size = 20, strokeWidth = 2.2 }: P) => (
  <svg {...base(size, strokeWidth)}><path d="M12 5v14M5 12h14" /></svg>
)
export const BowlIcon = ({ size = 20, strokeWidth = 1.8 }: P) => (
  <svg {...base(size, strokeWidth)}><path d="M4 11h16a8 8 0 0 1-16 0zM8 7c0-1.5 1-2 1-3.5M12 7c0-1.5 1-2 1-3.5M16 7c0-1.5 1-2 1-3.5" /></svg>
)
