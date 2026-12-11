import { useEffect, useState } from 'react'
import { BottomNav, type Tab } from './components/BottomNav'
import { applyAccent, cachedAccent, toAccentId, type AccentId } from './theme'
import { isConfigured, supabase } from './supabase'
import { useSession } from './useSession'
import { Heute } from './screens/Heute'
import { Kalender } from './screens/Kalender'
import { Woche } from './screens/Woche'
import { Einkauf } from './screens/Einkauf'
import { Einstellungen } from './screens/Einstellungen'
import { Login } from './screens/Login'
import { Onboarding } from './screens/Onboarding'

const TABS: Tab[] = ['kalender', 'woche', 'heute', 'einkauf', 'einstellungen']

function readTab(): Tab {
  const t = window.location.hash.replace('#/', '') as Tab
  return TABS.includes(t) ? t : 'heute'
}

applyAccent(cachedAccent())

export default function App() {
  const [tab, setTab] = useState<Tab>(readTab)
  const { state, reload, setMembers } = useSession()

  useEffect(() => {
    const onHash = () => {
      setTab(readTab())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const myAccent = state.status === 'ready' ? toAccentId(state.me.accent) : null
  useEffect(() => {
    if (myAccent) applyAccent(myAccent)
  }, [myAccent])

  if (!isConfigured) {
    return (
      <div className="auth">
        <h1 className="title-l">Fast fertig</h1>
        <p className="muted small">Der Supabase-Schlüssel fehlt noch in der Konfiguration.</p>
      </div>
    )
  }
  if (state.status === 'loading') return <div className="auth"><p className="muted">Lade …</p></div>
  if (state.status === 'error')
    return (
      <div className="auth">
        <h1 className="title-l">Da hakt was</h1>
        <p className="muted small">Deine Daten konnten nicht geladen werden:</p>
        <p className="error">{state.message}</p>
        <button type="button" className="btn btn-primary" onClick={() => reload()}>Erneut versuchen</button>
        <button type="button" className="btn btn-ghost" onClick={() => supabase.auth.signOut()}>Abmelden</button>
      </div>
    )
  if (state.status === 'signed-out') return <Login />
  if (state.status === 'no-family') return <Onboarding onDone={() => reload()} />

  const { me, members, household } = state

  async function changeAccent(id: AccentId) {
    applyAccent(id)
    setMembers((ms) => ms.map((m) => (m.user_id === me.user_id ? { ...m, accent: id } : m)))
    await supabase.from('household_members').update({ accent: id }).eq('household_id', me.household_id).eq('user_id', me.user_id)
  }

  return (
    <div className="app">
      <main className="screen">
        {tab === 'heute' && <Heute name={me.display_name} />}
        {tab === 'kalender' && <Kalender />}
        {tab === 'woche' && <Woche />}
        {tab === 'einkauf' && <Einkauf />}
        {tab === 'einstellungen' && (
          <Einstellungen accent={toAccentId(me.accent)} onAccent={changeAccent} household={household} members={members} me={me} />
        )}
      </main>
      <BottomNav active={tab} />
    </div>
  )
}
