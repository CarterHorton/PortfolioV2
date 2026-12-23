import express, { type Express } from 'express'
import { authRoutes, requireAdmin } from './auth.ts'
import type { Pool } from './db.ts'
import { errorHandler } from './errors.ts'

export type AppOptions = {
  pool: Pool
  cookieSecure: boolean
  loginAttempts?: number
}

export function createApp(options: AppOptions): Express {
  const { pool } = options
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', 'loopback, linklocal, uniquelocal')
  app.use(express.json({ limit: '1mb' }))

  app.get('/api/health', async (_req, res) => {
    await pool.query('SELECT 1')
    res.json({ ok: true })
  })
  app.use('/api/admin', authRoutes(pool, { cookieSecure: options.cookieSecure, loginAttempts: options.loginAttempts ?? 10 }))

  app.use('/api/admin', requireAdmin(pool))
  app.get('/api/admin/me', (_req, res) => {
    res.json({ ok: true })
  })

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found.' })
  })
  app.use(errorHandler)
  return app
}
