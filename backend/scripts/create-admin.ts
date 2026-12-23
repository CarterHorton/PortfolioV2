import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { setAdmin } from '../src/auth.ts'
import { loadConfig } from '../src/config.ts'
import { createPool, migrate } from '../src/db.ts'

let hidden = false
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!hidden) process.stdout.write(chunk)
    done()
  },
})
const prompt = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY })
const lines = prompt[Symbol.asyncIterator]()

async function ask(question: string, secret = false): Promise<string> {
  process.stdout.write(question)
  hidden = secret
  const { value = '' } = await lines.next()
  hidden = false
  if (secret) process.stdout.write('\n')
  return value
}

const username = (await ask('Username: ')).trim()
const password = await ask('Password (12 characters or more): ', true)
const repeated = await ask('Repeat password: ', true)
prompt.close()

if (!username || password.length < 12 || password !== repeated) {
  console.error('Nothing changed. The username is required, and the passwords must match and be at least 12 characters.')
  process.exit(1)
}

const pool = createPool(loadConfig().databaseUrl)
await migrate(pool)
await setAdmin(pool, username, password)
await pool.end()
console.log('Admin saved. Any earlier admin and all sessions were replaced.')
