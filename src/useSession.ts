import { useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, type Household, type Member } from './supabase'

export type SessionState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'no-family'; session: Session }
  | { status: 'ready'; session: Session; household: Household; members: Member[]; me: Member }

/** Anmeldung + Familie + live synchronisierte Mitgliederliste. */
export function useSession() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [household, setHousehold] = useState<Household | null | undefined>(undefined)
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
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
    if (!mine) {
      setHousehold(null)
      setMembers([])
      setLoadedFor(userId)
      return
    }
    const [{ data: h }, { data: ms }] = await Promise.all([
      supabase.from('households').select('id, name').eq('id', mine.household_id).single(),
      supabase.from('household_members').select('*').eq('household_id', mine.household_id).order('joined_at'),
    ])
    setHousehold(h as Household)
    setMembers((ms ?? []) as Member[])
    setLoadedFor(userId)
  }, [userId])

  useEffect(() => {
    if (!userId) return
    // Daten aus Supabase laden: asynchron, der Linter erkennt das hier nicht
    // oxlint-disable-next-line react/set-state-in-effect
    load().catch(() => {
      setHousehold(null)
      setLoadedFor(userId)
    })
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
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [householdId, load])

  let state: SessionState
  if (session === undefined) state = { status: 'loading' }
  else if (session === null) state = { status: 'signed-out' }
  else if (household === undefined || loadedFor !== session.user.id) state = { status: 'loading' }
  else if (household === null) state = { status: 'no-family', session }
  else {
    const me = members.find((m) => m.user_id === session.user.id)
    state = me ? { status: 'ready', session, household, members, me } : { status: 'loading' }
  }

  return { state, reload: load, setMembers }
}
