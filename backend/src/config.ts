function required(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set`)
  return value
}

export function loadConfig() {
  return {
    port: Number(process.env.PORT ?? 3000),
    databaseUrl: required('DATABASE_URL'),
    uploadDir: process.env.UPLOAD_DIR ?? 'uploads',
    cookieSecure: process.env.COOKIE_SECURE === 'true',
    githubUsername: process.env.GITHUB_USERNAME || 'CarterHorton',
    githubToken: process.env.GITHUB_TOKEN || undefined,
  }
}
