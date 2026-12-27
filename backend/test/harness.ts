import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp, type AppOptions } from '../src/app.ts'
import { setAdmin } from '../src/auth.ts'
import { createPool, migrate, type Queryable } from '../src/db.ts'
import type { Email } from '../src/mailer.ts'

const adminUrl = process.env.TEST_DATABASE_URL ?? 'postgres://postgres:test@127.0.0.1:55432/postgres'
export const credentials = { username: 'carter', password: 'correct horse battery' }

export async function startApp(overrides: Partial<AppOptions> = {}, seed?: (db: Queryable) => Promise<void>) {
  const name = `test_${randomUUID().replaceAll('-', '')}`
  const root = createPool(adminUrl)
  await root.query(`CREATE DATABASE ${name}`)
  const url = new URL(adminUrl)
  url.pathname = name
  const pool = createPool(url.href)
  await migrate(pool, seed)
  await setAdmin(pool, credentials.username, credentials.password)
  const uploadDir = await mkdtemp(join(tmpdir(), 'portfolio-uploads-'))
  const outbox: Email[] = []
  const app = createApp({
    pool,
    mailer: { send: async (emails) => void outbox.push(...emails) },
    github: {
      repos: async () => new Map([['carterhorton/site', { url: 'https://github.com/CarterHorton/site', pushedAt: '2026-12-01T00:00:00Z', language: 'TypeScript', stars: 3 }]]),
      summary: async () => ({ username: 'CarterHorton', profileUrl: 'https://github.com/CarterHorton', recent: [], activity: null }),
    },
    cloudflare: null,
    siteUrl: 'https://example.test',
    uploadDir,
    cookieSecure: false,
    sessionSecret: 'only for tests',
    signupsPerDay: 1000,
    ...overrides,
  })
  const server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

  async function call(method: string, path: string, body?: unknown, cookie?: string) {
    const isForm = body instanceof FormData
    const response = await fetch(base + path, {
      method,
      headers: { 'X-Forwarded-Proto': 'https', ...(cookie && { cookie }), ...(body !== undefined && !isForm && { 'Content-Type': 'application/json' }) },
      body: isForm ? body : body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await response.text()
    const isJson = response.headers.get('content-type')?.includes('json')
    return { status: response.status, headers: response.headers, body: isJson ? JSON.parse(text) : text }
  }

  const login = await call('POST', '/api/admin/login', credentials)
  const cookie = login.headers.get('set-cookie')!.split(';')[0]

  return {
    pool,
    outbox,
    databaseUrl: url.href,
    base,
    anonymous: (method: string, path: string, body?: unknown) => call(method, path, body),
    asAdmin: (method: string, path: string, body?: unknown) => call(method, path, body, cookie),
    admin: (method: string, path: string, body?: unknown) => call(method, `/api/admin${path}`, body, cookie),
    async stop() {
      server.closeAllConnections()
      await new Promise((resolve) => server.close(resolve))
      await pool.end()
      await root.query(`DROP DATABASE ${name}`)
      await root.end()
      await rm(uploadDir, { recursive: true })
    },
  }
}

export type TestApp = Awaited<ReturnType<typeof startApp>>
export const project = (extra = {}) => ({ title: 'Portfolio V2', description: 'A rebuild.', published: true, ...extra })
export const article = (extra = {}) => ({ title: 'Hello World', description: 'First post.', body: '# Hi', published: true, ...extra })
