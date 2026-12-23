import express, { type Express } from 'express'
import { createAuth } from './auth.ts'
import { adminContentRoutes, publicContentRoutes } from './content.ts'
import type { Pool } from './db.ts'
import { errorHandler } from './errors.ts'
import type { GitHub } from './github.ts'
import { adminImageRoutes, publicImageRoutes } from './images.ts'
import type { Mailer } from './mailer.ts'
import { type Cloudflare, internalRoutes, statsRoutes } from './stats.ts'
import { adminSubscriberRoutes, publicSubscriberRoutes } from './subscribers.ts'

export type AppOptions = {
  pool: Pool
  mailer: Mailer
  github: GitHub
  cloudflare: Cloudflare
  siteUrl: string
  uploadDir: string
  cookieSecure: boolean
  sessionSecret: string
  loginAttempts?: number
  signupsPerHour?: number
}

export function createApp(options: AppOptions): Express {
  const { pool, mailer, github, siteUrl, uploadDir } = options
  const auth = createAuth(pool, {
    sessionSecret: options.sessionSecret,
    cookieSecure: options.cookieSecure,
    loginAttempts: options.loginAttempts ?? 10,
  })
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', 'loopback, linklocal, uniquelocal')
  app.use(express.json({ limit: '1mb' }))

  app.get('/api/health', async (_req, res) => {
    await pool.query('SELECT 1')
    res.json({ ok: true })
  })
  app.use('/internal', internalRoutes(pool))
  app.use('/api/images', publicImageRoutes(pool, uploadDir, auth.readSession))
  app.use('/api', publicContentRoutes(pool, github))
  app.use('/api', publicSubscriberRoutes(pool, mailer, siteUrl, options.signupsPerHour ?? 10))
  app.use('/api/admin', auth.readSession, auth.routes, auth.requireAdmin)
  app.get('/api/admin/me', (_req, res) => {
    res.json({ ok: true })
  })
  app.use('/api/admin/images', adminImageRoutes(pool, uploadDir))
  app.use('/api/admin', adminSubscriberRoutes(pool, mailer, siteUrl))
  app.use('/api/admin', statsRoutes(pool, options.cloudflare))
  app.use('/api/admin', adminContentRoutes(pool))

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found.' })
  })
  app.use(errorHandler)
  return app
}
