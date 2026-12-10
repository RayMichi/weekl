import { useEffect, useState } from 'react'
import { BottomNav, type Tab } from './components/BottomNav'
import { useAccent } from './theme'
import { Heute } from './screens/Heute'
import { Kalender } from './screens/Kalender'
import { Woche } from './screens/Woche'
import { Einkauf } from './screens/Einkauf'
import { Einstellungen } from './screens/Einstellungen'

const TABS: Tab[] = ['kalender', 'woche', 'heute', 'einkauf', 'einstellungen']

function readTab(): Tab {
  const t = window.location.hash.replace('#/', '') as Tab
  return TABS.includes(t) ? t : 'heute'
}

export default function App() {
  const [tab, setTab] = useState<Tab>(readTab)
  const [accent, setAccent] = useAccent()

  useEffect(() => {
    const onHash = () => {
      setTab(readTab())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  return (
    <div className="app">
      <main className="screen">
        {tab === 'heute' && <Heute />}
        {tab === 'kalender' && <Kalender />}
        {tab === 'woche' && <Woche />}
        {tab === 'einkauf' && <Einkauf />}
        {tab === 'einstellungen' && <Einstellungen accent={accent} onAccent={setAccent} />}
      </main>
      <BottomNav active={tab} />
    </div>
  )
}
