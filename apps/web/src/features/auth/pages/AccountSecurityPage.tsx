import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { accountRequest } from '../services/auth.service'
import { useAuth } from '../context/useAuth'
import '../components/auth-form.css'

type Mode = 'forgot-password' | 'reset-password' | 'verify-email'

export default function AccountSecurityPage({ mode }: { mode: Mode }) {
  const { logout, refreshUser, isAuthenticated } = useAuth()
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    // Keep the link secret only in component memory; never in storage or request URLs.
    window.history.replaceState(window.history.state, '', window.location.pathname)
  }, [])
  const title = mode === 'forgot-password' ? 'He olvidado mi contraseña'
    : mode === 'reset-password' ? 'Restablecer contraseña' : 'Verificar correo electrónico'
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy || done) return
    setError('')
    if (mode === 'reset-password' && (password !== confirmation || new TextEncoder().encode(password).length > 72)) {
      setError('Las contraseñas deben coincidir y no superar 72 bytes.')
      return
    }
    setBusy(true)
    try {
      const body = mode === 'forgot-password' ? { email: email.trim() }
        : mode === 'reset-password' ? { token, password } : { token }
      const result = await accountRequest(mode, body)
      setMessage(result.message)
      setDone(true)
      setPassword('')
      setConfirmation('')
      if (mode === 'reset-password') logout()
      if (mode === 'verify-email' && isAuthenticated) await refreshUser().catch(() => undefined)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo completar la solicitud.')
    } finally {
      setBusy(false)
    }
  }
  const missingToken = mode !== 'forgot-password' && !/^[A-Za-z0-9_-]{43}$/.test(token)
  return <section className="auth-page"><div className="auth-form">
    <h1 className="auth-form__title">{title}</h1>
    {error && <p role="alert" className="auth-form__error">{error}</p>}
    {message && <p role="status">{message}</p>}
    {missingToken ? <p role="alert">El enlace no es válido. Solicita uno nuevo.</p> : !done &&
      <form className="auth-form__fields" onSubmit={submit}>
        {mode === 'forgot-password' && <div className="auth-form__field">
          <label htmlFor="recovery-email">Correo electrónico</label>
          <input id="recovery-email" type="email" autoComplete="email" maxLength={255} required value={email} onChange={e => setEmail(e.target.value)} disabled={busy} />
          <p>Si existe una cuenta, recibirás un enlace válido durante 30 minutos. Revisa también la carpeta de spam.</p>
        </div>}
        {mode === 'reset-password' && <>
          <div className="auth-form__field"><label htmlFor="new-password">Nueva contraseña (mínimo 10 caracteres)</label>
            <input id="new-password" type="password" autoComplete="new-password" minLength={10} maxLength={72} required value={password} onChange={e => setPassword(e.target.value)} disabled={busy} /></div>
          <div className="auth-form__field"><label htmlFor="confirm-password">Repite la contraseña</label>
            <input id="confirm-password" type="password" autoComplete="new-password" minLength={10} maxLength={72} required value={confirmation} onChange={e => setConfirmation(e.target.value)} disabled={busy} /></div>
          <p>Se cerrarán todas tus sesiones anteriores.</p>
        </>}
        {mode === 'verify-email' && <p>Confirma para verificar tu correo. El enlace solo puede usarse una vez.</p>}
        <button className="btn btn--primary" disabled={busy} type="submit">{busy ? 'Procesando…' : mode === 'forgot-password' ? 'Enviar enlace' : 'Confirmar'}</button>
      </form>}
    <p className="auth-form__switch"><Link to="/login">Iniciar sesión</Link> · <Link to="/profile">Mi perfil y verificación</Link></p>
    {mode === 'reset-password' && <Link to="/forgot-password">Solicitar otro enlace</Link>}
  </div></section>
}
