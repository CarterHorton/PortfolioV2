function required(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set`)
  return value
}

export function loadConfig() {
  return {
    port: Number(process.env.PORT ?? 3000),
    databaseUrl: required('DATABASE_URL'),
    siteUrl: (process.env.SITE_URL ?? 'http://localhost:5173').replace(/\/$/, ''),
    seedContent: process.env.SEED_CONTENT !== 'false',
    uploadDir: process.env.UPLOAD_DIR ?? 'uploads',
    sessionSecret: () => required('SESSION_SECRET'),
    cookieSecure: process.env.COOKIE_SECURE === 'true',
    resendApiKey: process.env.RESEND_API_KEY || undefined,
    emailFrom: process.env.EMAIL_FROM || 'Carter Horton <updates@carterbhorton.com>',
    githubUsername: process.env.GITHUB_USERNAME || 'CarterHorton',
    githubToken: process.env.GITHUB_TOKEN || undefined,
    cloudflareToken: process.env.CLOUDFLARE_API_TOKEN || undefined,
    cloudflareZoneId: process.env.CLOUDFLARE_ZONE_ID || undefined,
  }
}
