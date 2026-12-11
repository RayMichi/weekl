import { useState, type FormEvent } from 'react'
import { MONTHS, WEEKDAYS, addDays, dayKey, daysBetween, fromKey } from '../dates'
import { REPEATS, hhmm, occurrenceStart, type CalEvent, type Repeat } from '../events'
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

  // Bei Serien: das angetippte Vorkommen bearbeiten
  const occ = existing && existing.repeat !== 'none' ? (day ? occurrenceStart(existing, fromKey(day)) : null) ?? existing.day : existing?.day
  const shiftTo = (k: string | null) => (k && existing && occ ? dayKey(addDays(fromKey(k), daysBetween(fromKey(existing.day), fromKey(occ)))) : k)
  const initial: EventDraft = existing
    ? {
        ...existing,
        day: occ ?? existing.day,
        end_day: shiftTo(existing.end_day),
        start_time: hhmm(existing.start_time) || null,
        end_time: hhmm(existing.end_time) || null,
      }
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
  return <Form key={id ?? 'neu'} ev={ev} initial={initial} series={existing && existing.repeat !== 'none' ? existing : undefined} fallback={fallback} />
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

type Ask = { kind: 'save' | 'delete' } | null

function Form({ ev, initial, series, fallback }: { ev: EventsData; initial: EventDraft; series?: CalEvent; fallback: string }) {
  const [ask, setAsk] = useState<Ask>(null)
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
    if (series) return setAsk({ kind: 'save' })
    run(() => ev.save(clean()))
  }
  const clean = (): EventDraft => (allDay ? { ...d, start_time: null, end_time: null } : { ...d, end_day: null })

  async function run(fn: () => Promise<void>) {
    setAsk(null)
    setBusy(true)
    setError('')
    try {
      await fn()
      back(fallback)
    } catch (err) {
      setError(niceError(err))
      setBusy(false)
    }
  }

  /** Ganze Serie speichern: Datumsänderung am Vorkommen auf den Serienstart übertragen. */
  function saveSeries() {
    if (!series) return
    const c = clean()
    const shift = daysBetween(fromKey(initial.day), fromKey(c.day))
    const start = dayKey(addDays(fromKey(series.day), shift))
    const end = c.end_day ? dayKey(addDays(fromKey(start), daysBetween(fromKey(c.day), fromKey(c.end_day)))) : null
    run(() => ev.save({ ...c, day: start, end_day: end }))
  }

  function remove() {
    if (!d.id) return
    if (series) return setAsk({ kind: 'delete' })
    if (!window.confirm(`„${d.title}“ löschen?`)) return
    run(() => ev.remove(d.id!))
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

      {ask && series && (
        <div className="sheet-backdrop" onClick={() => setAsk(null)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="ask-title" onClick={(e) => e.stopPropagation()}>
            <h2 id="ask-title" className="title-s">{ask.kind === 'save' ? 'Änderung speichern für …' : `„${d.title}“ löschen`}</h2>
            <p className="muted small">Das ist ein Serientermin.</p>
            <button
              type="button"
              className="btn btn-soft"
              onClick={() => run(() => (ask.kind === 'save' ? ev.saveOccurrence(series.id, initial.day, clean()) : ev.skip(series.id, initial.day)))}
            >
              Nur diesen Termin ({fromKey(initial.day).getDate()}. {MONTHS[fromKey(initial.day).getMonth()]})
            </button>
            <button type="button" className={`btn ${ask.kind === 'delete' ? 'btn-danger' : 'btn-primary'}`} onClick={() => (ask.kind === 'save' ? saveSeries() : run(() => ev.remove(series.id)))}>
              Alle Termine der Serie
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setAsk(null)}>Abbrechen</button>
          </div>
        </div>
      )}
    </form>
  )
}
