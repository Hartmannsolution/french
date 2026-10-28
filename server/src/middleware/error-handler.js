export function errorHandler(error, req, res, _next) {
  const status = error.status || 500
  const code = error.code || 'INTERNAL_SERVER_ERROR'
  const nodeEnv = req.app?.get('nodeEnv') || process.env.NODE_ENV || 'development'
  const includeStack = nodeEnv !== 'production'

  if (status >= 500) {
    console.error(error)
  }

  const body = {
    error: {
      code,
      message: error.message || 'Unexpected server error',
      details: error.details,
    },
  }

  if (includeStack && error.stack) {
    body.error.stack = error.stack
  }

  res.status(status).json(body)
}
