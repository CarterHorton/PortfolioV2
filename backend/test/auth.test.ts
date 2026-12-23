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
