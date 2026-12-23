import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { startApp, type TestApp } from './harness.ts'

let app: TestApp
before(async () => { app = await startApp() })
after(() => app.stop())

test('the health check answers while the database does', async () => {
  assert.deepEqual((await app.anonymous('GET', '/api/health')).body, { ok: true })
})

test('unknown addresses and broken JSON get clear errors', async () => {
  assert.equal((await app.anonymous('GET', '/api/nope')).status, 404)
  const broken = await fetch(`${app.base}/api/nope`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' })
  assert.equal(broken.status, 400)
})
