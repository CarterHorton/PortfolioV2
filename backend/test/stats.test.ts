import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { project, startApp, type TestApp } from './harness.ts'

let app: TestApp
before(async () => {
  app = await startApp({ cloudflare: { daily: async () => { throw new Error('token expired') } } })
})
after(() => app.stop())

const chrome = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
const visit = (path: string, ip: string, userAgent = chrome) => app.anonymous('POST', '/internal/views', { path, ip, userAgent })

test('people, robots and popular projects are counted separately', async () => {
  await app.admin('POST', '/projects', project({ title: 'Alpha' }))
  await app.admin('POST', '/projects', project({ title: 'Alpha Two' }))
  await visit('/projects/alpha', '1.1.1.1')
  await visit('/projects/alpha/journals/day-1', '1.1.1.1')
  await visit('/projects/alpha-two', '2.2.2.2')
  await visit('/', '3.3.3.3', 'Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)')

  const { body } = await app.admin('GET', '/stats')
  assert.equal(body.daily.length, 30)
  const { visitors, views, botViews } = body.daily.at(-1)
  assert.deepEqual({ visitors, views, botViews }, { visitors: 2, views: 3, botViews: 1 })
  assert.deepEqual(body.bots, [{ name: 'ClaudeBot', views: 1 }])
  assert.deepEqual(body.projects, [{ name: 'Alpha', views: 2 }, { name: 'Alpha Two', views: 1 }])
})

test('visitor addresses are not stored', async () => {
  const { rows } = await app.pool.query('SELECT * FROM daily_visitors')
  assert.ok(!JSON.stringify(rows).includes('1.1.1.1'))
})

test('a Cloudflare failure does not take the statistics page down', async () => {
  const { status, body } = await app.admin('GET', '/stats')
  assert.equal(status, 200)
  assert.deepEqual(body.cloudflare, { status: 'error', message: 'token expired' })
})
