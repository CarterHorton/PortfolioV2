import { readFile } from 'node:fs/promises'
import { journalInput, projectInput } from './content.ts'
import type { Queryable } from './db.ts'

type OldProject = { title: string; description: string; startedAt: string; endedAt: string | null; journals: { title: string; body: string; publishedAt: string }[] }

const file = new URL('../seed/old-site.json', import.meta.url)

export async function seedOldSite(db: Queryable): Promise<void> {
  const projects: OldProject[] = JSON.parse(await readFile(file, 'utf8'))
  for (const { journals, ...old } of projects) {
    const project = projectInput.parse({ ...old, published: true })
    const { rows } = await db.query(
      'INSERT INTO projects (slug, title, description, published, started_at, ended_at) VALUES ($1, $2, $3, true, $4, $5) RETURNING id',
      [project.slug, project.title, project.description, project.startedAt, project.endedAt],
    )
    for (const entry of journals) {
      const journal = journalInput.parse({ ...entry, projectId: rows[0].id, published: true })
      await db.query('INSERT INTO journals (project_id, slug, title, body, published, published_at) VALUES ($1, $2, $3, $4, true, $5)', [
        journal.projectId,
        journal.slug,
        journal.title,
        journal.body,
        journal.publishedAt,
      ])
    }
  }
}
