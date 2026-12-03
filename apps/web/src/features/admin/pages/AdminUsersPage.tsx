import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import UserTable from '../components/UserTable'
import RoleChangeConfirm from '../components/RoleChangeConfirm'
import { useAdminUsers } from '../hooks/useAdminUsers'
import { useAuth } from '@/features/auth/context/useAuth'
import type { User, UserRole } from '@/features/auth/types/auth.types'
import './AdminUsersPage.css'

export default function AdminUsersPage() {
  const {
    users,
    isLoading,
    error,
    roleUpdatingId,
    membershipUpdatingId,
    memberNumberUpdatingId,
    founderUpdatingId,
    feedback,
    retry,
    changeRole,
    changeMembership,
    changeMemberNumber,
    changeFounder,
    changeUsername,
    usernameUpdatingId,
    clearFeedback,
  } = useAdminUsers()
  const { user, refreshUser, logout } = useAuth()
  const navigate = useNavigate()
  const [pendingUser, setPendingUser] = useState<User | null>(null)
  const [pendingRole, setPendingRole] = useState<UserRole | null>(null)

  const handleToggleMembership = async (target: User) => {
    clearFeedback()
    const prompt = target.memberActive
      ? `¿Has comprobado que ${target.username} ha salido del grupo de WhatsApp y quieres quitarle el estado de socio?`
      : `¿Has comprobado que ${target.username} pertenece al grupo de WhatsApp? Confirma para activar su carnet de socio.`
    if (!window.confirm(prompt)) return

    try {
      const updated = await changeMembership(target.id, !target.memberActive)
      if (updated.id === user?.id) {
        try {
          await refreshUser()
        } catch {
          logout()
        }
      }
    } catch {
      return
    }
  }

  const refreshOwnSession = async (target: User) => {
    if (target.id !== user?.id) return
    try {
      await refreshUser()
    } catch {
      logout()
    }
  }

  const handleEditMemberNumber = async (target: User) => {
    if (!target.founder) return
    const requested = window.prompt('Introduce el número de socio (por ejemplo, GR-0001)', target.memberNumber ?? '')
    if (requested === null) return
    const number = requested.trim()
    if (!/^(GR-)?[0-9]{1,12}$/i.test(number)) {
      window.alert('Introduce entre 1 y 12 dígitos, con o sin el prefijo GR-.')
      return
    }
    try {
      await changeMemberNumber(target.id, number)
      await refreshOwnSession(target)
    } catch {
      return
    }
  }

  const handleEditUsername = async (target: User) => {
    const requested = window.prompt('Nuevo nombre de usuario', target.username)
    if (requested === null) return
    const name = requested.trim()
    if (name === target.username) return
    if (name.length < 3 || name.length > 50) {
      window.alert('El nombre debe tener entre 3 y 50 caracteres.')
      return
    }
    if (!window.confirm(`¿Cambiar el nombre de ${target.username} a ${name}?`)) return
    try {
      await changeUsername(target.id, name)
      await refreshOwnSession(target)
    } catch {
      return
    }
  }

  const handleMarkFounder = async (target: User) => {
    if (!window.confirm(`¿Marcar como fundador a ${target.username}?`)) return
    try {
      await changeFounder(target.id, true)
      await refreshOwnSession(target)
    } catch {
      return
    }
  }

  const handleChangeRole = (target: User, role: UserRole) => {
    clearFeedback()
    setPendingUser(target)
    setPendingRole(role)
  }

  const handleConfirmRoleChange = async () => {
    if (!pendingUser || !pendingRole) return
    const targetRole = pendingRole
    try {
      const updated = await changeRole(pendingUser.id, targetRole)
      setPendingUser(null)
      setPendingRole(null)
      if (updated.id === user?.id) {
        try {
          await refreshUser()
        } catch {
          logout()
        }
        if (updated.role !== 'ADMIN') {
          navigate(updated.role === 'COLLABORATOR' ? '/verify-member' : '/')
        }
      }
    } catch {
      return
    }
  }

  const handleCancelRoleChange = () => {
    if (roleUpdatingId !== null) return
    setPendingUser(null)
    setPendingRole(null)
  }

  return (
    <section className="admin-users">
      <header className="admin-users__header">
        <h1>Usuarios</h1>
        <p>Verifica WhatsApp antes de activar el carnet de socio. Para dar acceso a una tienda, comprueba que la cuenta pertenece a ese negocio y pulsa «Hacer colaborador»: solo podrá verificar carnets.</p>
        <Link to="/admin/members" className="btn btn--ghost btn--sm">Abrir pendientes y socios activos</Link>
      </header>

      {feedback && (
        <div
          className={`admin-users__feedback admin-users__feedback--${feedback.type}`}
          role="status"
        >
          <span>{feedback.message}</span>
          <button
            className="admin-users__feedback-close"
            onClick={clearFeedback}
            type="button"
            aria-label="Cerrar"
          >
            ✕
          </button>
        </div>
      )}

      {error && (
        <div className="admin-users__error" role="alert">
          <span>{error}</span>
          <button className="btn btn--outline-danger btn--sm" onClick={retry} type="button">
            Reintentar
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="admin-users__loading" role="status" aria-live="polite">
          <div className="admin-users__spinner" />
          <p>Cargando usuarios...</p>
        </div>
      ) : users.length === 0 ? (
        <div className="admin-users__empty">
          <p>{error ? 'No se pudieron cargar los usuarios.' : 'No hay usuarios registrados.'}</p>
        </div>
      ) : (
        <UserTable
          users={users}
          roleUpdatingId={roleUpdatingId}
          membershipUpdatingId={membershipUpdatingId}
          onChangeRole={handleChangeRole}
          onToggleMembership={handleToggleMembership}
          memberNumberUpdatingId={memberNumberUpdatingId}
          founderUpdatingId={founderUpdatingId}
          onEditMemberNumber={handleEditMemberNumber}
          onMarkFounder={handleMarkFounder}
          onEditUsername={handleEditUsername}
          usernameUpdatingId={usernameUpdatingId}
        />
      )}

      <RoleChangeConfirm
        user={pendingUser}
        targetRole={pendingRole}
        isUpdating={roleUpdatingId !== null}
        onConfirm={handleConfirmRoleChange}
        onCancel={handleCancelRoleChange}
      />
    </section>
  )
}
