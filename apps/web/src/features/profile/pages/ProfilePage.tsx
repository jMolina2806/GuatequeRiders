import { useState } from 'react'
import { getToken } from '@/features/auth/services/session'
import { updateUsername } from '@/features/auth/services/auth.service'
import { Link } from 'react-router-dom'
import ProfileHeader from '../components/ProfileHeader'
import ProfileStats from '../components/ProfileStats'
import MyRoutes from '../components/MyRoutes'
import MyEvents from '../components/MyEvents'
import MyOrders from '../components/MyOrders'
import NotificationPreferences from '../components/NotificationPreferences'
import { useProfile } from '../hooks/useProfile'
import { useAuth } from '@/features/auth/context/useAuth'
import './ProfilePage.css'
import EmailVerification from '@/features/auth/components/EmailVerification'

export default function ProfilePage() {
  const { user, isAuthenticated, isMember, isLoading: isAuthLoading, refreshUser } = useAuth()
  const { routes, events, stats, isLoading, error, retry } = useProfile()

  const [editing, setEditing] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')
  const saveUsername = async () => {
    const token = getToken()
    if (!token || saving) return
    setSaving(true)
    setFeedback('')
    try {
      await updateUsername(token, username.trim(), password)
      await refreshUser()
      setEditing(false)
      setFeedback('Nombre de usuario actualizado correctamente')
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'No se pudo actualizar el nombre')
    } finally {
      setPassword('')
      setSaving(false)
    }
  }

  if (isAuthLoading) {
    return (
      <section className="profile-page">
        <div className="profile-page__loading" role="status" aria-live="polite">
          <div className="profile-page__spinner" />
          <p>Cargando perfil...</p>
        </div>
      </section>
    )
  }

  if (!isAuthenticated || !user) {
    return (
      <section className="profile-page">
        <div className="profile-page__empty">
          <h1>Perfil</h1>
          <p>Inicia sesión para ver tu perfil.</p>
          <Link to="/login" className="profile-page__login-link">
            Iniciar sesión
          </Link>
        </div>
      </section>
    )
  }

  return (
    <section className="profile-page">
      <ProfileHeader user={user} />
      <EmailVerification />
      <div className="profile-page__member-card">
        {editing ? (
          <form onSubmit={(event) => { event.preventDefault(); void saveUsername() }}>
            <label htmlFor="profile-username">Nuevo nombre de usuario</label>
            <input id="profile-username" value={username} onChange={(event) => setUsername(event.target.value)} minLength={3} maxLength={50} required disabled={saving} />
            <label htmlFor="profile-password">Contraseña actual</label>
            <input id="profile-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required disabled={saving} />
            <p>Tu número de socio y tus actividades no cambiarán. Usa el nuevo nombre para iniciar sesión.</p>
            <button className="btn btn--ghost" type="submit" disabled={saving || username.trim().length < 3 || username.trim() === user.username}>Guardar nombre</button>
            <button className="btn btn--ghost" type="button" disabled={saving} onClick={() => { setEditing(false); setPassword(''); setFeedback('') }}>Cancelar</button>
          </form>
        ) : (
          <button className="btn btn--ghost" type="button" onClick={() => { setUsername(user.username); setFeedback(''); setEditing(true) }}>Cambiar nombre de usuario</button>
        )}
        {feedback && <p role="status">{feedback}</p>}
      </div>

      {!isMember && (
        <div className="profile-page__membership-pending">
          <strong>Miembro registrado</strong>
          <p>Tu cuenta está creada. El carnet de socio y los descuentos se activarán cuando un administrador confirme que formas parte del grupo de WhatsApp de GuatequeRiders.</p>
        </div>
      )}

      {isMember && (
        <div className="profile-page__member-card">
          <div>
            <strong>Carnet digital de socio</strong>
            <span>{user.memberNumber}</span>
          </div>
          <Link to="/member-card" className="btn btn--ghost">
            Abrir carnet
          </Link>
        </div>
      )}

      {error && (
        <div className="profile-page__error" role="alert">
          <span>{error}</span>
          <button className="btn btn--outline-danger btn--sm" onClick={retry} type="button">
            Reintentar
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="profile-page__loading" role="status" aria-live="polite">
          <div className="profile-page__spinner" />
          <p>Cargando tus actividades...</p>
        </div>
      ) : error ? (
        <div className="profile-page__empty">
          <p>No se pudieron cargar tus actividades.</p>
        </div>
      ) : (
        <>
          <ProfileStats stats={stats} />
          <MyRoutes routes={routes} />
          <MyEvents events={events} />
          <MyOrders />
          <NotificationPreferences />
        </>
      )}
    </section>
  )
}
