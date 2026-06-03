import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { getUserByUsername } from '../services/auth.service.js'
import { HttpError } from '../utils/http-error.js'

export async function requireAuth(req, res, next) {
  if (!env.auth.enabled) {
    next()
    return
  }

  const header = String(req.headers.authorization || '')
  if (!header.startsWith('Bearer ')) {
    next(new HttpError(401, 'AUTH_REQUIRED', 'Authentication required'))
    return
  }

  const token = header.slice('Bearer '.length).trim()
  if (!token) {
    next(new HttpError(401, 'AUTH_REQUIRED', 'Authentication required'))
    return
  }

  try {
    const payload = jwt.verify(token, env.auth.jwtSecret)
    const username = String(payload?.sub || payload?.username || '').trim().toLowerCase()
    const user = await getUserByUsername(username)
    if (!user) {
      next(new HttpError(401, 'AUTH_INVALID_TOKEN', 'Invalid or expired authentication token'))
      return
    }
    req.auth = {
      username,
    }
    next()
  } catch {
    next(new HttpError(401, 'AUTH_INVALID_TOKEN', 'Invalid or expired authentication token'))
  }
}
