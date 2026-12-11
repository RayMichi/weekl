import { createClient } from '@supabase/supabase-js'

// Beides ist öffentlich (landet ohnehin im App-Code). Geheime Schlüssel gehören NIE hier hinein.
const URL = import.meta.env.VITE_SUPABASE_URL ?? 'https://nkglauolmhbzkuyssker.supabase.co'
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_t8rnFUsDHZ_QwXo_9YdsFw_CwwAlxhx'

export const isConfigured = KEY.length > 0

export const supabase = createClient(URL, KEY || 'missing-key', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
})

export type Member = {
  household_id: string
  user_id: string
  display_name: string
  color: string
  accent: string
  theme: 'system' | 'light' | 'dark'
  role: 'owner' | 'member'
}

export type Household = {
  id: string
  name: string
  vegetarian: boolean
  prefer_bio: boolean
  no_wheat: boolean
  low_sugar: boolean
  default_servings: number
  shopping_days: number
  weather_place?: string | null
  weather_lat?: number | null
  weather_lon?: number | null
}

/** Fehlermeldungen aus der Datenbank etwas freundlicher machen. */
export function niceError(e: unknown): string {
  const msg = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e)
  if (/Invalid login credentials/i.test(msg)) return 'E-Mail oder Passwort stimmt nicht.'
  if (/Email not confirmed/i.test(msg)) return 'Bitte bestätige zuerst deine E-Mail über den Link in der Mail.'
  if (/already registered/i.test(msg)) return 'Für diese E-Mail gibt es schon ein Konto. Melde dich an.'
  if (/Password should be/i.test(msg)) return 'Das Passwort ist zu kurz.'
  if (/rate limit/i.test(msg)) return 'Zu viele Versuche. Bitte warte kurz.'
  return msg
}
