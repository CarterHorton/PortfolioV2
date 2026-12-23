import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { project, startApp, type TestApp } from './harness.ts'

let app: TestApp
before(async () => { app = await startApp() })
after(() => app.stop())

test('a project gets a slug from its title and keeps its repository', async () => {
  const created = await app.admin('POST', '/projects', project({ title: 'Café & Robots!', repo: 'CarterHorton/site' }))
  assert.equal(created.status, 201)
  assert.equal(created.body.slug, 'cafe-robots')
  const { body } = await app.anonymous('GET', '/api/projects/cafe-robots')
  assert.equal(body.repo, 'CarterHorton/site')
})

test('unpublished projects stay private', async () => {
  await app.admin('POST', '/projects', project({ title: 'Secret', published: false }))
  assert.equal((await app.anonymous('GET', '/api/projects/secret')).status, 404)
})

test('editing changes a project and duplicate slugs are refused', async () => {
  const { body: first } = await app.admin('POST', '/projects', project({ title: 'One' }))
  await app.admin('POST', '/projects', project({ title: 'Two' }))
  assert.equal((await app.admin('PUT', `/projects/${first.id}`, project({ title: 'One edited', slug: 'one' }))).status, 200)
  assert.equal((await app.anonymous('GET', '/api/projects/one')).body.title, 'One edited')
  assert.equal((await app.admin('PUT', `/projects/${first.id}`, project({ slug: 'two' }))).status, 409)
})

test('script links cannot be stored as a demo url', async () => {
  assert.equal((await app.admin('POST', '/projects', project({ title: 'Bad', demoUrl: 'javascript:alert(1)' }))).status, 400)
})
