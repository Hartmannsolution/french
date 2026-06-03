import test from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { createApp } from './app.js'
import { env } from './config/env.js'

test('GET /api/health returns service health', async () => {
  const app = createApp({ clientOrigin: '*' })
  const res = await request(app).get('/api/health')

  assert.equal(res.status, 200)
  assert.equal(res.body.ok, true)
  assert.equal(res.body.service, 'french-srs-api')
})

test('POST /api/reviews validates required fields', async () => {
  const app = createApp({ clientOrigin: '*' })
  const res = await request(app).post('/api/reviews').send({})

  if (env.auth.enabled) {
    assert.equal(res.status, 401)
    assert.equal(res.body.error.code, 'AUTH_REQUIRED')
    return
  }

  assert.equal(res.status, 422)
  assert.equal(res.body.error.code, 'VALIDATION_ERROR')
})

test('GET /api/auth/status reports whether auth is enabled', async () => {
  const app = createApp({ clientOrigin: '*' })
  const res = await request(app).get('/api/auth/status')

  assert.equal(res.status, 200)
  assert.equal(typeof res.body.enabled, 'boolean')
})
