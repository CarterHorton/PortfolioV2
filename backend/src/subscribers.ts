import { type RequestHandler, Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { type Pool, transaction } from './db.ts'
import { HttpError } from './errors.ts'
import { rowId } from './ids.ts'
import { type Email, MAX_BATCH, type Mailer } from './mailer.ts'
import { hashToken, newToken } from './tokens.ts'

const escapes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }
const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (character) => escapes[character])

function compose(to: string, subject: string, body: string, action: { label: string; url: string }, unsubscribe?: { page: string; oneClick: string }): Email {
  const footer = unsubscribe ? `\n\nChange what you get, or unsubscribe: ${unsubscribe.page}` : ''
  const footerHtml = unsubscribe
    ? `<p style="font-size:13px;color:#373f51"><a href="${unsubscribe.page}" style="color:#373f51">Change what you get, or unsubscribe</a></p>`
    : ''
  return {
    to,
    subject,
    text: `${body}\n\n${action.label}: ${action.url}${footer}`,
    html: `<div style="font-family:system-ui,sans-serif;max-width:560px;color:#1b1b1e;line-height:1.6">
<h1 style="font-size:20px">${escapeHtml(subject)}</h1>
<p>${escapeHtml(body)}</p>
<p><a href="${action.url}" style="display:inline-block;padding:10px 16px;border-radius:6px;background:#33ca7f;color:#1b1b1e;text-decoration:none">${escapeHtml(action.label)}</a></p>
${footerHtml}</div>`,
    unsubscribeUrl: unsubscribe?.oneClick,
  }
}

const choices = z.object({
  articles: z.boolean().default(true),
  projectIds: z.array(rowId).max(100).default([]),
})
const signup = choices.extend({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address.')),
  name: z.string().trim().max(100).default(''),
})
const tokenInput = z.object({ token: z.string().min(1).max(200) })
const preferences = tokenInput.extend({ articles: z.boolean(), projectIds: z.array(rowId).max(100) })

async function checkChoices(pool: Pool, { articles, projectIds }: z.infer<typeof choices>): Promise<number[]> {
  if (!articles && projectIds.length === 0) throw new HttpError(400, 'Choose articles or at least one project.')
  const wanted = [...new Set(projectIds)]
  const { rowCount: followable } = await pool.query('SELECT 1 FROM projects WHERE published AND id = ANY($1)', [wanted])
  if (followable !== wanted.length) throw new HttpError(400, 'One of those projects can no longer be followed. Reload the page and try again.')
  return wanted
}

export function publicSubscriberRoutes(pool: Pool, mailer: Mailer, siteUrl: string, signupsPerDay: number): Router {
  const router = Router()
  const limiter: RequestHandler = rateLimit({
    windowMs: 24 * 60 * 60 * 1000,
    limit: signupsPerDay,
    message: { error: 'Too many sign-ups from here. Try again tomorrow.' },
  })

  router.post('/subscribers', limiter, async (req, res) => {
    const { email, name, articles, projectIds } = signup.parse(req.body)
    const wanted = await checkChoices(pool, { articles, projectIds })
    const token = newToken()
    await pool.query("DELETE FROM subscription_requests WHERE created_at < now() - interval '7 days'")
    /** Anyone can type anyone's address here, so each address gets at most one confirmation email every ten minutes. */
    const { rowCount: accepted } = await pool.query(
      `INSERT INTO subscription_requests (token_hash, email, name, wants_articles, project_ids) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO UPDATE
       SET token_hash = excluded.token_hash, name = excluded.name, wants_articles = excluded.wants_articles,
           project_ids = excluded.project_ids, created_at = now()
       WHERE subscription_requests.created_at < now() - interval '10 minutes'`,
      [hashToken(token), email, name || null, articles, wanted],
    )
    if (!accepted) {
      res.status(202).json({ ok: true })
      return
    }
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
      await pool.query('DELETE FROM subscription_requests WHERE token_hash = $1', [hashToken(token)])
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
        `INSERT INTO follows (subscriber_id, project_id) SELECT $1, id FROM projects WHERE published AND id = ANY($2) ON CONFLICT DO NOTHING`,
        [saved[0].id, request.project_ids],
      )
    })
    res.json({ ok: true })
  })

  router.get('/preferences', async (req, res) => {
    const { token } = tokenInput.parse(req.query)
    const { rows } = await pool.query(
      `SELECT s.wants_articles AS articles, coalesce(array_agg(p.id ORDER BY p.id) FILTER (WHERE p.id IS NOT NULL), '{}') AS "projectIds"
       FROM subscribers s LEFT JOIN follows f ON f.subscriber_id = s.id LEFT JOIN projects p ON p.id = f.project_id AND p.published
       WHERE s.unsubscribe_token = $1 GROUP BY s.id`,
      [token],
    )
    res.set('Cache-Control', 'no-store')
    res.json(rows[0] ?? null)
  })

  router.put('/preferences', async (req, res) => {
    const { token, articles, projectIds } = preferences.parse(req.body)
    const wanted = await checkChoices(pool, { articles, projectIds })
    await transaction(pool, async (client) => {
      const { rows } = await client.query('UPDATE subscribers SET wants_articles = $2 WHERE unsubscribe_token = $1 RETURNING id', [token, articles])
      if (!rows[0]) throw new HttpError(404, 'This link no longer works.')
      /** Readers cannot see unpublished projects here, so following one is left as it was. */
      await client.query(
        `DELETE FROM follows WHERE subscriber_id = $1 AND project_id <> ALL($2) AND project_id IN (SELECT id FROM projects WHERE published)`,
        [rows[0].id, wanted],
      )
      await client.query('INSERT INTO follows (subscriber_id, project_id) SELECT $1, unnest($2::int[]) ON CONFLICT DO NOTHING', [rows[0].id, wanted])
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

type Announcement = { title: string; description: string; url: string; recipients: string; key: number }

async function claim(pool: Pool, type: 'articles' | 'journals', postingId: number, siteUrl: string): Promise<Announcement> {
  const query =
    type === 'articles'
      ? `UPDATE articles SET notified_at = now()
         WHERE id = $1 AND notified_at IS NULL AND published AND published_at <= now()
         RETURNING id AS key, title, description, '/articles/' || slug AS path`
      : `UPDATE journals j SET notified_at = now() FROM projects p
         WHERE j.id = $1 AND p.id = j.project_id AND j.notified_at IS NULL
           AND j.published AND p.published AND j.published_at <= now()
         RETURNING p.id AS key, p.title || ': ' || j.title AS title, j.description,
                   '/projects/' || p.slug || '/journals/' || j.slug AS path`
  const { rows } = await pool.query(query, [postingId])
  if (!rows[0]) throw new HttpError(409, 'This is not published yet, or subscribers were already told about it.')
  return {
    ...rows[0],
    url: siteUrl + rows[0].path,
    recipients:
      type === 'articles'
        ? 'SELECT email, unsubscribe_token FROM subscribers WHERE wants_articles AND $1::int IS NOT NULL ORDER BY id'
        : 'SELECT s.email, s.unsubscribe_token FROM subscribers s JOIN follows f ON f.subscriber_id = s.id WHERE f.project_id = $1 ORDER BY s.id',
  }
}

export function adminSubscriberRoutes(pool: Pool, mailer: Mailer, siteUrl: string): Router {
  const router = Router()
  const target = z.object({ type: z.enum(['articles', 'journals']), id: rowId })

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
    const { rowCount } = await pool.query('DELETE FROM subscribers WHERE id = $1', [rowId.parse(req.params.id)])
    if (!rowCount) throw new HttpError(404, 'Subscriber not found.')
    res.status(204).end()
  })

  router.post('/:type/:id/notify', async (req, res) => {
    const { type, id } = target.parse(req.params)
    const post = await claim(pool, type, id, siteUrl)
    const { rows } = await pool.query(post.recipients, [post.key])
    const emails = rows.map((row) =>
      compose(row.email, post.title, post.description || 'There is a new update to read.', { label: 'Read it', url: post.url }, {
        page: `${siteUrl}/unsubscribe?token=${row.unsubscribe_token}`,
        oneClick: `${siteUrl}/api/unsubscribe?token=${row.unsubscribe_token}`,
      }),
    )
    let sent = 0
    try {
      for (; sent < emails.length; sent += MAX_BATCH) await mailer.send(emails.slice(sent, sent + MAX_BATCH))
    } catch (error) {
      console.error(error)
      if (sent === 0) await pool.query(`UPDATE ${type} SET notified_at = NULL WHERE id = $1`, [id])
      throw new HttpError(502, `The email provider failed after ${sent} of ${emails.length} emails.`)
    }
    res.json({ sent: emails.length })
  })

  return router
}
