import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import { PERSON_COLORS, type CalEvent, type Person } from './events'

export type EventDraft = Omit<CalEvent, 'id' | 'household_id' | 'exceptions'> & { id?: string }

/** Termine und Personen der Familie, live synchronisiert. */
export function useEvents(householdId: string) {
  const [events, setEvents] = useState<CalEvent[] | null>(null)
  const [people, setPeople] = useState<Person[]>([])
  const [error, setError] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const load = useCallback(async () => {
    const [e, p] = await Promise.all([
      supabase.from('events').select('*').order('day'),
      supabase.from('family_people').select('*').order('position').order('created_at'),
    ])
    if (e.error) return setError(e.error.message)
    if (p.error) return setError(p.error.message)
    setError(null)
    setEvents(e.data as CalEvent[])
    setPeople(p.data as Person[])
  }, [])

  useEffect(() => {
    // Erstes Laden aus Supabase (asynchron)
    // oxlint-disable-next-line react/set-state-in-effect
    load()
    const later = () => {
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => load(), 250)
    }
    const channel = supabase
      .channel(`events-${householdId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'events', filter: `household_id=eq.${householdId}` }, later)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'family_people', filter: `household_id=eq.${householdId}` }, later)
      // Löschungen kommen bei Supabase ohne Familien-Filter an (nur die ID), daher separat hören
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'events' }, later)
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'family_people' }, later)
      .subscribe()
    const onVisible = () => document.visibilityState === 'visible' && later()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      supabase.removeChannel(channel)
      document.removeEventListener('visibilitychange', onVisible)
      window.clearTimeout(timer.current)
    }
  }, [householdId, load])

  const save = useCallback(
    async (d: EventDraft) => {
      const row = {
        title: d.title.trim(),
        day: d.day,
        end_day: d.end_day && d.end_day > d.day ? d.end_day : null,
        start_time: d.start_time || null,
        end_time: d.start_time && d.end_time ? d.end_time : null,
        participants: d.participants,
        repeat: d.repeat,
        repeat_until: d.repeat !== 'none' ? d.repeat_until || null : null,
        note: d.note?.trim() || null,
        updated_at: new Date().toISOString(),
      }
      const res = d.id
        ? await supabase.from('events').update(row).eq('id', d.id)
        : await supabase.from('events').insert({ ...row, household_id: householdId })
      if (res.error) throw res.error
      await load()
    },
    [householdId, load],
  )

  /** Ein einzelnes Vorkommen einer Serie auslassen. */
  const skip = useCallback(
    async (id: string, day: string) => {
      const e = events?.find((x) => x.id === id)
      if (!e) return
      const { error } = await supabase
        .from('events')
        .update({ exceptions: [...new Set([...(e.exceptions ?? []), day])], updated_at: new Date().toISOString() })
        .eq('id', id)
      if (error) throw error
      await load()
    },
    [events, load],
  )

  /** Nur dieses Vorkommen ändern: aus der Serie nehmen und als Einzeltermin speichern. */
  const saveOccurrence = useCallback(
    async (seriesId: string, day: string, d: EventDraft) => {
      await skip(seriesId, day)
      await save({ ...d, id: undefined, repeat: 'none', repeat_until: null })
    },
    [skip, save],
  )

  const remove = useCallback(
    async (id: string) => {
      const { error } = await supabase.from('events').delete().eq('id', id)
      if (error) throw error
      await load()
    },
    [load],
  )

  const addPerson = useCallback(
    async (name: string) => {
      const used = new Set(people.map((p) => p.color))
      const color = PERSON_COLORS.find((c) => !used.has(c)) ?? PERSON_COLORS[people.length % PERSON_COLORS.length]
      const position = Math.max(0, ...people.map((p) => p.position + 1))
      const { error } = await supabase.from('family_people').insert({ household_id: householdId, name: name.trim(), color, position })
      if (error) throw error
      await load()
    },
    [householdId, people, load],
  )

  const updatePerson = useCallback(
    async (id: string, patch: Partial<Pick<Person, 'name' | 'color'>>) => {
      setPeople((ps) => ps.map((p) => (p.id === id ? { ...p, ...patch } : p)))
      const { error } = await supabase.from('family_people').update(patch).eq('id', id)
      if (error) {
        setError(error.message)
        load()
      }
    },
    [load],
  )

  const removePerson = useCallback(
    async (id: string) => {
      const { error } = await supabase.from('family_people').delete().eq('id', id)
      if (error) throw error
      // Aus allen Terminen austragen
      for (const e of events ?? []) {
        if (e.participants.includes(id)) await supabase.from('events').update({ participants: e.participants.filter((x) => x !== id) }).eq('id', e.id)
      }
      await load()
    },
    [events, load],
  )

  return { events, people, error, save, remove, skip, saveOccurrence, addPerson, updatePerson, removePerson }
}

export type EventsData = ReturnType<typeof useEvents>
