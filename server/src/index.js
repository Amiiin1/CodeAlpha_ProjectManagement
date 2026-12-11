import 'dotenv/config'
import http from 'node:http'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cors from 'cors'

import { DB_PATH, isEmpty } from './db.js'
import { initRealtime } from './realtime.js'
import { seedDemoData } from './seed.js'
import authRoutes from './routes/auth.js'
import userRoutes from './routes/users.js'
import projectRoutes from './routes/projects.js'
import taskRoutes from './routes/tasks.js'
import notificationRoutes from './routes/notifications.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.PORT || 4000)
const app = express()

app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173', credentials: true }))
app.use(express.json())

app.get('/api/health', (req, res) => res.json({ status: 'ok', database: DB_PATH }))
app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
app.use('/api/projects', projectRoutes)
app.use('/api/tasks', taskRoutes)
app.use('/api/notifications', notificationRoutes)

// Serve the built React app when it exists, so `npm run build && npm start` gives one URL.
const clientDist = path.join(here, '..', '..', 'client', 'dist')
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist))
  app.get(/^(?!\/api|\/socket\.io).*/, (req, res) => res.sendFile(path.join(clientDist, 'index.html')))
}

app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).json({ error: 'Something went wrong on the server.' })
})

if (process.env.AUTO_SEED !== 'false' && isEmpty()) {
  seedDemoData()
  console.log('→ Demo workspace created (see README for the demo logins).')
}

const server = http.createServer(app)
initRealtime(server)

server.listen(PORT, () => {
  console.log(`\n  ProjectHub API  →  http://localhost:${PORT}`)
  console.log(`  SQLite file     →  ${DB_PATH}`)
  console.log(`  Socket.IO       →  ready for real-time updates\n`)
})
