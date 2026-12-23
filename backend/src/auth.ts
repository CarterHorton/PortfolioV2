import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import type { Request, RequestHandler } from 'express'
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { type Pool, transaction } from './db.ts'
import { HttpError } from './errors.ts'

const COOKIE = 'session'
const SESSION_MS = 14 * 24 * 60 * 60 * 1000
const SCRYPT = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 }

export const newToken = () => randomBytes(32).toString('base64url')
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, SCRYPT, (error, key) => (error ? reject(error) : resolve(key)))
  })
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  return `${salt.toString('hex')}:${(await derive(password, salt)).toString('hex')}`
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, key] = stored.split(':').map((part) => Buffer.from(part, 'hex'))
  return timingSafeEqual(await derive(password, salt), key)
}

const placeholderHash = `${'00'.repeat(16)}:${'00'.repeat(64)}`

export async function setAdmin(pool: Pool, username: string, password: string): Promise<void> {
  const passwordHash = await hashPassword(password)
  await transaction(pool, async (client) => {
    await client.query(
      `INSERT INTO admin (username, password_hash) VALUES ($1, $2)
       ON CONFLICT (id) DO UPDATE SET username = excluded.username, password_hash = excluded.password_hash`,
      [username, passwordHash],
    )
    await client.query('DELETE FROM sessions')
  })
}

function readSessionToken(req: Request): string | undefined {
  const pair = req.headers.cookie?.split(/;\s*/).find((entry) => entry.startsWith(`${COOKIE}=`))
  return pair?.slice(COOKIE.length + 1)
}

export function requireAdmin(pool: Pool): RequestHandler {
  return async (req, _res, next) => {
    const token = readSessionToken(req)
    const { rowCount } = token
      ? await pool.query('SELECT 1 FROM sessions WHERE token_hash = $1 AND expires_at > now()', [hashToken(token)])
      : { rowCount: 0 }
    if (!rowCount) throw new HttpError(401, 'Please sign in.')
    next()
  }
}

export function authRoutes(pool: Pool, options: { cookieSecure: boolean; loginAttempts: number }): Router {
  const router = Router()
  const cookie = { httpOnly: true, sameSite: 'lax', secure: options.cookieSecure, path: '/' } as const
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: options.loginAttempts,
    skipSuccessfulRequests: true,
    message: { error: 'Too many attempts. Try again in 15 minutes.' },
  })
  const credentials = z.object({ username: z.string().max(200), password: z.string().max(1000) })

  router.post('/login', limiter, async (req, res) => {
    const { username, password } = credentials.parse(req.body)
    const { rows } = await pool.query('SELECT username, password_hash FROM admin')
    const passwordMatches = await verifyPassword(password, rows[0]?.password_hash ?? placeholderHash)
    if (!passwordMatches || rows[0]?.username !== username) {
      throw new HttpError(401, 'Wrong username or password.')
    }
    const token = newToken()
    await pool.query('DELETE FROM sessions WHERE expires_at <= now()')
    await pool.query('INSERT INTO sessions (token_hash, expires_at) VALUES ($1, $2)', [
      hashToken(token),
      new Date(Date.now() + SESSION_MS),
    ])
    res.cookie(COOKIE, token, { ...cookie, maxAge: SESSION_MS }).json({ ok: true })
  })

  router.post('/logout', async (req, res) => {
    const token = readSessionToken(req)
    if (token) await pool.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)])
    res.clearCookie(COOKIE, cookie).json({ ok: true })
  })

  return router
}
