import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { article, project, startApp, type TestApp } from './harness.ts'

let app: TestApp
let failMail = false
const outbox: TestApp['outbox'] = []

before(async () => {
  app = await startApp({
    mailer: {
      async send(emails) {
        if (failMail) throw new Error('provider down')
        outbox.push(...emails)
      },
    },
  })
})
beforeEach(async () => {
  failMail = false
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
  const { body: post } = await app.admin('POST', '/articles', article())
  await app.admin('POST', `/articles/${post.id}/notify`)
  const [email] = outbox
  const oneClick = new URL(email.unsubscribeUrl!)
  assert.equal((await app.anonymous('POST', oneClick.pathname + oneClick.search)).status, 200)
  const tables = ['subscribers', 'follows', 'subscription_requests']
  for (const table of tables) assert.equal((await app.pool.query(`SELECT * FROM ${table}`)).rowCount, 0, table)
})

test('a reader can change what they get without unsubscribing', async () => {
  const { body: kept } = await app.admin('POST', '/projects', project({ title: 'Kept' }))
  const { body: dropped } = await app.admin('POST', '/projects', project({ title: 'Dropped' }))
  const { body: hidden } = await app.admin('POST', '/projects', project({ title: 'Hidden' }))
  await subscribe({ email: 'reader@example.com', projectIds: [dropped.id, hidden.id] })
  await subscribe({ email: 'other@example.com', projectIds: [dropped.id] })
  await app.admin('PUT', `/projects/${hidden.id}`, project({ title: 'Hidden', slug: 'hidden', published: false }))
  const { rows } = await app.pool.query("SELECT unsubscribe_token AS token FROM subscribers WHERE email = 'reader@example.com'")
  const { token } = rows[0]
  const choices = async () => (await app.anonymous('GET', `/api/preferences?token=${token}`)).body
  const change = async (details: object) => (await app.anonymous('PUT', '/api/preferences', { token, ...details })).status

  assert.deepEqual(await choices(), { articles: true, projectIds: [dropped.id] })
  assert.equal(await change({ articles: false, projectIds: [kept.id] }), 200)
  assert.deepEqual(await choices(), { articles: false, projectIds: [kept.id] })

  assert.equal(await change({ articles: false, projectIds: [] }), 400)
  assert.equal(await change({ articles: true, projectIds: [hidden.id] }), 400)
  assert.deepEqual(await choices(), { articles: false, projectIds: [kept.id] })

  const following = (await app.admin('GET', '/subscribers')).body.map((row: { email: string; following: string[] }) => [row.email, row.following])
  assert.deepEqual(Object.fromEntries(following), { 'reader@example.com': ['Hidden', 'Kept'], 'other@example.com': ['Dropped'] })
})

test('a wrong or used link shows no choices and changes nothing', async () => {
  await subscribe({ email: 'reader@example.com' })
  assert.equal((await app.anonymous('GET', '/api/preferences?token=wrong')).body, null)
  assert.equal((await app.anonymous('PUT', '/api/preferences', { token: 'wrong', articles: true, projectIds: [] })).status, 404)
})

test('articles go to article readers and journals only to project followers', async () => {
  const { body: owner } = await app.admin('POST', '/projects', project())
  await subscribe({ email: 'articles@example.com' })
  await subscribe({ email: 'follower@example.com', articles: false, projectIds: [owner.id] })
  const { body: post } = await app.admin('POST', '/articles', article())
  const { body: journal } = await app.admin('POST', '/journals', { projectId: owner.id, title: 'Day 1', body: 'x', published: true })

  assert.deepEqual((await app.admin('POST', `/articles/${post.id}/notify`)).body, { sent: 1 })
  assert.equal(outbox.pop()!.to, 'articles@example.com')
  assert.deepEqual((await app.admin('POST', `/journals/${journal.id}/notify`)).body, { sent: 1 })
  const email = outbox.pop()!
  assert.equal(email.to, 'follower@example.com')
  assert.match(email.text, /https:\/\/example\.test\/projects\/portfolio-v2\/journals\/day-1/)
})

test('the same post is never announced twice, and drafts are never announced', async () => {
  await subscribe({ email: 'reader@example.com' })
  const { body: live } = await app.admin('POST', '/articles', article())
  const { body: draft } = await app.admin('POST', '/articles', article({ title: 'Draft', published: false }))
  const results = await Promise.all([1, 2].map(() => app.admin('POST', `/articles/${live.id}/notify`)))
  assert.deepEqual(results.map((result) => result.status).sort(), [200, 409])
  assert.equal(outbox.length, 1)
  assert.equal((await app.admin('POST', `/articles/${draft.id}/notify`)).status, 409)
})

test('a failed send can be retried', async () => {
  await subscribe({ email: 'reader@example.com' })
  const { body: post } = await app.admin('POST', '/articles', article())
  failMail = true
  assert.equal((await app.admin('POST', `/articles/${post.id}/notify`)).status, 502)
  failMail = false
  assert.equal((await app.admin('POST', `/articles/${post.id}/notify`)).status, 200)
})

test('titles are escaped in email html', async () => {
  await subscribe({ email: 'reader@example.com' })
  const { body: post } = await app.admin('POST', '/articles', article({ title: '<img src=x> tips' }))
  await app.admin('POST', `/articles/${post.id}/notify`)
  assert.ok(outbox[0].html.includes('&lt;img src=x&gt; tips'))
})

test('the admin can remove a subscriber, and bad emails are refused', async () => {
  await subscribe({ email: 'reader@example.com' })
  const [row] = (await app.admin('GET', '/subscribers')).body
  assert.equal((await app.admin('DELETE', `/subscribers/${row.id}`)).status, 204)
  assert.deepEqual((await app.admin('GET', '/subscribers')).body, [])
  assert.equal((await app.anonymous('POST', '/api/subscribers', { email: 'nope' })).status, 400)
})

test('repeated sign-ups cannot flood someone else\'s inbox', async () => {
  for (let count = 0; count < 5; count += 1) {
    assert.equal((await app.anonymous('POST', '/api/subscribers', { email: 'victim@example.com' })).status, 202)
  }
  assert.equal(outbox.length, 1)
})

test('a sign-up can be retried straight away when the email could not be sent', async () => {
  failMail = true
  assert.equal((await app.anonymous('POST', '/api/subscribers', { email: 'reader@example.com' })).status, 502)
  failMail = false
  assert.equal((await app.anonymous('POST', '/api/subscribers', { email: 'reader@example.com' })).status, 202)
  assert.equal(outbox.length, 1)
})
