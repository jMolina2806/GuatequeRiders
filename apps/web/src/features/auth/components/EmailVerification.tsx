import { useState } from 'react'
import { useAuth } from '../context/useAuth'
import { accountRequest } from '../services/auth.service'
import { getToken } from '../services/session'

export default function EmailVerification() {
  const { user } = useAuth()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const resend = async () => {
    if (busy) return
    setBusy(true)
    try {
      const result = await accountRequest('resend-verification', {}, getToken())
      setMessage(result.message)
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'No se pudo enviar el enlace.')
    } finally { setBusy(false) }
  }
  if (!user || user.emailVerified) return null
  return <div className="profile-page__member-card">
    <div><strong>Correo pendiente de verificar</strong>
      <p>Verifica {user.email} usando el enlace que te hemos enviado. Caduca en 24 horas.</p>
      {message && <p role="status">{message}</p>}
    </div>
    <button className="btn btn--ghost" disabled={busy} onClick={() => void resend()} type="button">{busy ? 'Enviando…' : 'Reenviar verificación'}</button>
  </div>
}
