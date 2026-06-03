import { env } from '../config/env.js'
import { loginUser, registerUser } from '../services/auth.service.js'
import { HttpError } from '../utils/http-error.js'

export function getAuthStatusController(req, res) {
  res.json({
    enabled: env.auth.enabled,
    allowRegistration: env.auth.allowRegistration,
  })
}

export async function loginController(req, res) {
  if (!env.auth.enabled) {
    throw new HttpError(400, 'AUTH_DISABLED', 'Authentication is disabled on this server')
  }
  const result = await loginUser(req.body)
  res.json(result)
}

export async function registerController(req, res) {
  if (!env.auth.enabled) {
    throw new HttpError(400, 'AUTH_DISABLED', 'Authentication is disabled on this server')
  }

  const result = await registerUser(req.body)
  res.status(201).json(result)
}

export function getMeController(req, res) {
  if (!env.auth.enabled) {
    res.json({ authenticated: false, user: null })
    return
  }

  const username = req.auth?.username || null
  if (!username) {
    throw new HttpError(401, 'AUTH_REQUIRED', 'Authentication required')
  }

  res.json({
    authenticated: true,
    user: {
      username,
    },
  })
}
