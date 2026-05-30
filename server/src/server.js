import { createApp } from './app.js'
import { connectToDatabase } from './config/db.js'
import { env } from './config/env.js'

async function startServer() {
  await connectToDatabase(env.mongodbUri)
  const app = createApp({ clientOrigin: env.clientOrigin, nodeEnv: env.nodeEnv })

  app.listen(env.port, () => {
    console.log(`French SRS API listening on http://localhost:${env.port}`)
  })
}

startServer().catch((error) => {
  console.error('Failed to start server:', error)
  process.exit(1)
})
