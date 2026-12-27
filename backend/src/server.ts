import { createApp } from './app.ts'
import { loadConfig } from './config.ts'
import { createPool, migrate } from './db.ts'
import { createGitHub } from './github.ts'
import { createMailer } from './mailer.ts'
import { seedOldSite } from './seed.ts'
import { createCloudflare } from './stats.ts'

const config = loadConfig()
const pool = createPool(config.databaseUrl)
await migrate(pool, config.seedContent ? seedOldSite : undefined)

const app = createApp({
  pool,
  mailer: createMailer(config.emailFrom, config.resendApiKey),
  github: createGitHub(config.githubUsername, config.githubToken),
  cloudflare: createCloudflare(config.cloudflareToken, config.cloudflareZoneId),
  siteUrl: config.siteUrl,
  uploadDir: config.uploadDir,
  cookieSecure: config.cookieSecure,
  sessionSecret: config.sessionSecret(),
})

const server = app.listen(config.port, () => console.log(`API listening on ${config.port}`))

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => server.close(() => pool.end()))
}
