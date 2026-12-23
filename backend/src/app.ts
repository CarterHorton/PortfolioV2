import express, { type Express } from 'express'
import type { Pool } from './db.ts'
import { errorHandler } from './errors.ts'

export type AppOptions = {
  pool: Pool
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
  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found.' })
  })
  app.use(errorHandler)
  return app
}
