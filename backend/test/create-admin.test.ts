import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { after, before, test } from 'node:test'
import { startApp, type TestApp } from './harness.ts'

let app: TestApp
before(async () => { app = await startApp() })
after(() => app.stop())

function createAdmin(...answers: string[]) {
  return spawnSync(process.execPath, ['scripts/create-admin.ts'], {
    input: answers.map((answer) => `${answer}\n`).join(''),
    env: { ...process.env, DATABASE_URL: app.databaseUrl },
    encoding: 'utf8',
    timeout: 15_000,
  })
}

test('the admin can be created from piped input, without echoing the password', async () => {
  const result = createAdmin('piped', 'a long enough password', 'a long enough password')
  assert.equal(result.status, 0, result.stderr)
  assert.ok(!result.stdout.includes('long enough'))
  const login = await app.anonymous('POST', '/api/admin/login', { username: 'piped', password: 'a long enough password' })
  assert.equal(login.status, 200)
})

test('mismatched or short passwords change nothing', async () => {
  assert.equal(createAdmin('other', 'a long enough password', 'a different password').status, 1)
  assert.equal(createAdmin('other', 'short', 'short').status, 1)
  const { rows } = await app.pool.query('SELECT username FROM admin')
  assert.notEqual(rows[0].username, 'other')
})
