import { type RequestHandler, Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { hashToken, newToken } from './auth.ts'
import { type Pool, transaction } from './db.ts'
import { HttpError } from './errors.ts'
import { type Email, type Mailer } from './mailer.ts'

const escapes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }
const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (character) => escapes[character])

function compose(to: string, subject: string, body: string, action: { label: string; url: string }): Email {
  return {
    to,
    subject,
    text: `${body}\n\n${action.label}: ${action.url}`,
    html: `<div style="font-family:system-ui,sans-serif;max-width:560px;color:#1b1b1e;line-height:1.6">
<h1 style="font-size:20px">${escapeHtml(subject)}</h1>
<p>${escapeHtml(body)}</p>
<p><a href="${action.url}" style="display:inline-block;padding:10px 16px;border-radius:6px;background:#33ca7f;color:#1b1b1e;text-decoration:none">${escapeHtml(action.label)}</a></p></div>`,
  }
}

const signup = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address.')),
  name: z.string().trim().max(100).default(''),
  articles: z.boolean().default(true),
  projectIds: z.array(z.number().int().positive()).max(100).default([]),
})
const tokenInput = z.object({ token: z.string().min(1).max(200) })

export function publicSubscriberRoutes(pool: Pool, mailer: Mailer, siteUrl: string, signupsPerHour: number): Router {
  const router = Router()
  const limiter: RequestHandler = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: signupsPerHour,
    message: { error: 'Too many sign-ups from here. Try again in an hour.' },
  })

  router.post('/subscribers', limiter, async (req, res) => {
    const { email, name, articles, projectIds } = signup.parse(req.body)
    if (!articles && projectIds.length === 0) throw new HttpError(400, 'Choose articles or at least one project.')
    const token = newToken()
    await pool.query("DELETE FROM subscription_requests WHERE email = $1 OR created_at < now() - interval '7 days'", [email])
    await pool.query(
      `INSERT INTO subscription_requests (token_hash, email, name, wants_articles, project_ids) VALUES ($1, $2, $3, $4, $5)`,
      [hashToken(token), email, name || null, articles, projectIds],
    )
    try {
      await mailer.send([
        compose(
          email,
          'Confirm your subscription',
          'Someone, hopefully you, signed up for updates from Carter Horton. If it was not you, ignore this email and nothing will be sent.',
          { label: 'Confirm my email', url: `${siteUrl}/subscribe/confirm?token=${token}` },
        ),
      ])
    } catch (error) {
      console.error(error)
      throw new HttpError(502, 'The confirmation email could not be sent. Please try again later.')
    }
    res.status(202).json({ ok: true })
  })

  router.post('/subscribers/confirm', async (req, res) => {
    const { token } = tokenInput.parse(req.body)
    await transaction(pool, async (client) => {
      const { rows } = await client.query(
        "DELETE FROM subscription_requests WHERE token_hash = $1 AND created_at >= now() - interval '7 days' RETURNING *",
        [hashToken(token)],
      )
      const request = rows[0]
      if (!request) throw new HttpError(404, 'That link has expired or was already used.')
      const { rows: saved } = await client.query(
        `INSERT INTO subscribers (email, name, wants_articles, unsubscribe_token) VALUES ($1, $2, $3, $4)
         ON CONFLICT (email) DO UPDATE
         SET name = coalesce(excluded.name, subscribers.name),
             wants_articles = subscribers.wants_articles OR excluded.wants_articles
         RETURNING id`,
        [request.email, request.name, request.wants_articles, newToken()],
      )
      await client.query(
        `INSERT INTO follows (subscriber_id, project_id) SELECT $1, id FROM projects WHERE id = ANY($2) ON CONFLICT DO NOTHING`,
        [saved[0].id, request.project_ids],
      )
    })
    res.json({ ok: true })
  })

  router.post('/unsubscribe', async (req, res) => {
    const { token } = tokenInput.parse(req.query.token ? req.query : req.body)
    await pool.query(
      `WITH gone AS (DELETE FROM subscribers WHERE unsubscribe_token = $1 RETURNING email)
       DELETE FROM subscription_requests WHERE email IN (SELECT email FROM gone)`,
      [token],
    )
    res.json({ ok: true })
  })

  return router
}

export function adminSubscriberRoutes(pool: Pool): Router {
  const router = Router()

  router.get('/subscribers', async (_req, res) => {
    const { rows } = await pool.query(
      `SELECT s.id, s.email, s.name, s.wants_articles AS "wantsArticles", s.created_at AS "createdAt",
              coalesce(array_agg(p.title ORDER BY p.title) FILTER (WHERE p.id IS NOT NULL), '{}') AS following
       FROM subscribers s LEFT JOIN follows f ON f.subscriber_id = s.id LEFT JOIN projects p ON p.id = f.project_id
       GROUP BY s.id ORDER BY s.created_at DESC`,
    )
    res.json(rows)
  })

  router.delete('/subscribers/:id', async (req, res) => {
    const { rowCount } = await pool.query('DELETE FROM subscribers WHERE id = $1', [
      z.coerce.number().int().positive().parse(req.params.id),
    ])
    if (!rowCount) throw new HttpError(404, 'Subscriber not found.')
    res.status(204).end()
  })

  return router
}
