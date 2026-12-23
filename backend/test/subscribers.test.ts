import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { startApp, type TestApp } from './harness.ts'

let app: TestApp
const outbox: TestApp['outbox'] = []

before(async () => {
  app = await startApp({
    mailer: {
      async send(emails) {
        outbox.push(...emails)
      },
    },
  })
})
beforeEach(async () => {
  outbox.length = 0
  await app.pool.query('TRUNCATE projects, articles, subscribers, subscription_requests CASCADE')
})
after(() => app.stop())

const tokenIn = (text: string) => text.match(/token=([\w-]+)/)![1]

async function subscribe(details: object) {
  assert.equal((await app.anonymous('POST', '/api/subscribers', details)).status, 202)
  const token = tokenIn(outbox.pop()!.text)
  assert.equal((await app.anonymous('POST', '/api/subscribers/confirm', { token })).status, 200)
  return token
}

test('nobody is subscribed until they confirm, and the link works once', async () => {
  await app.anonymous('POST', '/api/subscribers', { email: 'Reader@Example.com' })
  assert.deepEqual((await app.admin('GET', '/subscribers')).body, [])
  const token = tokenIn(outbox[0].text)
  assert.equal((await app.anonymous('POST', '/api/subscribers/confirm', { token })).status, 200)
  assert.equal((await app.admin('GET', '/subscribers')).body[0].email, 'reader@example.com')
  assert.equal((await app.anonymous('POST', '/api/subscribers/confirm', { token })).status, 404)
})

test('unsubscribing deletes the email entirely', async () => {
  await subscribe({ email: 'reader@example.com' })
  const { rows } = await app.pool.query('SELECT unsubscribe_token AS token FROM subscribers')
  assert.equal((await app.anonymous('POST', `/api/unsubscribe?token=${rows[0].token}`)).status, 200)
  const tables = ['subscribers', 'follows', 'subscription_requests']
  for (const table of tables) assert.equal((await app.pool.query(`SELECT * FROM ${table}`)).rowCount, 0, table)
})

test('the admin can remove a subscriber, and bad emails are refused', async () => {
  await subscribe({ email: 'reader@example.com' })
  const [row] = (await app.admin('GET', '/subscribers')).body
  assert.equal((await app.admin('DELETE', `/subscribers/${row.id}`)).status, 204)
  assert.deepEqual((await app.admin('GET', '/subscribers')).body, [])
  assert.equal((await app.anonymous('POST', '/api/subscribers', { email: 'nope' })).status, 400)
})
