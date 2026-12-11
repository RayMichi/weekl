import { useEffect, useState } from 'react'

// Wetterdaten von Open-Meteo: kostenlos, ohne Schlüssel, keine Anmeldung.
export type Place = { name: string; lat: number; lon: number }

export type Weather = {
  temp: number
  code: number
  isDay: boolean
  max: number
  min: number
  rain: number | null
  tomorrow: { code: number; max: number; min: number; rain: number | null } | null
  at: number
}

export async function searchPlaces(q: string): Promise<Place[]> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=de&format=json`
  const res = await fetch(url)
  if (!res.ok) throw new Error('Ortssuche gerade nicht erreichbar.')
  const json = (await res.json()) as { results?: { name: string; latitude: number; longitude: number; admin1?: string; country?: string }[] }
  return (json.results ?? []).map((r) => ({
    name: [r.name, r.admin1 && r.admin1 !== r.name ? r.admin1 : null, r.country].filter(Boolean).join(', '),
    lat: r.latitude,
    lon: r.longitude,
  }))
}

const CACHE_MS = 30 * 60 * 1000
const cacheKey = (p: Place) => `weekl.weather.${p.lat.toFixed(2)},${p.lon.toFixed(2)}`

async function fetchWeather(p: Place): Promise<Weather> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}` +
    '&current=temperature_2m,weather_code,is_day' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
    '&timezone=auto&forecast_days=2'
  const res = await fetch(url)
  if (!res.ok) throw new Error('Wetter gerade nicht erreichbar.')
  const j = await res.json()
  const d = j.daily
  return {
    temp: j.current.temperature_2m,
    code: j.current.weather_code,
    isDay: j.current.is_day === 1,
    max: d.temperature_2m_max[0],
    min: d.temperature_2m_min[0],
    rain: d.precipitation_probability_max?.[0] ?? null,
    tomorrow: d.time.length > 1 ? { code: d.weather_code[1], max: d.temperature_2m_max[1], min: d.temperature_2m_min[1], rain: d.precipitation_probability_max?.[1] ?? null } : null,
    at: Date.now(),
  }
}

function readCache(p: Place): Weather | null {
  try {
    const w = JSON.parse(localStorage.getItem(cacheKey(p)) ?? 'null') as Weather | null
    return w && Date.now() - w.at < CACHE_MS ? w : null
  } catch {
    return null
  }
}

export function useWeather(place: Place | null) {
  const [state, setState] = useState<{ key: string; weather: Weather | null; error: string | null } | null>(null)
  const key = place ? cacheKey(place) : ''
  const lat = place?.lat
  const lon = place?.lon

  useEffect(() => {
    if (lat == null || lon == null) return
    const p = { name: '', lat, lon }
    let alive = true
    const load = () => {
      const cached = readCache(p)
      if (cached) {
        setState({ key: cacheKey(p), weather: cached, error: null })
        return
      }
      fetchWeather(p)
        .then((w) => {
          localStorage.setItem(cacheKey(p), JSON.stringify(w))
          if (alive) setState({ key: cacheKey(p), weather: w, error: null })
        })
        .catch((e: unknown) => {
          if (alive) setState((s) => ({ key: cacheKey(p), weather: s?.key === cacheKey(p) ? s.weather : null, error: e instanceof Error ? e.message : String(e) }))
        })
    }
    load()
    const onVisible = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [lat, lon])

  if (!place || state?.key !== key) return { weather: null, error: null }
  return { weather: state.weather, error: state.error }
}

/** WMO-Wettercodes → Text und Symbol. */
export function describe(code: number, isDay = true): { text: string; icon: string } {
  if (code === 0) return { text: isDay ? 'Sonnig' : 'Klar', icon: isDay ? '☀️' : '🌙' }
  if (code === 1) return { text: 'Überwiegend klar', icon: isDay ? '🌤️' : '🌙' }
  if (code === 2) return { text: 'Teilweise bewölkt', icon: '⛅' }
  if (code === 3) return { text: 'Bewölkt', icon: '☁️' }
  if (code === 45 || code === 48) return { text: 'Nebel', icon: '🌫️' }
  if (code >= 51 && code <= 57) return { text: 'Nieselregen', icon: '🌦️' }
  if (code >= 61 && code <= 67) return { text: 'Regen', icon: '🌧️' }
  if (code >= 71 && code <= 77) return { text: 'Schnee', icon: '🌨️' }
  if (code >= 80 && code <= 82) return { text: 'Regenschauer', icon: '🌦️' }
  if (code === 85 || code === 86) return { text: 'Schneeschauer', icon: '🌨️' }
  if (code >= 95) return { text: 'Gewitter', icon: '⛈️' }
  return { text: 'Wetter', icon: '🌡️' }
}
