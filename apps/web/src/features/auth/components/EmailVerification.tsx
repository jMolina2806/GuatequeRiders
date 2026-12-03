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
  return <div className="profile-page__member-card">
    <div><strong>{user?.emailVerified ? 'Correo verificado' : 'Correo pendiente de verificar'}</strong>
      {!user?.emailVerified && <p>Verifica {user?.email} usando el enlace que te hemos enviado. Caduca en 24 horas.</p>}
      {message && <p role="status">{message}</p>}
    </div>
    {!user?.emailVerified && <button className="btn btn--ghost" disabled={busy} onClick={() => void resend()} type="button">{busy ? 'Enviando…' : 'Reenviar verificación'}</button>}
  </div>
}
