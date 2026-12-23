import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import sharp from 'sharp'
import { article, startApp, type TestApp } from './harness.ts'

let app: TestApp
before(async () => { app = await startApp() })
after(() => app.stop())

function upload(contents: Buffer | string, name = 'photo.png', type = 'image/png') {
  const form = new FormData()
  form.append('image', new Blob([new Uint8Array(Buffer.from(contents))], { type }), name)
  form.append('alt', 'A photo')
  return app.admin('POST', '/images', form)
}

const png = (width = 40, height = 20) =>
  sharp({ create: { width, height, channels: 3, background: '#33ca7f' } }).png().toBuffer()

test('an uploaded image is re-encoded, dropping anything appended to it', async () => {
  const response = await upload(Buffer.concat([await png(), Buffer.from('<?php system($_GET[0]); ?>')]))
  assert.equal(response.status, 201)
  assert.deepEqual([response.body.width, response.body.height], [40, 20])
  await app.admin('POST', '/articles', article({ title: 'Photo', body: `![x](/api/images/${response.body.id})` }))
  const served = await fetch(`${app.base}/api/images/${response.body.id}`)
  const bytes = Buffer.from(await served.arrayBuffer())
  assert.equal(served.headers.get('content-type'), 'image/webp')
  assert.ok(!bytes.includes('php'))
})

test('files that only claim to be images are refused', async () => {
  assert.equal((await upload('#!/bin/sh\necho hi')).status, 415)
  assert.equal((await upload('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', 'x.svg', 'image/svg+xml')).status, 415)
  assert.equal((await upload((await png(400, 400)).subarray(0, 100))).status, 415)
})

test('files over 10 MB are refused', async () => {
  assert.equal((await upload(Buffer.alloc(10 * 1024 * 1024 + 1))).status, 413)
})

test('an image used inside an article cannot be deleted until the article stops using it', async () => {
  const { body: image } = await upload(await png())
  const { body: post } = await app.admin('POST', '/articles', article({ body: `![x](/api/images/${image.id})` }))
  assert.equal((await app.admin('DELETE', `/images/${image.id}`)).status, 409)
  await app.admin('PUT', `/articles/${post.id}`, article({ body: 'no image' }))
  assert.equal((await app.admin('DELETE', `/images/${image.id}`)).status, 204)
  assert.equal((await app.asAdmin('GET', `/api/images/${image.id}`)).status, 404)
})
