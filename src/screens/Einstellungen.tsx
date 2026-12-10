import { ACCENTS, type AccentId } from '../theme'

type Props = { accent: AccentId; onAccent: (id: AccentId) => void }

export function Einstellungen({ accent, onAccent }: Props) {
  const current = ACCENTS.find((a) => a.id === accent) ?? ACCENTS[0]
  return (
    <>
      <header className="screen-header">
        <h1 className="title-l">Einstellungen</h1>
      </header>

      <section className="card settings" aria-labelledby="look">
        <h2 id="look" className="section-label">AUSSEHEN</h2>
        <div className="settings-row">
          <span className="strong">Akzentfarbe</span>
          <div className="swatches" role="radiogroup" aria-label="Akzentfarbe">
            {ACCENTS.map((a) => (
              <button
                type="button"
                key={a.id}
                role="radio"
                aria-checked={a.id === accent}
                aria-label={a.name}
                className={`swatch${a.id === accent ? ' on' : ''}`}
                style={{ background: a.hex, ['--ring' as string]: a.hex }}
                onClick={() => onAccent(a.id)}
              />
            ))}
          </div>
        </div>
        <p className="muted small">{current.name} · gilt für die ganze App</p>
      </section>

      <section className="card settings" aria-labelledby="later">
        <h2 id="later" className="section-label">KOMMT NOCH</h2>
        <div className="settings-row"><span>Familie und Sync</span><span className="muted small">Phase 2</span></div>
        <div className="settings-row"><span>Ernährung und Qualität</span><span className="muted small">Phase 3–4</span></div>
        <div className="settings-row"><span>KI-Hilfe</span><span className="muted small">Phase 6</span></div>
        <div className="settings-row"><span>Kalender und Erinnerungen</span><span className="muted small">Phase 7</span></div>
      </section>

      <p className="muted small center">Weekl · Version 0.1</p>
    </>
  )
}
