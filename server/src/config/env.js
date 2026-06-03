import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

function loadDotEnv() {
  const dir = dirname(fileURLToPath(import.meta.url))
  const envPath = resolve(dir, '../../.env')
  if (!existsSync(envPath)) return

  const contents = readFileSync(envPath, 'utf8')
  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const separatorIndex = line.indexOf('=')
    if (separatorIndex <= 0) continue

    const key = line.slice(0, separatorIndex).trim()
    let value = line.slice(separatorIndex + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    if (process.env[key] === undefined) {
      process.env[key] = value
    }
  }
}

loadDotEnv()

function required(name) {
  const value = process.env[name]
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`)
  }
  return value
}

function optional(name, fallback = '') {
  const value = process.env[name]
  if (value === undefined || value === null || String(value).trim() === '') {
    return fallback
  }
  return String(value).trim()
}

function parseBoolean(value, fallback = false) {
  if (value === undefined || value === null || String(value).trim() === '') return fallback
  const normalized = String(value).trim().toLowerCase()
  return normalized === '1' || normalized === 'true' || normalized === 'yes' || normalized === 'on'
}

const authEnabled = parseBoolean(process.env.AUTH_ENABLED, false)
const authUsername = optional('AUTH_USERNAME')
const authPassword = optional('AUTH_PASSWORD')
const jwtSecret = optional('JWT_SECRET')
const jwtExpiresIn = optional('JWT_EXPIRES_IN', '7d')
const authAllowRegistration = parseBoolean(process.env.AUTH_ALLOW_REGISTRATION, true)

if (authEnabled && !jwtSecret) {
  throw new Error('AUTH_ENABLED=true requires JWT_SECRET')
}

export const env = {
  port: Number(process.env.PORT || '3001'),
  mongodbUri: required('MONGODB_URI'),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  auth: {
    enabled: authEnabled,
    username: authUsername,
    password: authPassword,
    jwtSecret,
    jwtExpiresIn,
    allowRegistration: authAllowRegistration,
  },
}
