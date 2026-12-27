import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { article, project, startApp, type TestApp } from './harness.ts'

let app: TestApp
before(async () => { app = await startApp() })
after(() => app.stop())

test('a project gets a slug from its title and shows its repository', async () => {
  const created = await app.admin('POST', '/projects', project({ title: 'Café & Robots!', repo: 'CarterHorton/site' }))
  assert.equal(created.status, 201)
  assert.equal(created.body.slug, 'cafe-robots')
  const { body } = await app.anonymous('GET', '/api/projects/cafe-robots')
  assert.equal(body.github.pushedAt, '2026-12-01T00:00:00Z')
  assert.deepEqual(body.journals, [])
})

test('old dates survive so migrated posts keep their history', async () => {
  const { body: owner } = await app.admin('POST', '/projects', project({ title: 'Migrated', startedAt: '2025-09-01' }))
  await app.admin('POST', '/journals', { projectId: owner.id, title: 'Older', body: 'a', published: true, publishedAt: '2025-09-02' })
  await app.admin('POST', '/journals', { projectId: owner.id, title: 'Newer', body: 'b', published: true, publishedAt: '2025-10-02' })
  const { body } = await app.anonymous('GET', '/api/projects/migrated')
  assert.equal(body.startedAt.slice(0, 10), '2025-09-01')
  assert.deepEqual(body.journals.map((journal: { title: string }) => journal.title), ['Newer', 'Older'])
  assert.equal(body.journalCount, 2)
})

test('drafts and future posts stay private', async () => {
  await app.admin('POST', '/articles', article({ title: 'Draft', published: false }))
  await app.admin('POST', '/articles', article({ title: 'Scheduled', publishedAt: '2999-01-01' }))
  await app.admin('POST', '/articles', article({ title: 'Live' }))
  assert.equal((await app.anonymous('GET', '/api/articles/draft')).status, 404)
  assert.equal((await app.anonymous('GET', '/api/articles/scheduled')).status, 404)
  const { body } = await app.anonymous('GET', '/api/articles')
  assert.deepEqual(body.map((row: { title: string }) => row.title), ['Live'])
})

test('journals of an unpublished project stay private', async () => {
  const { body: owner } = await app.admin('POST', '/projects', project({ title: 'Secret', published: false }))
  await app.admin('POST', '/journals', { projectId: owner.id, title: 'Peek', body: 'x', published: true })
  assert.equal((await app.anonymous('GET', '/api/projects/secret/journals/peek')).status, 404)
  const { body } = await app.anonymous('GET', '/api/journals')
  assert.ok(!body.some((row: { title: string }) => row.title === 'Peek'))
})

test('journals over 2000 characters are refused with a field message', async () => {
  const { body: owner } = await app.admin('POST', '/projects', project({ title: 'Limits' }))
  const response = await app.admin('POST', '/journals', { projectId: owner.id, title: 'Long', body: 'x'.repeat(2001) })
  assert.equal(response.status, 400)
  assert.match(response.body.fields.body, /2000/)
})

test('an apostrophe does not split a word in the address', async () => {
  for (const title of ["A beginner's guide", 'A beginner’s guide']) {
    const { body } = await app.admin('POST', '/articles', article({ title }))
    assert.equal(body.slug, 'a-beginners-guide')
    await app.admin('DELETE', `/articles/${body.id}`)
  }
})

test('editing changes a post and duplicate slugs are refused', async () => {
  const { body: first } = await app.admin('POST', '/articles', article({ title: 'One' }))
  await app.admin('POST', '/articles', article({ title: 'Two' }))
  assert.equal((await app.admin('PUT', `/articles/${first.id}`, article({ title: 'One edited', slug: 'one' }))).status, 200)
  assert.equal((await app.anonymous('GET', '/api/articles/one')).body.title, 'One edited')
  assert.equal((await app.admin('PUT', `/articles/${first.id}`, article({ slug: 'two' }))).status, 409)
})

test('deleting a project deletes its journals', async () => {
  const { body: owner } = await app.admin('POST', '/projects', project({ title: 'Doomed' }))
  const { body: journal } = await app.admin('POST', '/journals', { projectId: owner.id, title: 'Gone', body: 'x' })
  assert.equal((await app.admin('DELETE', `/projects/${owner.id}`)).status, 204)
  assert.equal((await app.admin('GET', `/journals/${journal.id}`)).status, 404)
})

test('script links cannot be stored as a demo url', async () => {
  assert.equal((await app.admin('POST', '/projects', project({ title: 'Bad', demoUrl: 'javascript:alert(1)' }))).status, 400)
})
