import type { User, UserRole } from '@/features/auth/types/auth.types'
import { getToken } from '@/features/auth/services/session'
import { translateApiMessage } from '@/utils/apiMessages'
import type { AdminStats, UpdateRoleRequest } from '../types/admin.types'

const API_BASE = '/api/admin'

function authHeaders(additional: HeadersInit = {}): HeadersInit {
  const token = getToken()
  return token ? { ...additional, Authorization: `Bearer ${token}` } : additional
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    const rawMessage = body?.message ?? `Error ${response.status}`
    throw new Error(translateApiMessage(rawMessage))
  }
  if (response.status === 204) return undefined as T
  return response.json()
}

export async function getAdminStats(): Promise<AdminStats> {
  const response = await fetch(`${API_BASE}/stats`, { headers: authHeaders() })
  return handleResponse<AdminStats>(response)
}

export async function getUsers(): Promise<User[]> {
  const response = await fetch(`${API_BASE}/users`, { headers: authHeaders() })
  return handleResponse<User[]>(response)
}

export async function updateUserRole(userId: number, role: UserRole): Promise<User> {
  const request: UpdateRoleRequest = { role }
  const response = await fetch(`${API_BASE}/users/${userId}/role`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(request),
  })
  return handleResponse<User>(response)
}

export async function updateFounder(userId: number, founder: boolean): Promise<User> {
  const response = await fetch(`${API_BASE}/users/${userId}/founder`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ founder }),
  })
  return handleResponse<User>(response)
}

export async function updateMemberNumber(userId: number, memberNumber: string): Promise<User> {
  const response = await fetch(`${API_BASE}/users/${userId}/member-number`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ memberNumber }),
  })
  return handleResponse<User>(response)
}

export async function updateUserMembership(userId: number, active: boolean): Promise<User> {
  const response = await fetch(`${API_BASE}/users/${userId}/membership`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ active }),
  })
  return handleResponse<User>(response)
}

export async function updateUsername(userId: number, username: string): Promise<User> {
  const response = await fetch(`${API_BASE}/users/${userId}/username`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ username }),
  })
  return handleResponse<User>(response)
}
