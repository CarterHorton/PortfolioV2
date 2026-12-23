import argon2 from 'argon2'
import connectPgSimple from 'connect-pg-simple'
import { type RequestHandler, Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import session from 'express-session'
import passport from 'passport'
import { Strategy as LocalStrategy } from 'passport-local'
import { z } from 'zod'
import { type Pool, transaction } from './db.ts'
import { HttpError } from './errors.ts'

const SESSION_MS = 14 * 24 * 60 * 60 * 1000
const PRUNE_SECONDS = 60 * 60
const COOKIE = 'session'

declare global {
  namespace Express {
    interface User {
      username: string
    }
  }
}

export type AuthOptions = { sessionSecret: string; cookieSecure: boolean; loginAttempts: number }

export async function setAdmin(pool: Pool, username: string, password: string): Promise<void> {
  const passwordHash = await argon2.hash(password)
  await transaction(pool, async (client) => {
    await client.query(
      `INSERT INTO admin (username, password_hash) VALUES ($1, $2)
       ON CONFLICT (id) DO UPDATE SET username = excluded.username, password_hash = excluded.password_hash`,
      [username, passwordHash],
    )
    await client.query('DELETE FROM sessions')
  })
}

export function createAuth(pool: Pool, options: AuthOptions) {
  const authenticator = new passport.Passport()
  const unknownUserHash = argon2.hash('nobody has this password')

  authenticator.use(
    new LocalStrategy((username, password, done) => {
      const verify = async () => {
        const { rows } = await pool.query('SELECT username, password_hash FROM admin')
        const admin = rows[0]?.username === username ? rows[0] : undefined
        const matches = await argon2.verify(admin?.password_hash ?? (await unknownUserHash), password)
        return admin && matches ? { username } : false
      }
      verify().then((user) => done(null, user), done)
    }),
  )
  authenticator.serializeUser((user, done) => done(null, user.username))
  authenticator.deserializeUser((username: string, done) => done(null, { username }))

  const PostgresStore = connectPgSimple(session)
  const cookie = { httpOnly: true, sameSite: 'lax', secure: options.cookieSecure, maxAge: SESSION_MS } as const
  const readSession: RequestHandler[] = [
    session({
      name: COOKIE,
      secret: options.sessionSecret,
      store: new PostgresStore({ pool, tableName: 'sessions', pruneSessionInterval: PRUNE_SECONDS }),
      resave: false,
      saveUninitialized: false,
      cookie,
    }),
    authenticator.session(),
  ]

  const requireAdmin: RequestHandler = (req, _res, next) => {
    if (!req.isAuthenticated()) throw new HttpError(401, 'Please sign in.')
    next()
  }

  const credentials = z.object({ username: z.string().max(200), password: z.string().max(1000) })
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: options.loginAttempts,
    skipSuccessfulRequests: true,
    message: { error: 'Too many attempts. Try again in 15 minutes.' },
  })

  const routes = Router()
  routes.post('/login', limiter, (req, res, next) => {
    if (options.cookieSecure && !req.secure) {
      throw new HttpError(400, 'Signing in needs https. To sign in over plain http, set COOKIE_SECURE=false in .env and restart.')
    }
    credentials.parse(req.body)
    authenticator.authenticate('local', (error: unknown, user: Express.User | false) => {
      if (error) return next(error)
      if (!user) return next(new HttpError(401, 'Wrong username or password.'))
      req.logIn(user, (loginError) => (loginError ? next(loginError) : res.json({ ok: true })))
    })(req, res, next)
  })
  routes.post('/logout', (req, res, next) => {
    req.session.destroy((error) => {
      if (error) return next(error)
      const { maxAge: _, ...cleared } = cookie
      res.clearCookie(COOKIE, cleared).json({ ok: true })
    })
  })

  return { readSession, requireAdmin, routes }
}
