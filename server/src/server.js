import { createApp } from './app.js'
import { connectToDatabase } from './config/db.js'
import { env } from './config/env.js'
import { ensureLegacyAdminUser } from './services/auth.service.js'

async function startServer() {
  await connectToDatabase(env.mongodbUri)
  if (env.auth.enabled) {
    await ensureLegacyAdminUser()
  }
  const app = createApp({ clientOrigin: env.clientOrigin, nodeEnv: env.nodeEnv })

  app.listen(env.port, () => {
    console.log(`French SRS API listening on http://localhost:${env.port}`)
  })
}

startServer().catch((error) => {
  console.error('Failed to start server:', error)
  process.exit(1)
})
