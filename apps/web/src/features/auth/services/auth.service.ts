import type {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  User,
} from '../types/auth.types'
import { translateApiMessage } from '@/utils/apiMessages'

const API_BASE = '/api/auth'

export async function accountRequest(path: 'forgot-password' | 'reset-password' | 'verify-email' | 'resend-verification', body: object, token?: string | null): Promise<{ message: string }> {
  const response = await fetch(`${API_BASE}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
  })
  if (response.status === 429) throw new Error('Demasiadas solicitudes. Espera un minuto antes de volver a intentarlo.')
  return handleResponse<{ message: string }>(response)
}

type ApiErrorBody = {
  message?: string
  errors?: string[]
}

function getErrorMessage(body: ApiErrorBody | null, status: number): string {
  const message = body?.message
  if (message === 'Validation failed' && body?.errors && body.errors.length > 0) {
    return translateApiMessage(body.errors[0])
  }
  if (message) {
    return translateApiMessage(message)
  }
  if (status === 401) {
    return 'Credenciales inválidas'
  }
  return `Error ${status}`
}

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const body = await response.json().catch(() => null) as ApiErrorBody | null
    throw new ApiError(getErrorMessage(body, response.status), response.status)
  }
  return response.json() as Promise<T>
}

export async function login(data: LoginRequest): Promise<AuthResponse> {
  try {
    const response = await fetch(`${API_BASE}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    return handleResponse<AuthResponse>(response)
  } catch (err) {
    if (err instanceof ApiError) throw err
    throw new ApiError('Error de conexión, intenta de nuevo', 0)
  }
}

export async function register(data: RegisterRequest): Promise<AuthResponse> {
  try {
    const response = await fetch(`${API_BASE}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    return handleResponse<AuthResponse>(response)
  } catch (err) {
    if (err instanceof ApiError) throw err
    throw new ApiError('Error de conexión, intenta de nuevo', 0)
  }
}

export async function getCurrentUser(token: string): Promise<User> {
  try {
    const response = await fetch(`${API_BASE}/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    return handleResponse<User>(response)
  } catch (err) {
    if (err instanceof ApiError) throw err
    throw new ApiError('Error de conexión, intenta de nuevo', 0)
  }
}

export async function updateUsername(token: string, username: string, password: string): Promise<User> {
  const response = await fetch(`${API_BASE}/me/username`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  return handleResponse<User>(response)
}
