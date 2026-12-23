import { createHash, randomBytes } from 'node:crypto'
import { Router } from 'express'
import { isbot } from 'isbot'
import { z } from 'zod'
import type { Pool } from './db.ts'

export type CloudflareDay = { date: string; requests: number; pageViews: number; visitors: number }
export type Cloudflare = { daily(): Promise<CloudflareDay[]> } | null

const AI_BOTS = [
  'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot',
  'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot', 'Amazonbot', 'Bytespider', 'CCBot', 'meta-externalagent',
]

export function classify(userAgent: string): string {
  const lower = userAgent.toLowerCase()
  const known = AI_BOTS.find((name) => lower.includes(name.toLowerCase()))
  return known ?? (!userAgent || isbot(userAgent) ? 'Other bots' : '')
}

export function createCloudflare(token?: string, zoneId?: string): Cloudflare {
  if (!token || !zoneId) return null
  return {
    async daily() {
      const query = `query ($zone: String!, $since: Date!) {
        viewer { zones(filter: { zoneTag: $zone }) {
          httpRequests1dGroups(limit: 30, filter: { date_geq: $since }, orderBy: [date_ASC]) {
            dimensions { date } sum { requests pageViews } uniq { uniques }
          }
        } }
      }`
      const since = new Date(Date.now() - 29 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      const response = await fetch('https://api.cloudflare.com/client/v4/graphql', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, variables: { zone: zoneId, since } }),
        signal: AbortSignal.timeout(6000),
      })
      const payload = (await response.json()) as {
        errors?: { message: string }[] | null
        data?: {
          viewer: {
            zones: {
              httpRequests1dGroups: {
                dimensions: { date: string }
                sum: { requests: number; pageViews: number }
                uniq: { uniques: number }
              }[]
            }[]
          }
        }
      }
      if (!response.ok || payload.errors?.length || !payload.data) {
        throw new Error(payload.errors?.[0]?.message ?? `Cloudflare returned ${response.status}`)
      }
      return (payload.data.viewer.zones[0]?.httpRequests1dGroups ?? []).map((group) => ({
        date: group.dimensions.date,
        requests: group.sum.requests,
        pageViews: group.sum.pageViews,
        visitors: group.uniq.uniques,
      }))
    },
  }
}

const view = z.object({
  path: z.string().startsWith('/').max(300),
  userAgent: z.string().max(1000).default(''),
  ip: z.string().max(100).default(''),
})

export function internalRoutes(pool: Pool): Router {
  const router = Router()
  let salt = { day: '', value: '' }

  router.post('/views', async (req, res) => {
    const { path, userAgent, ip } = view.parse(req.body)
    const day = new Date().toISOString().slice(0, 10)
    const bot = classify(userAgent)
    await pool.query(
      `INSERT INTO page_views (day, path, bot, views) VALUES ($1, $2, $3, 1)
       ON CONFLICT (day, path, bot) DO UPDATE SET views = page_views.views + 1`,
      [day, path, bot],
    )
    if (!bot) {
      if (salt.day !== day) salt = { day, value: randomBytes(16).toString('hex') }
      const hash = createHash('sha256').update(`${salt.value}|${ip}|${userAgent}`).digest('hex')
      await pool.query('INSERT INTO daily_visitors (day, visitor_hash) VALUES ($1, $2) ON CONFLICT DO NOTHING', [day, hash])
    }
    res.status(204).end()
  })

  return router
}

export function statsRoutes(pool: Pool, cloudflare: Cloudflare): Router {
  const router = Router()

  router.get('/stats', async (_req, res) => {
    const recent = "day > (now() AT TIME ZONE 'UTC')::date - 30"
    const [daily, bots, projects, pages, external] = await Promise.all([
      pool.query(
        `SELECT d::date::text AS date,
                (SELECT count(*)::int FROM daily_visitors v WHERE v.day = d::date) AS visitors,
                (SELECT coalesce(sum(views), 0)::int FROM page_views p WHERE p.day = d::date AND bot = '') AS views,
                (SELECT coalesce(sum(views), 0)::int FROM page_views p WHERE p.day = d::date AND bot <> '') AS "botViews"
         FROM generate_series((now() AT TIME ZONE 'UTC')::date - 29, (now() AT TIME ZONE 'UTC')::date, interval '1 day') d ORDER BY d`,
      ),
      pool.query(`SELECT bot AS name, sum(views)::int AS views FROM page_views WHERE bot <> '' AND ${recent} GROUP BY bot ORDER BY views DESC`),
      pool.query(
        `SELECT p.title AS name, sum(v.views)::int AS views FROM page_views v
         JOIN projects p ON v.path = '/projects/' || p.slug OR starts_with(v.path, '/projects/' || p.slug || '/')
         WHERE v.bot = '' AND ${recent} GROUP BY p.id ORDER BY views DESC LIMIT 10`,
      ),
      pool.query(`SELECT path AS name, sum(views)::int AS views FROM page_views WHERE bot = '' AND ${recent} GROUP BY path ORDER BY views DESC LIMIT 10`),
      cloudflare
        ? cloudflare.daily().then(
            (days) => ({ status: 'ok', days }),
            (error: Error) => ({ status: 'error', message: error.message }),
          )
        : { status: 'not-configured' },
    ])
    res.json({ daily: daily.rows, bots: bots.rows, projects: projects.rows, pages: pages.rows, cloudflare: external })
  })

  return router
}
