import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { after, before, test } from 'node:test'
import ts from 'typescript'
import { article, credentials, project, startApp, type TestApp } from './harness.ts'

const attacks = [
  "' OR '1'='1",
  "' OR 1=1 --",
  "'; DROP TABLE projects CASCADE; --",
  "'; DELETE FROM subscribers; --",
  "' UNION SELECT 1, username, password_hash FROM admin --",
  "'; SELECT pg_sleep(5); --",
  "' || (SELECT password_hash FROM admin) || '",
  '"; DROP TABLE articles; --',
  "\\'; TRUNCATE articles; --",
  '1 OR 1=1',
  '1; DROP TABLE images',
  '99999999999999',
  '-1',
  "live'/**/OR/**/'1'='1",
  'null\u0000byte',
]

let app: TestApp
let untouched: string

const snapshot = async () => {
  const tables = ['projects', 'journals', 'articles', 'subscribers', 'follows', 'admin']
  const rows = await Promise.all(tables.map((table) => app.pool.query(`SELECT * FROM ${table} ORDER BY 1`)))
  return JSON.stringify(rows.map((result) => result.rows))
}

before(async () => {
  app = await startApp({ loginAttempts: 1000 })
  const { body: owner } = await app.admin('POST', '/projects', project({ title: 'Live' }))
  await app.admin('POST', '/journals', { projectId: owner.id, title: 'Live', body: 'x', published: true })
  await app.admin('POST', '/articles', article({ title: 'Live' }))
  await app.admin('POST', '/articles', article({ title: 'Hidden draft', published: false }))
  await app.pool.query("INSERT INTO subscribers (email, unsubscribe_token) VALUES ('reader@example.com', 'real-token')")
  untouched = await snapshot()
})
after(() => app.stop())

async function attempt(method: string, path: string, body?: unknown) {
  const started = performance.now()
  const response = await app.anonymous(method, path, body)
  assert.ok(performance.now() - started < 4000, `${path} was slowed down, so injected SQL may have run`)
  assert.notEqual(response.status, 500, `${method} ${path} ${JSON.stringify(body)}`)
  assert.doesNotMatch(JSON.stringify(response.body), /Hidden draft|password_hash|reader@example/, path)
  return response
}

test('SQL in a web address finds nothing and changes nothing', async () => {
  for (const attack of attacks) {
    const value = encodeURIComponent(attack)
    for (const path of [`/projects/${value}`, `/projects/live/journals/${value}`, `/projects/${value}/journals/live`, `/articles/${value}`, `/images/${value}`]) {
      const { status } = await attempt('GET', `/api${path}`)
      assert.ok(status === 400 || status === 404, `${path} returned ${status}`)
    }
  }
  assert.equal(await snapshot(), untouched)
})

test('SQL in a search or filter never reveals drafts or changes data', async () => {
  for (const attack of attacks) {
    for (const list of ['projects', 'journals', 'articles']) {
      for (const name of ['q', 'search', 'title', 'sort', 'order', 'limit', 'offset']) {
        await attempt('GET', `/api/${list}?${name}=${encodeURIComponent(attack)}`)
      }
    }
  }
  assert.equal(await snapshot(), untouched)
})

test('SQL cannot sign anyone in', async () => {
  const guesses = attacks.flatMap((attack) => [
    { username: attack, password: attack },
    { username: credentials.username, password: attack },
  ])
  while (guesses.length > 0) {
    const results = await Promise.all(guesses.splice(0, 4).map((guess) => attempt('POST', '/api/admin/login', guess)))
    assert.ok(results.every((result) => result.status === 401))
  }
  const forged = await fetch(`${app.base}/api/admin/me`, { headers: { cookie: "session=' OR '1'='1" } })
  assert.equal(forged.status, 401)
})

test('SQL in email forms and links is harmless', async () => {
  for (const attack of attacks) {
    assert.equal((await attempt('POST', '/api/subscribers', { email: attack })).status, 400)
    await attempt('POST', '/api/subscribers', { email: 'someone@example.com', name: attack })
    await attempt('POST', '/api/subscribers/confirm', { token: attack })
    await attempt('POST', '/api/unsubscribe', { token: attack })
    await attempt('GET', `/api/preferences?token=${encodeURIComponent(attack)}`)
    await attempt('PUT', '/api/preferences', { token: attack, articles: true, projectIds: [] })
    await attempt('POST', `/api/unsubscribe?token=${encodeURIComponent(attack)}`)
    await attempt('POST', '/internal/views', { path: `/${attack}`, userAgent: attack, ip: attack })
  }
  assert.equal(await snapshot(), untouched)
})

test('SQL typed into the admin editor is saved as plain text', async () => {
  for (const [index, attack] of attacks.filter((attack) => !attack.includes('\u0000')).entries()) {
    const { body: created } = await app.admin('POST', '/articles', article({ title: attack, slug: `attack-${index}`, description: attack, body: attack }))
    const { body: saved } = await app.admin('GET', `/articles/${created.id}`)
    assert.deepEqual([saved.title, saved.description, saved.body], [attack, attack, attack])
    assert.equal((await app.admin('DELETE', `/articles/${created.id}`)).status, 204)
    for (const type of ['projects', 'journals', 'articles', 'images', 'subscribers']) {
      const { status } = await app.admin('DELETE', `/${type}/${encodeURIComponent(attack)}`)
      assert.ok(status === 400 || status === 404, `deleting ${type} ${attack} returned ${status}`)
    }
  }
  assert.equal(await snapshot(), untouched)
})

test('database queries only ever interpolate names fixed in the code', () => {
  const fixedInCode = new Set([
    'table', 'column', 'selectList(resource)', "names.join(', ')", 'placeholders', 'assignments',
    'projectSelect', 'projectOrder', 'journalSummary', 'articleSummary', "visible('j')", "visible('a')", 'recent', 'type', 'usedByPublishedPosting',
  ])
  const preparedElsewhere = new Set(['query', 'post.recipients', "await readFile(new URL(file, migrationsDir), 'utf8')"])
  const problems: string[] = []

  for (const file of readdirSync('src')) {
    const source = ts.createSourceFile(file, readFileSync(`src/${file}`, 'utf8'), ts.ScriptTarget.Latest, true)
    const visit = (node: ts.Node): void => {
      const isQuery = ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'query'
      const sql = isQuery ? node.arguments[0] : undefined
      if (sql && ts.isTemplateExpression(sql)) {
        for (const span of sql.templateSpans) {
          const text = span.expression.getText()
          if (!fixedInCode.has(text)) problems.push(`${file}: \${${text}}`)
        }
      } else if (sql && !ts.isStringLiteralLike(sql) && !preparedElsewhere.has(sql.getText())) {
        problems.push(`${file}: ${sql.getText()}`)
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
  }
  assert.deepEqual(problems, [], 'Pass values as $1, $2 parameters instead of building them into the SQL text.')
})
