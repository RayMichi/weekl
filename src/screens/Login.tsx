import { useState, type FormEvent } from 'react'
import { niceError, supabase } from '../supabase'

export function Login() {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function sendCode(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } })
    setBusy(false)
    if (error) setError(niceError(error))
    else setStep('code')
  }

  async function verify(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' })
    setBusy(false)
    if (error) setError(niceError(error))
  }

  return (
    <div className="auth">
      <div className="auth-logo" aria-hidden="true">
        <img src="/pwa-192.png" alt="" width={72} height={72} />
      </div>
      <h1 className="title-l">Willkommen bei Weekl</h1>
      <p className="muted small">Euer Wochenplan, Abendessen und Einkaufsliste, auf allen Geräten gleich.</p>

      {step === 'email' ? (
        <form className="card stack-10" onSubmit={sendCode}>
          <label htmlFor="email" className="strong">E-Mail-Adresse</label>
          <input id="email" className="input" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@beispiel.de" />
          <button className="btn btn-primary" type="submit" disabled={busy || !email}>
            {busy ? 'Sende …' : 'Code per E-Mail schicken'}
          </button>
          <p className="muted small">Kein Passwort nötig. Du bekommst einen Code per Mail.</p>
        </form>
      ) : (
        <form className="card stack-10" onSubmit={verify}>
          <label htmlFor="code" className="strong">Code aus der E-Mail</label>
          <p className="muted small">Gesendet an {email}</p>
          <input id="code" className="input code-input" inputMode="numeric" autoComplete="one-time-code" required maxLength={8} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="123456" />
          <button className="btn btn-primary" type="submit" disabled={busy || code.length < 6}>
            {busy ? 'Prüfe …' : 'Anmelden'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => { setStep('email'); setCode(''); setError('') }}>
            Andere E-Mail
          </button>
        </form>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  )
}
