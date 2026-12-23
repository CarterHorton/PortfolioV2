import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { setAdmin } from '../src/auth.ts'
import { credentials, startApp, type TestApp } from './harness.ts'

let app: TestApp
before(async () => { app = await startApp({ loginAttempts: 3 }) })
after(() => app.stop())

test('admin routes reject anonymous visitors', async () => {
  for (const path of ['/me', '/projects', '/subscribers', '/stats', '/images']) {
    assert.equal((await app.anonymous('GET', `/api/admin${path}`)).status, 401, path)
  }
  assert.equal((await app.anonymous('POST', '/api/admin/projects', {})).status, 401)
})

test('the session cookie is unreadable to scripts and same-site', async () => {
  const response = await app.anonymous('POST', '/api/admin/login', credentials)
  const cookie = response.headers.get('set-cookie')!
  assert.match(cookie, /HttpOnly/)
  assert.match(cookie, /SameSite=Lax/)
})

test('signing in starts a new session, and a signed-out cookie stops working', async () => {
  const signIn = async (cookie?: string) => {
    const response = await fetch(`${app.base}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(cookie && { cookie }) },
      body: JSON.stringify(credentials),
    })
    return response.headers.get('set-cookie')!.split(';')[0]
  }
  const status = async (cookie: string) => (await fetch(`${app.base}/api/admin/me`, { headers: { cookie } })).status
  const first = await signIn()
  const second = await signIn(first)
  assert.notEqual(second, first)
  assert.deepEqual([await status(first), await status(second)], [401, 200])
  await fetch(`${app.base}/api/admin/logout`, { method: 'POST', headers: { cookie: second } })
  assert.equal(await status(second), 401)
})

test('a tampered session cookie is refused', async () => {
  const response = await app.anonymous('POST', '/api/admin/login', credentials)
  const cookie = response.headers.get('set-cookie')!.split(';')[0]
  const forged = await fetch(`${app.base}/api/admin/me`, { headers: { cookie: `${cookie.slice(0, -3)}abc` } })
  assert.equal(forged.status, 401)
})

test('in production the cookie is only issued over https', async () => {
  const secure = await startApp({ cookieSecure: true })
  try {
    const signIn = (headers: Record<string, string>) =>
      fetch(`${secure.base}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(credentials),
      })
    const plain = await signIn({})
    assert.equal(plain.headers.get('set-cookie'), null)
    assert.equal(plain.status, 400)
    assert.match(await plain.text(), /COOKIE_SECURE=false/)
    assert.match((await signIn({ 'X-Forwarded-Proto': 'https' })).headers.get('set-cookie')!, /Secure/)
  } finally {
    await secure.stop()
  }
})

test('repeated wrong passwords are throttled', async () => {
  const attempt = () => app.anonymous('POST', '/api/admin/login', { ...credentials, password: 'wrong' })
  assert.deepEqual([(await attempt()).status, (await attempt()).status, (await attempt()).status], [401, 401, 401])
  assert.equal((await attempt()).status, 429)
})

test('creating the admin again replaces the old one and signs it out', async () => {
  assert.equal((await app.admin('GET', '/me')).status, 200)
  await setAdmin(app.pool, 'new-admin', 'another long password')
  assert.equal((await app.admin('GET', '/me')).status, 401)
  const { rows } = await app.pool.query('SELECT username FROM admin')
  assert.deepEqual(rows, [{ username: 'new-admin' }])
})
