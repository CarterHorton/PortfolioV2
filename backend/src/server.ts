import { createApp } from './app.ts'
import { loadConfig } from './config.ts'
import { createPool, migrate } from './db.ts'
import { createGitHub } from './github.ts'

const config = loadConfig()
const pool = createPool(config.databaseUrl)
await migrate(pool)

const app = createApp({
  pool,
  github: createGitHub(config.githubUsername, config.githubToken),
  uploadDir: config.uploadDir,
  cookieSecure: config.cookieSecure,
})

const server = app.listen(config.port, () => console.log(`API listening on ${config.port}`))

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => server.close(() => pool.end()))
}
