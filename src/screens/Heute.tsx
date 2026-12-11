import { useToday } from '../useToday'
import { MONTHS, WEEKDAYS, addDays, dayKey, greeting, isoWeek } from '../dates'
import { recipeMeta } from '../recipeMeta'
import type { FamilyData } from '../useFamilyData'
import type { Household } from '../supabase'
import type { EventsData } from '../useEvents'
import { eventsOn } from '../events'
import { EventList } from '../components/EventList'
import { describe, useWeather } from '../weather'

function WeatherCard({ household }: { household: Household }) {
  const place =
    household.weather_lat != null && household.weather_lon != null
      ? { name: household.weather_place ?? '', lat: household.weather_lat, lon: household.weather_lon }
      : null
  const { weather, error } = useWeather(place)
  if (!place) {
    return (
      <a className="card weather-card" href="#/einstellungen">
        <span className="weather-icon" aria-hidden="true">🌤️</span>
        <span className="stack-2">
          <span className="strong">Wetter anzeigen</span>
          <span className="muted small">Ort in den Einstellungen festlegen →</span>
        </span>
      </a>
    )
  }
  const short = place.name.split(',')[0]
  if (!weather) {
    return (
      <section className="card weather-card" aria-label="Wetter">
        <span className="weather-icon" aria-hidden="true">🌡️</span>
        <span className="muted small">{error ?? `Wetter für ${short} lädt …`}</span>
      </section>
    )
  }
  const now = describe(weather.code, weather.isDay)
  const tm = weather.tomorrow ? describe(weather.tomorrow.code) : null
  const r = (n: number) => Math.round(n)
  return (
    <section className="card weather-card" aria-label={`Wetter in ${short}`}>
      <span className="weather-icon" aria-hidden="true">{now.icon}</span>
      <span className="stack-2" style={{ flex: 1, minWidth: 0 }}>
        <span className="weather-temp">{r(weather.temp)}°</span>
        <span className="muted small">{now.text} · {short}</span>
      </span>
      <span className="stack-2 weather-side">
        <span className="small strong">↑{r(weather.max)}° ↓{r(weather.min)}°</span>
        {weather.rain != null && <span className="muted tiny">Regen {weather.rain}%</span>}
        {tm && weather.tomorrow && <span className="muted tiny">Morgen {tm.icon} {r(weather.tomorrow.max)}°</span>}
      </span>
    </section>
  )
}

export function Heute({ name, data, ev, myId, household, openItems }: { name: string; data: FamilyData; ev: EventsData; myId: string | undefined; household: Household; openItems: number | null }) {
  const now = useToday()
  const tomorrow = addDays(now, 1)
  const find = (d: Date) => {
    const id = data.plan.find((p) => p.day === dayKey(d))?.recipe_id
    return data.recipes?.find((r) => r.id === id)
  }
  const dinner = find(now)
  const next = find(tomorrow)
  return (
    <>
      <header className="screen-header today-header">
        <div>
          <p className="eyebrow accent-text">{greeting(now)}, {name}</p>
          <h1 className="title-xl">{WEEKDAYS[now.getDay()]}</h1>
          <p className="muted">
            {now.getDate()}. {MONTHS[now.getMonth()]} {now.getFullYear()} · KW {isoWeek(now)}
          </p>
        </div>
        <div className="date-badge" aria-hidden="true">
          <span>{MONTHS[now.getMonth()].slice(0, 3).toUpperCase()}</span>
          <strong>{now.getDate()}</strong>
        </div>
      </header>

      <WeatherCard household={household} />

      <section className="hero-card" aria-label="Abendessen heute">
        <p className="hero-label">HEUTE ABEND</p>
        {dinner ? (
          <>
            <h2 className="hero-title">{dinner.name}</h2>
            <p className="hero-meta">{recipeMeta(dinner)}</p>
            <div className="row gap-8" style={{ justifyContent: 'flex-start' }}>
              <a className="btn btn-on-accent" href={`#/rezept/${dinner.id}`}>Rezept ansehen</a>
              <a className="btn btn-outline-on-accent" href={`#/waehlen/${dayKey(now)}`}>Tauschen</a>
            </div>
          </>
        ) : (
          <>
            <h2 className="hero-title">{data.recipes === null ? 'Lade …' : 'Noch kein Gericht geplant'}</h2>
            <a className="btn btn-on-accent" href={`#/waehlen/${dayKey(now)}`}>Gericht wählen</a>
          </>
        )}
      </section>

      <section className="card" aria-label="Termine heute">
        <div className="card-head">
          <h2 className="title-s">Termine heute</h2>
          <a className="link" href={`#/termin/neu?tag=${dayKey(now)}`}>+ Termin</a>
        </div>
        <EventList people={ev.people} myId={myId} events={eventsOn(ev.events ?? [], now)} day={dayKey(now)} empty={ev.events === null ? 'Lade …' : 'Heute steht nichts an.'} />
      </section>

      <div className="grid-2">
        <a className="card tile" href="#/einkauf">
          <span className="muted small strong">Einkaufsliste</span>
          <span className="tile-big">{openItems === null ? '…' : `${openItems} offen`}</span>
          <span className="link small">Zur Liste →</span>
        </a>
        <a className="card tile" href={`#/woche/${dayKey(tomorrow)}`}>
          <span className="muted small strong">Morgen, {WEEKDAYS[tomorrow.getDay()]}</span>
          <span className="tile-mid">{next ? next.name : 'Noch nichts geplant'}</span>
          <span className="link small">Woche →</span>
        </a>
      </div>
    </>
  )
}
