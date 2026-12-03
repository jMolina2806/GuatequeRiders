import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  // Every API call is intercepted: tests cannot reach SMTP or a real backend.
  await page.route('**/api/**', route => route.fulfill({ json: [] }))
})

test('login links to recovery and uses a generic success response', async ({ page }) => {
  await page.route('**/api/auth/forgot-password', async route => {
    expect(route.request().postDataJSON()).toEqual({ email: 'unknown@example.test' })
    await route.fulfill({ json: { message: 'Si existe una cuenta con ese correo, recibirás un enlace.' } })
  })
  await page.goto('/login')
  await page.getByRole('link', { name: 'He olvidado mi contraseña' }).click()
  await page.getByLabel('Correo electrónico').fill('unknown@example.test')
  await page.getByRole('button', { name: 'Enviar enlace' }).click()
  await expect(page.getByRole('status')).toContainText('Si existe una cuenta')
})

test('verification scrubs the fragment and requires an explicit POST', async ({ page }) => {
  const token = 'a'.repeat(43)
  let submissions = 0
  await page.route('**/api/auth/verify-email', async route => {
    submissions++
    expect(route.request().method()).toBe('POST')
    expect(route.request().url()).not.toContain(token)
    expect(route.request().postDataJSON()).toEqual({ token })
    await route.fulfill({ json: { message: 'Correo electrónico verificado.' } })
  })
  await page.goto(`/verify-email#token=${token}`)
  await expect(page).toHaveURL('/verify-email')
  expect(submissions).toBe(0)
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Correo electrónico verificado')
  expect(submissions).toBe(1)
})

test('reset validates confirmation, handles expired links and permits requesting another', async ({ page }) => {
  let submissions = 0
  await page.route('**/api/auth/reset-password', async route => {
    submissions++
    await route.fulfill({ status: 400, json: { message: 'El enlace no es válido o ha caducado. Solicita uno nuevo.' } })
  })
  await page.goto(`/reset-password#token=${'b'.repeat(43)}`)
  await page.getByLabel('Nueva contraseña').fill('new-password-123')
  await page.getByLabel('Repite la contraseña').fill('different-password')
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('deben coincidir')
  expect(submissions).toBe(0)
  await page.getByLabel('Repite la contraseña').fill('new-password-123')
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('ha caducado')
  expect(submissions).toBe(1)
  await page.getByRole('link', { name: 'Solicitar otro enlace' }).click()
  await expect(page).toHaveURL('/forgot-password')
})

test('successful reset returns to login and does not persist the secret', async ({ page }) => {
  const token = 'c'.repeat(43)
  await page.route('**/api/auth/reset-password', async route => {
    expect(route.request().postDataJSON()).toEqual({ token, password: 'new-password-123' })
    await route.fulfill({ json: { message: 'Contraseña actualizada. Inicia sesión de nuevo.' } })
  })
  await page.goto(`/reset-password#token=${token}`)
  await page.getByLabel('Nueva contraseña').fill('new-password-123')
  await page.getByLabel('Repite la contraseña').fill('new-password-123')
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Contraseña actualizada')
  expect(await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))).not.toContain(token)
  await page.getByRole('link', { name: 'Iniciar sesión', exact: true }).last().click()
  await expect(page).toHaveURL('/login')
})

test('missing tokens and rate limits display actionable errors', async ({ page }) => {
  await page.goto('/verify-email')
  await expect(page.getByRole('alert')).toContainText('Solicita uno nuevo')
  await page.route('**/api/auth/forgot-password', route => route.fulfill({ status: 429, json: {} }))
  await page.goto('/forgot-password')
  await page.getByLabel('Correo electrónico').fill('member@example.test')
  await page.getByRole('button', { name: 'Enviar enlace' }).click()
  await expect(page.getByRole('alert')).toContainText('Espera un minuto')
})

test('an unverified signed-in user can resend verification from their profile', async ({ page }) => {
  const user = { id: 1, username: 'member', email: 'member@example.test', phone: null, role: 'USER',
    createdAt: '2026-01-01T10:00:00', memberActive: false, memberNumber: null, founder: false, emailVerified: false }
  await page.addInitScript(user => {
    localStorage.setItem('guateque.auth.token', 'test-session')
    localStorage.setItem('guateque.auth.user', JSON.stringify(user))
  }, user)
  await page.route('**/api/auth/me', route => route.fulfill({ json: user }))
  await page.route('**/api/auth/resend-verification', async route => {
    expect(route.request().headers().authorization).toBe('Bearer test-session')
    await route.fulfill({ json: { message: 'Si tu correo está pendiente de verificar, recibirás un enlace.' } })
  })
  await page.goto('/profile')
  await expect(page.getByText('Correo pendiente de verificar')).toBeVisible()
  await page.getByRole('button', { name: 'Reenviar verificación' }).click()
  await expect(page.getByText('Si tu correo está pendiente de verificar, recibirás un enlace.')).toBeVisible()
})

test('verified profile shows a compact indicator without a resend panel', async ({ page }) => {
  const user = { id: 1, username: 'member', email: 'member@example.test', phone: null, role: 'USER',
    createdAt: '2026-01-01T10:00:00', memberActive: false, memberNumber: null, founder: false, emailVerified: true }
  await page.addInitScript(user => {
    localStorage.setItem('guateque.auth.token', 'test-session')
    localStorage.setItem('guateque.auth.user', JSON.stringify(user))
  }, user)
  await page.route('**/api/auth/me', route => route.fulfill({ json: user }))
  await page.goto('/profile')
  await expect(page.getByRole('img', { name: 'Correo verificado' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Reenviar verificación' })).toHaveCount(0)
  await expect(page.getByText('Correo pendiente de verificar')).toHaveCount(0)
})
