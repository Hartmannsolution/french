const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api'
const DEFAULT_SUBJECT = 'francais'
const JWT_TOKEN_KEY = 'french_srs_jwt_token'

function pathNeedsSubject(path) {
  const value = String(path || '')
  return !value.startsWith('/auth') && !value.startsWith('/health')
}

function getSubjectFromPathname() {
  if (typeof window === 'undefined') return DEFAULT_SUBJECT
  const segment = String(window.location.pathname || '/')
    .split('/')
    .filter(Boolean)[0]
  const normalized = String(segment || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
  if (!normalized || normalized === 'login') return DEFAULT_SUBJECT
  return normalized || DEFAULT_SUBJECT
}

function toQueryString(query) {
  const withSubject = {
    ...(query || {}),
  }
  if (withSubject.subject === undefined) {
    delete withSubject.subject
  }
  if (!withSubject.subject && pathNeedsSubject(withSubject._path || '')) {
    withSubject.subject = getSubjectFromPathname()
  }
  delete withSubject._path

  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(withSubject)) {
    if (value === undefined || value === null || value === '') continue
    if (Array.isArray(value)) {
      for (const item of value) {
        params.append(key, String(item))
      }
    } else {
      params.set(key, String(value))
    }
  }
  const text = params.toString()
  return text ? `?${text}` : ''
}

function appendSubjectToPath(path) {
  if (!pathNeedsSubject(path)) {
    return String(path || '')
  }
  const [rawPath, rawQuery = ''] = String(path || '').split('?')
  const params = new URLSearchParams(rawQuery)
  if (!params.get('subject')) {
    params.set('subject', getSubjectFromPathname())
  }
  const query = params.toString()
  return query ? `${rawPath}?${query}` : rawPath
}

async function request(path, options = {}) {
  const scopedPath = appendSubjectToPath(path)
  const token = typeof window !== 'undefined' ? localStorage.getItem(JWT_TOKEN_KEY) : ''
  const res = await fetch(`${API_BASE}${scopedPath}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
    ...options,
  })

  if (res.status === 204) return null

  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const message = data?.error?.message || `Request failed: ${res.status}`
    throw new Error(message)
  }

  return data
}

export function apiGet(path, query) {
  return request(`${path}${toQueryString({ ...(query || {}), _path: path })}`)
}

export function apiPost(path, body) {
  return request(path, {
    method: 'POST',
    body: JSON.stringify(body || {}),
  })
}

export function apiPatch(path, body) {
  return request(path, {
    method: 'PATCH',
    body: JSON.stringify(body || {}),
  })
}

export function apiDelete(path, query) {
  return request(`${path}${toQueryString({ ...(query || {}), _path: path })}`, {
    method: 'DELETE',
  })
}
