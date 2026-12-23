import { Router } from 'express'
import { z } from 'zod'
import type { Pool } from './db.ts'
import { HttpError } from './errors.ts'

export function slugify(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/, '')
}

const id = z.coerce.number().int().positive()
const title = z.string().trim().min(1, 'Add a title.').max(200)
const slug = z
  .string()
  .trim()
  .regex(/^([a-z0-9]+(-[a-z0-9]+)*)?$/, 'Use lowercase letters, numbers and single dashes.')
  .max(80)
  .default('')
const description = z.string().trim().min(1, 'Add a description.').max(1000)
const imageId = id.nullable().default(null)
const published = z.boolean().default(false)
const date = z.coerce.date()
const webUrl = z.url({ protocol: /^https?$/, message: 'Use a full http or https link.' })

function withSlug<T extends { title: string; slug: string }>(value: T, context: z.RefinementCtx): T {
  const resolved = value.slug || slugify(value.title)
  if (!resolved) context.addIssue({ code: 'custom', path: ['slug'], message: 'Add a slug.' })
  return { ...value, slug: resolved }
}

const projectInput = z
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
  .transform(withSlug)

type Resource = {
  table: 'projects'
  input: z.ZodType<Record<string, unknown>>
  columns: Record<string, string>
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
}

function selectList(resource: Resource): string {
  const columns = Object.entries(resource.columns).map(([key, column]) => `${column} AS "${key}"`)
  return ['id', ...columns].join(', ')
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
      const { rows } = await pool.query(`SELECT ${selectList(resource)} FROM ${table} WHERE id = $1`, [id.parse(req.params.id)])
      if (!rows[0]) throw new HttpError(404, 'Not found.')
      res.json(rows[0])
    })

    router.post(`/${path}`, async (req, res) => {
      const data = input.parse(req.body)
      const placeholders = names.map((_, index) => `$${index + 1}`).join(', ')
      const { rows } = await pool.query(
        `INSERT INTO ${table} (${names.join(', ')}) VALUES (${placeholders}) RETURNING id, slug`,
        valuesOf(data),
      )
      res.status(201).json(rows[0])
    })

    router.put(`/${path}/:id`, async (req, res) => {
      const rowId = id.parse(req.params.id)
      const data = input.parse(req.body)
      const assignments = names.map((name, index) => `${name} = $${index + 2}`).join(', ')
      const { rows } = await pool.query(
        `UPDATE ${table} SET ${assignments}, updated_at = now() WHERE id = $1 RETURNING id, slug`,
        [rowId, ...valuesOf(data)],
      )
      if (!rows[0]) throw new HttpError(404, 'Not found.')
      res.json(rows[0])
    })

    router.delete(`/${path}/:id`, async (req, res) => {
      const { rowCount } = await pool.query(`DELETE FROM ${table} WHERE id = $1`, [id.parse(req.params.id)])
      if (!rowCount) throw new HttpError(404, 'Not found.')
      res.status(204).end()
    })
  }

  return router
}

const imageJson = (alias: string) =>
  `(SELECT json_build_object('id', i.id, 'alt', i.alt, 'width', i.width, 'height', i.height)
    FROM images i WHERE i.id = ${alias}.image_id) AS image`

const projectSelect = `
  SELECT p.id, p.slug, p.title, p.description, p.tech, p.repo, p.demo_url AS "demoUrl",
         p.started_at AS "startedAt", p.ended_at AS "endedAt", ${imageJson('p')}
  FROM projects p
  WHERE p.published`

const projectOrder = 'ORDER BY (p.ended_at IS NULL) DESC, p.started_at DESC, p.id DESC'

export function publicContentRoutes(pool: Pool): Router {
  const router = Router()

  async function findProject(projectSlug: string) {
    const { rows } = await pool.query(`${projectSelect} AND p.slug = $1`, [projectSlug])
    if (!rows[0]) throw new HttpError(404, 'Project not found.')
    return rows[0]
  }

  router.get('/projects', async (_req, res) => {
    const { rows } = await pool.query(`${projectSelect} ${projectOrder}`)
    res.json(rows)
  })

  router.get('/projects/:slug', async (req, res) => {
    res.json(await findProject(req.params.slug))
  })

  return router
}
