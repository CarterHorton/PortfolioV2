import { randomUUID } from 'node:crypto'
import { mkdir, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { type RequestHandler, Router } from 'express'
import multer from 'multer'
import sharp from 'sharp'
import { z } from 'zod'
import { visible } from './content.ts'
import type { Pool } from './db.ts'
import { HttpError } from './errors.ts'
import { rowId } from './ids.ts'

const ALLOWED = new Set(['jpeg', 'png', 'gif', 'webp'])
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1 } })

async function storeAsWebp(input: Buffer, uploadDir: string) {
  const options = { limitInputPixels: 60_000_000 }
  const format = await sharp(input, options).metadata().then(
    (metadata) => metadata.format,
    () => undefined,
  )
  if (!format || !ALLOWED.has(format)) throw new HttpError(415, 'Upload a JPEG, PNG, GIF or WebP image.')
  const filename = `${randomUUID()}.webp`
  await mkdir(uploadDir, { recursive: true })
  try {
    const { width, pageHeight, height } = await sharp(input, { ...options, animated: true, failOn: 'error' })
      .rotate()
      .resize({ width: 2000, withoutEnlargement: true })
      .webp({ quality: 84 })
      .toFile(join(uploadDir, filename))
    return { filename, width, height: pageHeight ?? height }
  } catch {
    await rm(join(uploadDir, filename), { force: true })
    throw new HttpError(415, 'That image is damaged or could not be read.')
  }
}

const usedByPublishedPosting = `
  EXISTS (SELECT 1 FROM projects p WHERE p.published AND p.image_id = images.id)
  OR EXISTS (
    SELECT 1 FROM articles a LEFT JOIN article_images link ON link.article_id = a.id
    WHERE ${visible('a')} AND images.id IN (a.image_id, link.image_id)
  )
  OR EXISTS (
    SELECT 1 FROM journals j JOIN projects p ON p.id = j.project_id LEFT JOIN journal_images link ON link.journal_id = j.id
    WHERE p.published AND ${visible('j')} AND images.id IN (j.image_id, link.image_id)
  )`

export function publicImageRoutes(pool: Pool, uploadDir: string, readSession: RequestHandler[]): Router {
  const router = Router()
  /** Pictures from drafts are only shown to the admin, because image numbers are easy to guess. */
  router.get('/:id', ...readSession, async (req, res) => {
    const { rows } = await pool.query(`SELECT filename, (${usedByPublishedPosting}) AS published FROM images WHERE id = $1`, [
      rowId.parse(req.params.id),
    ])
    const image = rows[0]
    if (!image || !(image.published || req.isAuthenticated())) throw new HttpError(404, 'Image not found.')
    res.set('X-Content-Type-Options', 'nosniff')
    res.set('Cache-Control', image.published ? 'public, max-age=86400' : 'private, no-store')
    res.sendFile(image.filename, { root: resolve(uploadDir), cacheControl: false })
  })
  return router
}

export function adminImageRoutes(pool: Pool, uploadDir: string): Router {
  const router = Router()

  router.get('/', async (_req, res) => {
    const { rows } = await pool.query('SELECT id, alt, width, height FROM images ORDER BY id DESC')
    res.json(rows)
  })

  router.post('/', upload.single('image'), async (req, res) => {
    if (!req.file) throw new HttpError(400, 'Choose an image to upload.')
    const alt = z.string().trim().max(300).default('').parse(req.body.alt)
    const stored = await storeAsWebp(req.file.buffer, uploadDir)
    const { rows } = await pool.query(
      'INSERT INTO images (filename, alt, width, height) VALUES ($1, $2, $3, $4) RETURNING id, alt, width, height',
      [stored.filename, alt, stored.width, stored.height],
    )
    res.status(201).json(rows[0])
  })

  router.delete('/:id', async (req, res) => {
    const { rows } = await pool.query('DELETE FROM images WHERE id = $1 RETURNING filename', [rowId.parse(req.params.id)])
    if (!rows[0]) throw new HttpError(404, 'Image not found.')
    await rm(join(uploadDir, rows[0].filename), { force: true })
    res.status(204).end()
  })

  return router
}
