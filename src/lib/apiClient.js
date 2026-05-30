const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api'

function toQueryString(query) {
  if (!query) return ''
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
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

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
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
  return request(`${path}${toQueryString(query)}`)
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
  return request(`${path}${toQueryString(query)}`, {
    method: 'DELETE',
  })
}
