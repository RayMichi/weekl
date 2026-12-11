import { useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { niceError, supabase, type Household, type Member } from './supabase'

export type SessionState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'signed-out' }
  | { status: 'no-family'; session: Session }
  | { status: 'ready'; session: Session; household: Household; members: Member[]; me: Member }

/** Anmeldung + Familie + live synchronisierte Mitgliederliste. */
export function useSession() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [household, setHousehold] = useState<Household | null | undefined>(undefined)
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [members, setMembers] = useState<Member[]>([])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id

  const load = useCallback(async () => {
    if (!userId) return
    const { data: mine, error } = await supabase.from('household_members').select('household_id').eq('user_id', userId).maybeSingle()
    if (error) throw error
    setLoadError(null)
    if (!mine) {
      setHousehold(null)
      setMembers([])
      setLoadedFor(userId)
      return
    }
    const [{ data: h, error: hErr }, { data: ms, error: mErr }] = await Promise.all([
      supabase.from('households').select('*').eq('id', mine.household_id).single(),
      supabase.from('household_members').select('*').eq('household_id', mine.household_id).order('joined_at'),
    ])
    if (hErr) throw hErr
    if (mErr) throw mErr
    setHousehold(h as Household)
    setMembers((ms ?? []) as Member[])
    setLoadedFor(userId)
  }, [userId])

  useEffect(() => {
    if (!userId) return
    // Daten aus Supabase laden: asynchron, der Linter erkennt das hier nicht
    // oxlint-disable-next-line react/set-state-in-effect
    load().catch((e) => setLoadError(niceError(e)))
  }, [userId, load])

  // Live-Sync: Änderungen an Mitgliedern (Name, Farbe, Akzent, Beitritt) sofort übernehmen
  const householdId = loadedFor === userId ? household?.id : undefined
  useEffect(() => {
    if (!householdId) return
    const channel = supabase
      .channel(`members-${householdId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'household_members', filter: `household_id=eq.${householdId}` }, () => {
        load().catch(() => {})
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'households', filter: `id=eq.${householdId}` }, () => {
        load().catch(() => {})
      })
      // Löschungen kommen bei Supabase ohne Familien-Filter an (nur die ID), daher separat hören
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'household_members' }, () => {
        load().catch(() => {})
      })
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [householdId, load])

  let state: SessionState
  if (session === undefined) state = { status: 'loading' }
  else if (session === null) state = { status: 'signed-out' }
  else if (loadError) state = { status: 'error', message: loadError }
  else if (household === undefined || loadedFor !== session.user.id) state = { status: 'loading' }
  else if (household === null) state = { status: 'no-family', session }
  else {
    const me = members.find((m) => m.user_id === session.user.id)
    state = me ? { status: 'ready', session, household, members, me } : { status: 'loading' }
  }

  const reload = useCallback(() => {
    setLoadError(null)
    return load().catch((e) => setLoadError(niceError(e)))
  }, [load])

  return { state, reload, setMembers, setHousehold }
}
