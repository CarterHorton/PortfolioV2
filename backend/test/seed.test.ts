import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { migrate } from '../src/db.ts'
import { seedOldSite } from '../src/seed.ts'
import { startApp, type TestApp } from './harness.ts'

let app: TestApp
before(async () => {
  app = await startApp({}, seedOldSite)
})
after(() => app.stop())

test('a new database starts with the projects and journals from the old site', async () => {
  const { body: projects } = await app.anonymous('GET', '/api/projects')
  assert.deepEqual(
    Object.fromEntries(projects.map((project: { slug: string; journalCount: number }) => [project.slug, project.journalCount])),
    { 'portfolio-database': 7, 'usb-encryption': 4, 'the-portfolio-website': 7, 'learning-networking': 1, 'cached-out': 1 },
  )
  const { body: journals } = await app.anonymous('GET', '/api/journals')
  assert.equal(journals.length, 20)
  const teapot = journals.find((journal: { title: string }) => journal.title === "418 - I'm a teapot")
  assert.equal(teapot.publishedAt.slice(0, 10), '2026-06-16')
})

test('starting again does not bring back what was deleted', async () => {
  await app.pool.query("DELETE FROM projects WHERE slug <> 'cached-out'")
  await migrate(app.pool, seedOldSite)
  assert.equal((await app.anonymous('GET', '/api/projects')).body.length, 1)
})
