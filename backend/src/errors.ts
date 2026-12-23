import type { ErrorRequestHandler } from 'express'
import multer from 'multer'
import { ZodError } from 'zod'

export class HttpError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const databaseErrors: Record<string, [number, string]> = {
  '22021': [400, 'That contains characters that cannot be stored.'],
  '23505': [409, 'That slug is already in use.'],
  '23001': [409, 'This is still in use elsewhere.'],
  '23503': [409, 'Something this refers to is missing, or is still in use elsewhere.'],
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof ZodError) {
    const fields = Object.fromEntries(error.issues.map((issue) => [issue.path.join('.'), issue.message]))
    res.status(400).json({ error: 'Some fields need attention.', fields })
    return
  }
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message })
    return
  }
  if (error instanceof multer.MulterError) {
    const tooLarge = error.code === 'LIMIT_FILE_SIZE'
    res.status(tooLarge ? 413 : 400).json({ error: tooLarge ? 'Images must be under 10 MB.' : error.message })
    return
  }
  const known = databaseErrors[error?.code]
  if (known) {
    res.status(known[0]).json({ error: known[1] })
    return
  }
  if (error?.expose && error.status) {
    res.status(error.status).json({ error: error.message })
    return
  }
  console.error(error)
  res.status(500).json({ error: 'Something went wrong.' })
}
