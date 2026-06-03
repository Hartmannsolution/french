import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { User } from '../models/user.model.js'
import { HttpError } from '../utils/http-error.js'

function normalizeUsername(value) {
  return String(value || '').trim().toLowerCase()
}

function normalizePassword(value) {
  return String(value || '').trim()
}

function hashPassword(password, saltHex) {
  const hash = scryptSync(password, Buffer.from(saltHex, 'hex'), 64)
  return hash.toString('hex')
}

function verifyPassword(password, saltHex, expectedHashHex) {
  const actualHash = Buffer.from(hashPassword(password, saltHex), 'hex')
  const expectedHash = Buffer.from(String(expectedHashHex || ''), 'hex')
  if (actualHash.length !== expectedHash.length) return false
  return timingSafeEqual(actualHash, expectedHash)
}

function signToken(username) {
  return jwt.sign(
    {
      username,
    },
    env.auth.jwtSecret,
    {
      subject: username,
      expiresIn: env.auth.jwtExpiresIn,
    },
  )
}

function toAuthResponse(username) {
  return {
    token: signToken(username),
    user: {
      username,
    },
    expiresIn: env.auth.jwtExpiresIn,
  }
}

export async function ensureLegacyAdminUser() {
  if (!env.auth.username || !env.auth.password) return

  const username = normalizeUsername(env.auth.username)
  const password = normalizePassword(env.auth.password)
  if (!username || !password) return

  const existing = await User.findOne({ username }).lean()
  if (existing) return

  const passwordSalt = randomBytes(16).toString('hex')
  const passwordHash = hashPassword(password, passwordSalt)

  try {
    await User.create({ username, passwordSalt, passwordHash })
  } catch (error) {
    if (error?.code !== 11000) throw error
  }
}

export async function registerUser(input) {
  if (!env.auth.allowRegistration) {
    throw new HttpError(403, 'AUTH_REGISTRATION_DISABLED', 'Registration is disabled on this server')
  }

  const username = normalizeUsername(input?.username)
  const password = normalizePassword(input?.password)

  if (!username || !password) {
    throw new HttpError(422, 'VALIDATION_ERROR', 'username and password are required')
  }
  if (username.length < 3) {
    throw new HttpError(422, 'VALIDATION_ERROR', 'username must be at least 3 characters')
  }
  if (password.length < 8) {
    throw new HttpError(422, 'VALIDATION_ERROR', 'password must be at least 8 characters')
  }

  const existing = await User.findOne({ username }).lean()
  if (existing) {
    throw new HttpError(409, 'AUTH_USERNAME_TAKEN', 'Username is already taken')
  }

  const passwordSalt = randomBytes(16).toString('hex')
  const passwordHash = hashPassword(password, passwordSalt)

  await User.create({ username, passwordSalt, passwordHash })

  return toAuthResponse(username)
}

export async function loginUser(input) {
  await ensureLegacyAdminUser()

  const username = normalizeUsername(input?.username)
  const password = normalizePassword(input?.password)

  if (!username || !password) {
    throw new HttpError(422, 'VALIDATION_ERROR', 'username and password are required')
  }

  const user = await User.findOne({ username }).lean()
  if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
    throw new HttpError(401, 'AUTH_INVALID_CREDENTIALS', 'Invalid username or password')
  }

  return toAuthResponse(username)
}

export async function getUserByUsername(usernameInput) {
  const username = normalizeUsername(usernameInput)
  if (!username) return null
  return User.findOne({ username }).lean()
}
