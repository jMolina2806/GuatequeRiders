export type UserRole = 'USER' | 'ADMIN' | 'COLLABORATOR'

export type User = {
  id: number
  username: string
  email: string
  phone: string | null
  role: UserRole
  createdAt: string
  memberActive: boolean
  memberNumber: string | null
  founder: boolean
  emailVerified: boolean
}

export type LoginRequest = {
  username: string
  password: string
}

export type RegisterRequest = {
  username: string
  email: string
  phone: string
  password: string
  privacyAccepted: boolean
}

export type AuthResponse = {
  token: string
  user: User
}
