import { BagIcon } from '../components/Icons'

export function Einkauf() {
  return (
    <>
      <header className="screen-header">
        <p className="muted small strong">Diese Woche</p>
        <h1 className="title-l">Einkaufsliste</h1>
      </header>
      <section className="card empty">
        <span className="empty-icon">
          <BagIcon size={28} />
        </span>
        <h2 className="title-s">Noch nichts auf der Liste</h2>
        <p className="muted small">
          Sobald du Gerichte planst, landen die Zutaten hier automatisch, nach Kategorien sortiert und nach euren
          Qualitätsregeln angepasst (Phase 4).
        </p>
      </section>
    </>
  )
}
