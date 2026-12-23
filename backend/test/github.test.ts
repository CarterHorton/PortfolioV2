import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cached, countByDay } from '../src/github.ts'

test('events are bucketed by day with gaps filled', () => {
  const days = countByDay(['2026-01-03T05:00:00Z', '2026-01-03T06:00:00Z', '2025-12-01T00:00:00Z'], 3, new Date('2026-01-03T12:00:00Z'))
  assert.deepEqual(days, [{ date: '2026-01-01', count: 0 }, { date: '2026-01-02', count: 0 }, { date: '2026-01-03', count: 2 }])
})

test('external data is fetched once an hour and stale data outlives an outage', async (t) => {
  t.mock.method(console, 'error', () => {})
  let time = 0
  let calls = 0
  const load = cached(async () => { calls += 1; if (calls === 2) throw new Error('down'); return calls }, 0, () => time)
  assert.deepEqual(await Promise.all([load(), load()]), [1, 1])
  time = 61 * 60 * 1000
  assert.equal(await load(), 1)
  assert.equal(calls, 2)
  time += 6 * 60 * 1000
  assert.equal(await load(), 3)
})

test('a slow service holds a page up only briefly, then its answer is used', async () => {
  let answer = (_value: string) => {}
  const load = cached(() => new Promise<string>((resolve) => { answer = resolve }), 'nothing yet', Date.now, 50)
  const started = performance.now()
  assert.equal(await load(), 'nothing yet')
  assert.ok(performance.now() - started < 1000)
  answer('ready')
  assert.equal(await load(), 'ready')
})
