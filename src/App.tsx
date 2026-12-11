import { useEffect } from 'react'
import { BottomNav } from './components/BottomNav'
import { applyAccent, cachedAccent, toAccentId, type AccentId } from './theme'
import { isConfigured, supabase, type Household, type Member } from './supabase'
import { tabOf, useRoute } from './route'
import { useFamilyData, type FamilyData } from './useFamilyData'
import { useShopping } from './useShopping'
import { useEvents } from './useEvents'
import { Termin } from './screens/Termin'
import { Vorrat } from './screens/Vorrat'
import { Waehlen } from './screens/Waehlen'
import { Rezepte } from './screens/Rezepte'
import { RezeptDetail } from './screens/RezeptDetail'
import { RezeptEditor } from './screens/RezeptEditor'
import { RezeptImport } from './screens/RezeptImport'
import { useSession } from './useSession'
import { Heute } from './screens/Heute'
import { Kalender } from './screens/Kalender'
import { Woche } from './screens/Woche'
import { Einkauf } from './screens/Einkauf'
import { Einstellungen } from './screens/Einstellungen'
import { Login } from './screens/Login'
import { Onboarding } from './screens/Onboarding'

applyAccent(cachedAccent())
applyTheme((localStorage.getItem('weekl.theme') as Member['theme'] | null) ?? 'system')

function applyTheme(theme: Member['theme']) {
  document.documentElement.dataset.theme = theme
  localStorage.setItem('weekl.theme', theme)
  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#121513' : '#F6F4EF')
}

export default function App() {
  const { state, reload, setMembers, setHousehold } = useSession()

  const myAccent = state.status === 'ready' ? toAccentId(state.me.accent) : null
  useEffect(() => {
    if (myAccent) applyAccent(myAccent)
  }, [myAccent])
  const myTheme = state.status === 'ready' ? state.me.theme : null
  useEffect(() => {
    if (!myTheme) return
    applyTheme(myTheme)
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const on = () => applyTheme(myTheme)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [myTheme])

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

  return <Main state={state} setMembers={setMembers} setHousehold={setHousehold} />
}

type Ready = Extract<ReturnType<typeof useSession>['state'], { status: 'ready' }>

function Main({ state, setMembers, setHousehold }: { state: Ready } & Pick<ReturnType<typeof useSession>, 'setMembers' | 'setHousehold'>) {
  const route = useRoute()
  const { me, members, household } = state
  const raw = useFamilyData(household.id)
  const shop = useShopping(household.id)
  const ev = useEvents(household.id)
  const myId = ev.people.find((p) => p.user_id === me.user_id)?.id
  // Nach Rezept-Änderungen die Einkaufsliste neu abgleichen
  const data: FamilyData = {
    ...raw,
    saveRecipe: async (d) => {
      const id = await raw.saveRecipe(d)
      shop.sync()
      return id
    },
    setDinner: async (day, recipeId) => {
      const ok = await raw.setDinner(day, recipeId)
      if (ok) shop.sync()
      return ok
    },
    deleteRecipe: async (id) => {
      await raw.deleteRecipe(id)
      shop.sync()
    },
  }

  async function updateMe(patch: Partial<Pick<Member, 'accent' | 'theme'>>) {
    setMembers((ms) => ms.map((m) => (m.user_id === me.user_id ? { ...m, ...patch } : m)))
    await supabase.from('household_members').update(patch).eq('household_id', me.household_id).eq('user_id', me.user_id)
  }
  function changeAccent(id: AccentId) {
    applyAccent(id)
    updateMe({ accent: id })
  }
  async function updateHousehold(patch: Partial<Household>) {
    setHousehold({ ...household, ...patch })
    await supabase.from('households').update(patch).eq('id', household.id)
    shop.sync()
  }

  return (
    <div className="app">
      <main className="screen">
        {(data.error || ev.error) && <p className="error small" role="alert">Sync-Problem: {data.error ?? ev.error}</p>}
        {route.name === 'heute' && <Heute name={me.display_name} data={data} ev={ev} myId={myId} household={household} openItems={shop.items?.filter((i) => !i.done).length ?? null} />}
        {route.name === 'kalender' && <Kalender data={data} ev={ev} myId={myId} day={route.day} />}
        {route.name === 'termin' && <Termin ev={ev} myId={myId} id={route.id} day={route.day} />}
        {route.name === 'woche' && <Woche data={data} ev={ev} myId={myId} day={route.day} />}
        {route.name === 'waehlen' && <Waehlen data={data} household={household} day={route.day} />}
        {route.name === 'rezepte' && <Rezepte data={data} household={household} />}
        {route.name === 'rezept' && <RezeptDetail data={data} id={route.id} />}
        {route.name === 'rezept-bearbeiten' && route.id && !data.recipes && <p className="muted">Lade …</p>}
        {route.name === 'rezept-bearbeiten' && (!route.id || data.recipes) && <RezeptEditor key={route.id ?? (route.imported ? 'import' : 'neu')} data={data} household={household} id={route.id} day={route.day} imported={route.imported} />}
        {route.name === 'rezept-import' && <RezeptImport household={household} day={route.day} />}
        {route.name === 'einkauf' && <Einkauf shop={shop} household={household} />}
        {route.name === 'vorrat' && <Vorrat shop={shop} />}
        {route.name === 'einstellungen' && (
          <Einstellungen
            theme={me.theme}
            onTheme={(t) => {
              applyTheme(t)
              updateMe({ theme: t })
            }}
            onHousehold={updateHousehold}
            ev={ev}
            myId={myId}
            accent={toAccentId(me.accent)}
            onAccent={changeAccent}
            household={household}
            members={members}
            me={me}
          />
        )}
      </main>
      <BottomNav active={tabOf(route)} />
    </div>
  )
}
