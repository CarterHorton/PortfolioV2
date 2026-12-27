import { Router } from 'express'
import { z } from 'zod'
import { type Pool, type Queryable, transaction } from './db.ts'
import { HttpError } from './errors.ts'
import type { GitHub } from './github.ts'
import { rowId } from './ids.ts'

export const JOURNAL_LIMIT = 2000

export function slugify(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f'‘’]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/, '')
}

const title = z.string().trim().min(1, 'Add a title.').max(200)
const slug = z
  .string()
  .trim()
  .regex(/^([a-z0-9]+(-[a-z0-9]+)*)?$/, 'Use lowercase letters, numbers and single dashes.')
  .max(80)
  .default('')
const description = z.string().trim().min(1, 'Add a description.').max(1000)
const imageId = rowId.nullable().default(null)
const published = z.boolean().default(false)
const date = z.string().min(1, 'Choose a date.').pipe(z.coerce.date('Use a real date.'))
const webUrl = z.url({ protocol: /^https?$/, message: 'Use a full http or https link.' })

function withSlug<T extends { title: string; slug: string }>(value: T, context: z.RefinementCtx): T {
  const resolved = value.slug || slugify(value.title)
  if (!resolved) context.addIssue({ code: 'custom', path: ['slug'], message: 'Add a slug.' })
  return { ...value, slug: resolved }
}

export const projectInput = z
  .object({
    title,
    slug,
    description,
    tech: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
    repo: z
      .string()
      .regex(/^[\w.-]+\/[\w.-]+$/, 'Use the owner/name form.')
      .nullable()
      .default(null),
    demoUrl: webUrl.nullable().default(null),
    imageId,
    published,
    startedAt: date.default(() => new Date()),
    endedAt: date.nullable().default(null),
  })
  .refine((project) => !project.endedAt || project.endedAt >= project.startedAt, {
    path: ['endedAt'],
    message: 'A project cannot finish before it started.',
  })
  .transform(withSlug)

export const journalInput = z
  .object({
    projectId: rowId,
    title,
    slug,
    description: z.string().trim().max(500).default(''),
    body: z.string().trim().min(1, 'Write something first.').max(JOURNAL_LIMIT, `Journals are limited to ${JOURNAL_LIMIT} characters.`),
    imageId,
    published,
    publishedAt: date.default(() => new Date()),
  })
  .transform(withSlug)

const articleInput = z
  .object({
    title,
    slug,
    description,
    body: z.string().trim().min(1, 'Write something first.').max(200_000),
    imageId,
    published,
    publishedAt: date.default(() => new Date()),
  })
  .transform(withSlug)

type Resource = {
  table: 'projects' | 'journals' | 'articles'
  input: z.ZodType<Record<string, unknown>>
  columns: Record<string, string>
  imageLinks?: { table: 'article_images' | 'journal_images'; column: 'article_id' | 'journal_id' }
}

const resources: Record<string, Resource> = {
  projects: {
    table: 'projects',
    input: projectInput,
    columns: {
      title: 'title',
      slug: 'slug',
      description: 'description',
      tech: 'tech',
      repo: 'repo',
      demoUrl: 'demo_url',
      imageId: 'image_id',
      published: 'published',
      startedAt: 'started_at',
      endedAt: 'ended_at',
    },
  },
  journals: {
    table: 'journals',
    input: journalInput,
    columns: {
      projectId: 'project_id',
      title: 'title',
      slug: 'slug',
      description: 'description',
      body: 'body',
      imageId: 'image_id',
      published: 'published',
      publishedAt: 'published_at',
    },
    imageLinks: { table: 'journal_images', column: 'journal_id' },
  },
  articles: {
    table: 'articles',
    input: articleInput,
    columns: {
      title: 'title',
      slug: 'slug',
      description: 'description',
      body: 'body',
      imageId: 'image_id',
      published: 'published',
      publishedAt: 'published_at',
    },
    imageLinks: { table: 'article_images', column: 'article_id' },
  },
}

async function linkImages(db: Queryable, resource: Resource, postingId: number, body: string): Promise<void> {
  if (!resource.imageLinks) return
  const { table, column } = resource.imageLinks
  const ids = [...body.matchAll(/\/api\/images\/(\d{1,9})\b/g)].map((match) => Number(match[1]))
  await db.query(`DELETE FROM ${table} WHERE ${column} = $1`, [postingId])
  await db.query(`INSERT INTO ${table} (${column}, image_id) SELECT $1, id FROM images WHERE id = ANY($2)`, [postingId, ids])
}

function selectList(resource: Resource): string {
  const columns = Object.entries(resource.columns).map(([key, column]) => `${column} AS "${key}"`)
  const extra = resource.table === 'projects' ? [] : ['notified_at AS "notifiedAt"']
  return ['id', ...columns, ...extra].join(', ')
}

export function adminContentRoutes(pool: Pool): Router {
  const router = Router()

  for (const [path, resource] of Object.entries(resources)) {
    const { table, input, columns } = resource
    const names = Object.values(columns)
    const valuesOf = (data: Record<string, unknown>) => Object.keys(columns).map((key) => data[key])

    router.get(`/${path}`, async (_req, res) => {
      const { rows } = await pool.query(`SELECT ${selectList(resource)} FROM ${table} ORDER BY id DESC`)
      res.json(rows)
    })

    router.get(`/${path}/:id`, async (req, res) => {
      const { rows } = await pool.query(`SELECT ${selectList(resource)} FROM ${table} WHERE id = $1`, [rowId.parse(req.params.id)])
      if (!rows[0]) throw new HttpError(404, 'Not found.')
      res.json(rows[0])
    })

    router.post(`/${path}`, async (req, res) => {
      const data = input.parse(req.body)
      const created = await transaction(pool, async (client) => {
        const placeholders = names.map((_, index) => `$${index + 1}`).join(', ')
        const { rows } = await client.query(
          `INSERT INTO ${table} (${names.join(', ')}) VALUES (${placeholders}) RETURNING id, slug`,
          valuesOf(data),
        )
        await linkImages(client, resource, rows[0].id, String(data.body ?? ''))
        return rows[0]
      })
      res.status(201).json(created)
    })

    router.put(`/${path}/:id`, async (req, res) => {
      const postingId = rowId.parse(req.params.id)
      const data = input.parse(req.body)
      const updated = await transaction(pool, async (client) => {
        const assignments = names.map((name, index) => `${name} = $${index + 2}`).join(', ')
        const { rows } = await client.query(
          `UPDATE ${table} SET ${assignments}, updated_at = now() WHERE id = $1 RETURNING id, slug`,
          [postingId, ...valuesOf(data)],
        )
        if (!rows[0]) throw new HttpError(404, 'Not found.')
        await linkImages(client, resource, postingId, String(data.body ?? ''))
        return rows[0]
      })
      res.json(updated)
    })

    router.delete(`/${path}/:id`, async (req, res) => {
      const { rowCount } = await pool.query(`DELETE FROM ${table} WHERE id = $1`, [rowId.parse(req.params.id)])
      if (!rowCount) throw new HttpError(404, 'Not found.')
      res.status(204).end()
    })
  }

  return router
}

const imageJson = (alias: string) =>
  `(SELECT json_build_object('id', i.id, 'alt', i.alt, 'width', i.width, 'height', i.height)
    FROM images i WHERE i.id = ${alias}.image_id) AS image`

export const visible = (alias: string) => `${alias}.published AND ${alias}.published_at <= now()`

const projectSelect = `
  SELECT p.id, p.slug, p.title, p.description, p.tech, p.repo, p.demo_url AS "demoUrl",
         p.started_at AS "startedAt", p.ended_at AS "endedAt", ${imageJson('p')},
         stats.count AS "journalCount", stats.latest AS "latestJournalAt"
  FROM projects p
  CROSS JOIN LATERAL (
    SELECT count(*)::int AS count, max(j.published_at) AS latest
    FROM journals j WHERE j.project_id = p.id AND ${visible('j')}
  ) stats
  WHERE p.published`

const projectOrder = 'ORDER BY (p.ended_at IS NULL) DESC, coalesce(stats.latest, p.started_at) DESC, p.id DESC'

const journalSummary = `j.id, j.slug, j.title, j.description, j.published_at AS "publishedAt", ${imageJson('j')}`
const articleSummary = `a.id, a.slug, a.title, a.description, a.published_at AS "publishedAt", ${imageJson('a')}`

export function publicContentRoutes(pool: Pool, github: GitHub): Router {
  const router = Router()

  async function findProject(projectSlug: string) {
    const { rows } = await pool.query(`${projectSelect} AND p.slug = $1`, [projectSlug])
    if (!rows[0]) throw new HttpError(404, 'Project not found.')
    return rows[0]
  }

  router.get('/projects', async (_req, res) => {
    const [{ rows }, repos] = await Promise.all([pool.query(`${projectSelect} ${projectOrder}`), github.repos()])
    res.json(rows.map((row) => ({ ...row, github: repos.get(row.repo?.toLowerCase()) ?? null })))
  })

  router.get('/projects/:slug', async (req, res) => {
    const [project, repos] = await Promise.all([findProject(req.params.slug), github.repos()])
    const { rows: journals } = await pool.query(
      `SELECT ${journalSummary} FROM journals j WHERE j.project_id = $1 AND ${visible('j')} ORDER BY j.published_at DESC, j.id DESC`,
      [project.id],
    )
    res.json({ ...project, github: repos.get(project.repo?.toLowerCase()) ?? null, journals })
  })

  router.get('/projects/:slug/journals/:journal', async (req, res) => {
    const { rows } = await pool.query(
      `SELECT ${journalSummary}, j.body, p.slug AS "projectSlug", p.title AS "projectTitle"
       FROM journals j JOIN projects p ON p.id = j.project_id
       WHERE p.published AND p.slug = $1 AND j.slug = $2 AND ${visible('j')}`,
      [req.params.slug, req.params.journal],
    )
    if (!rows[0]) throw new HttpError(404, 'Journal not found.')
    res.json(rows[0])
  })

  router.get('/journals', async (_req, res) => {
    const { rows } = await pool.query(
      `SELECT ${journalSummary}, p.slug AS "projectSlug", p.title AS "projectTitle"
       FROM journals j JOIN projects p ON p.id = j.project_id
       WHERE p.published AND ${visible('j')} ORDER BY j.published_at DESC, j.id DESC`,
    )
    res.json(rows)
  })

  router.get('/articles', async (_req, res) => {
    const { rows } = await pool.query(
      `SELECT ${articleSummary} FROM articles a WHERE ${visible('a')} ORDER BY a.published_at DESC, a.id DESC`,
    )
    res.json(rows)
  })

  router.get('/articles/:slug', async (req, res) => {
    const { rows } = await pool.query(
      `SELECT ${articleSummary}, a.body, a.updated_at AS "updatedAt" FROM articles a WHERE a.slug = $1 AND ${visible('a')}`,
      [req.params.slug],
    )
    if (!rows[0]) throw new HttpError(404, 'Article not found.')
    res.json(rows[0])
  })

  router.get('/github', async (_req, res) => {
    res.json(await github.summary())
  })

  return router
}
