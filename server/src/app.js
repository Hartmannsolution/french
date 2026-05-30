import cors from 'cors'
import express from 'express'
import apiRouter from './routes/index.js'
import { errorHandler } from './middleware/error-handler.js'
import { notFoundHandler } from './middleware/not-found.js'

export function createApp({ clientOrigin, nodeEnv = 'development' }) {
  const app = express()
  const isProduction = nodeEnv === 'production'

  app.set('nodeEnv', nodeEnv)

  if (!isProduction) {
    app.use((req, res, next) => {
      const startedAt = Date.now()
      res.on('finish', () => {
        const durationMs = Date.now() - startedAt
        console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${durationMs}ms`)
      })
      next()
    })
  }

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true)
          return
        }

        if (!isProduction) {
          callback(null, true)
          return
        }

        if (origin === clientOrigin) {
          callback(null, true)
          return
        }

        const err = new Error(`CORS origin not allowed: ${origin}`)
        err.status = 403
        err.code = 'CORS_FORBIDDEN'
        callback(err)
      },
      credentials: false,
    }),
  )
  app.use(express.json({ limit: '1mb' }))

  app.use('/api', apiRouter)
  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
