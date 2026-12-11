import { useState, type FormEvent } from 'react'
import { MONTHS, WEEKDAYS, dayKey, fromKey } from '../dates'
import { REPEATS, hhmm, type Repeat } from '../events'
import { back } from '../route'
import { niceError } from '../supabase'
import type { EventDraft, EventsData } from '../useEvents'
import { useToday } from '../useToday'

type Props = { ev: EventsData; myId: string | undefined; id: string | null; day?: string }

export function Termin({ ev, myId, id, day }: Props) {
  const today = useToday()
  const existing = id ? ev.events?.find((e) => e.id === id) : undefined
  const fallback = `/kalender/${day ?? dayKey(today)}`

  if (id && ev.events === null) return <p className="muted">Lade …</p>
  if (id && !existing)
    return (
      <>
        <Header title="Termin nicht gefunden" fallback={fallback} />
        <p className="muted small">Vielleicht wurde er gelöscht.</p>
      </>
    )

  const initial: EventDraft = existing
    ? { ...existing, start_time: hhmm(existing.start_time) || null, end_time: hhmm(existing.end_time) || null }
    : {
        title: '',
        day: day ?? dayKey(today),
        end_day: null,
        start_time: null,
        end_time: null,
        participants: myId ? [myId] : [],
        repeat: 'none',
        repeat_until: null,
        note: null,
      }
  return <Form key={id ?? 'neu'} ev={ev} initial={initial} fallback={fallback} />
}

function Header({ title, fallback }: { title: string; fallback: string }) {
  return (
    <header className="back-header">
      <button type="button" className="icon-btn" aria-label="Zurück" onClick={() => back(fallback)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M15 6l-6 6 6 6" /></svg>
      </button>
      <h1 className="title-m">{title}</h1>
    </header>
  )
}

function Form({ ev, initial, fallback }: { ev: EventsData; initial: EventDraft; fallback: string }) {
  const [d, setD] = useState<EventDraft>(initial)
  const [allDay, setAllDay] = useState(!!initial.id && !initial.start_time)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = <K extends keyof EventDraft>(k: K, v: EventDraft[K]) => setD((x) => ({ ...x, [k]: v }))
  const date = fromKey(d.day)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!d.title.trim()) return setError('Bitte gib einen Titel ein.')
    if (!allDay && !d.start_time) return setError('Bitte gib eine Uhrzeit an oder stell auf ganztägig.')
    if (!allDay && d.end_time && d.start_time && d.end_time < d.start_time) return setError('Das Ende liegt vor dem Beginn.')
    setBusy(true)
    setError('')
    try {
      await ev.save(allDay ? { ...d, start_time: null, end_time: null } : { ...d, end_day: null })
      back(fallback)
    } catch (err) {
      setError(niceError(err))
      setBusy(false)
    }
  }
  async function remove() {
    if (!d.id) return
    const series = d.repeat !== 'none' ? ' Das löscht alle Wiederholungen.' : ''
    if (!window.confirm(`„${d.title}“ löschen?${series}`)) return
    setBusy(true)
    try {
      await ev.remove(d.id)
      back(fallback)
    } catch (err) {
      setError(niceError(err))
      setBusy(false)
    }
  }

  return (
    <form className="stack-10" onSubmit={submit}>
      <Header title={d.id ? 'Termin bearbeiten' : 'Neuer Termin'} fallback={fallback} />

      <section className="card stack-10">
        <label htmlFor="tt" className="strong">Titel</label>
        <input id="tt" className="input" required maxLength={120} value={d.title} onChange={(e) => set('title', e.target.value)} placeholder="z. B. Kinderarzt, Elternabend" autoFocus={!d.id} />

        <span className="strong">Wer ist dabei?</span>
        <div className="person-chips">
          <button type="button" className={`toggle-chip person-chip${d.participants.length === 0 ? ' on' : ''}`} aria-pressed={d.participants.length === 0} onClick={() => set('participants', [])}>
            Ganze Familie
          </button>
          {ev.people.map((p) => {
            const on = d.participants.includes(p.id)
            return (
              <button
                type="button"
                key={p.id}
                className={`toggle-chip person-chip${on ? ' on' : ''}`}
                aria-pressed={on}
                onClick={() => set('participants', on ? d.participants.filter((x) => x !== p.id) : [...d.participants, p.id])}
              >
                <span className="swatch" style={{ background: on ? '#fff' : p.color }} aria-hidden="true" />
                {p.name}
              </button>
            )
          })}
        </div>
        <p className="muted tiny">Weitere Personen, z. B. Kinder, legst du unter Einstellungen › Familie an.</p>
      </section>

      <section className="card stack-10">
        <div className="settings-row plain">
          <span className="strong">Ganztägig</span>
          <button type="button" role="switch" aria-checked={allDay} aria-label="Ganztägig" className={`switch${allDay ? ' on' : ''}`} onClick={() => setAllDay(!allDay)}>
            <span />
          </button>
        </div>
        <div className={allDay ? 'time-row' : 'stack-8'}>
          <div className="stack-8">
            <label htmlFor="td" className="strong">{allDay ? 'Von' : 'Datum'}</label>
            <input id="td" className="input" type="date" required value={d.day} onChange={(e) => e.target.value && set('day', e.target.value)} />
          </div>
          {allDay && (
            <div className="stack-8">
              <label htmlFor="te" className="strong">Bis (optional)</label>
              <input id="te" className="input" type="date" min={d.day} value={d.end_day ?? ''} onChange={(e) => set('end_day', e.target.value || null)} />
            </div>
          )}
        </div>
        {!allDay && (
          <div className="time-row">
            <div className="stack-8">
              <label htmlFor="ts" className="strong">Beginn</label>
              <input id="ts" className="input" type="time" required value={d.start_time ?? ''} onChange={(e) => set('start_time', e.target.value || null)} />
            </div>
            <div className="stack-8">
              <label htmlFor="tz" className="strong">Ende (optional)</label>
              <input id="tz" className="input" type="time" value={d.end_time ?? ''} onChange={(e) => set('end_time', e.target.value || null)} />
            </div>
          </div>
        )}
        <p className="muted tiny">{WEEKDAYS[date.getDay()]}, {date.getDate()}. {MONTHS[date.getMonth()]} {date.getFullYear()}</p>
      </section>

      <section className="card stack-10">
        <span className="strong">Wiederholen</span>
        <div className="segmented">
          {REPEATS.map((r) => (
            <button type="button" key={r.id} className={d.repeat === r.id ? 'on' : ''} aria-pressed={d.repeat === r.id} onClick={() => set('repeat', r.id as Repeat)}>
              {r.label}
            </button>
          ))}
        </div>
        {d.repeat !== 'none' && (
          <div className="stack-8">
            <label htmlFor="tu" className="strong">Endet am (optional)</label>
            <input id="tu" className="input" type="date" min={d.day} value={d.repeat_until ?? ''} onChange={(e) => set('repeat_until', e.target.value || null)} />
          </div>
        )}
      </section>

      <section className="card stack-10">
        <label htmlFor="tn" className="strong">Notiz</label>
        <textarea id="tn" className="input textarea" rows={3} value={d.note ?? ''} onChange={(e) => set('note', e.target.value)} placeholder="Ort, mitbringen, …" />
      </section>

      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Speichere …' : 'Speichern'}</button>
      {d.id && <button type="button" className="btn btn-ghost danger" onClick={remove} disabled={busy}>Termin löschen</button>}
    </form>
  )
}
