import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import sharp from 'sharp'
import { article, project, startApp, type TestApp } from './harness.ts'

let app: TestApp
let live: { id: number }
let draft: { id: number }
before(async () => {
  app = await startApp()
  live = (await app.admin('POST', '/projects', project({ title: 'Live' }))).body
  draft = (await app.admin('POST', '/projects', project({ title: 'Draft', published: false }))).body
})
after(() => app.stop())

const journal = (extra = {}) => ({ projectId: live.id, title: 'Entry', body: 'Text', ...extra })

async function refuses(path: string, body: object, field: string) {
  const response = await app.admin('POST', path, body)
  assert.equal(response.status, 400, `${path} accepted a bad ${field}`)
  assert.ok(response.body.fields?.[field], `${path} did not explain what is wrong with ${field}`)
}

test('the editor form cannot be bypassed', async () => {
  await refuses('/projects', project({ title: '  ' }), 'title')
  await refuses('/projects', project({ title: 'x'.repeat(201) }), 'title')
  await refuses('/projects', project({ description: '' }), 'description')
  await refuses('/projects', project({ slug: 'Not A Slug' }), 'slug')
  await refuses('/projects', project({ repo: 'https://github.com/a/b' }), 'repo')
  await refuses('/projects', project({ demoUrl: 'javascript:alert(1)' }), 'demoUrl')
  await refuses('/articles', article({ description: '' }), 'description')
  await refuses('/articles', article({ body: '   ' }), 'body')
  await refuses('/articles', article({ publishedAt: 'someday' }), 'publishedAt')
  await refuses('/journals', journal({ body: 'x'.repeat(2001) }), 'body')
  await refuses('/journals', journal({ projectId: undefined }), 'projectId')
})

test('an empty date is refused instead of becoming 1970', async () => {
  await refuses('/articles', article({ publishedAt: null }), 'publishedAt')
  await refuses('/projects', project({ startedAt: null }), 'startedAt')
})

test('a project cannot finish before it started', async () => {
  await refuses('/projects', project({ startedAt: '2026-05-02', endedAt: '2026-05-01' }), 'endedAt')
  assert.equal((await app.admin('POST', '/projects', project({ title: 'One day', startedAt: '2026-05-01', endedAt: '2026-05-01' }))).status, 201)
})

test('only published projects can be followed', async () => {
  const response = await app.anonymous('POST', '/api/subscribers', { email: 'reader@example.com', articles: false, projectIds: [draft.id] })
  assert.equal(response.status, 400)
  assert.equal(app.outbox.length, 0)
})

test('signing up for nothing is refused', async () => {
  assert.equal((await app.anonymous('POST', '/api/subscribers', { email: 'reader@example.com', articles: false })).status, 400)
})

test('subscribers are only told about postings the public can read', async () => {
  const { body: hidden } = await app.admin('POST', '/journals', journal({ projectId: draft.id, title: 'Hidden', published: true }))
  const { body: future } = await app.admin('POST', '/articles', article({ title: 'Future', publishedAt: '2999-01-01' }))
  assert.equal((await app.admin('POST', `/journals/${hidden.id}/notify`)).status, 409)
  assert.equal((await app.admin('POST', `/articles/${future.id}/notify`)).status, 409)
})

test('pictures stay private until something published uses them', async () => {
  const form = new FormData()
  const picture = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#33ca7f' } }).png().toBuffer()
  form.append('image', new Blob([new Uint8Array(picture)], { type: 'image/png' }), 'a.png')
  const { body: image } = await app.admin('POST', '/images', form)
  const path = `/api/images/${image.id}`
  const { body: post } = await app.admin('POST', '/articles', article({ title: 'Pictured', body: `![a](${path})`, published: false }))

  assert.equal((await app.anonymous('GET', path)).status, 404)
  const seenByAdmin = await app.asAdmin('GET', path)
  assert.equal(seenByAdmin.status, 200)
  assert.match(seenByAdmin.headers.get('cache-control')!, /private/)

  await app.admin('PUT', `/articles/${post.id}`, article({ title: 'Pictured', body: `![a](${path})` }))
  const published = await app.anonymous('GET', path)
  assert.equal(published.status, 200)
  assert.match(published.headers.get('cache-control')!, /public/)
})
