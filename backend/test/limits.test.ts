import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { startApp, type TestApp } from './harness.ts'

let app: TestApp
before(async () => {
  app = await startApp({ signupsPerDay: 2 })
})
after(() => app.stop())

test('one visitor cannot use up the daily email allowance', async () => {
  const signUp = (name: string) => app.anonymous('POST', '/api/subscribers', { email: `${name}@example.com` })
  assert.deepEqual([(await signUp('a')).status, (await signUp('b')).status, (await signUp('c')).status], [202, 202, 429])
  assert.equal(app.outbox.length, 2)
})

test('a runaway database query is stopped', async () => {
  await assert.rejects(app.pool.query('SELECT pg_sleep(12)'), /statement timeout/)
})
