/**
 * StudyHub API server.
 *
 * In development Vite (port 3000) proxies /api here. In production this process
 * also serves the built app from dist/, so one origin serves everything.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'

import { aiStatus } from './ai/provider.js'
import { config } from './config.js'
import { createDatabase } from './db.js'
import { ApiError } from './lib/validate.js'
import { aiRouter } from './routes/ai.js'
import { cardsRouter } from './routes/cards.js'
import { decksRouter } from './routes/decks.js'
import { generateRouter } from './routes/generate.js'
import { gpaRouter } from './routes/gpa.js'
import { quizRouter } from './routes/quiz.js'
import { sessionsRouter } from './routes/sessions.js'
import { statsRouter } from './routes/stats.js'
import { studyRouter } from './routes/study.js'
import { seedDatabase } from './seed.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const distDir = path.join(here, '..', 'dist')

export function createApp(db) {
  const app = express()
  app.disable('x-powered-by')
  app.use(express.json({ limit: '512kb' }))

  // API responses are personal data: never cache them in a shared cache.
  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store')
    next()
  })

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, ai: aiStatus(), uptime: Math.round(process.uptime()) })
  })

  app.use('/api/decks', decksRouter(db))
  app.use('/api', cardsRouter(db))
  app.use('/api/study', studyRouter(db))
  app.use('/api/sessions', sessionsRouter(db))
  app.use('/api/stats', statsRouter(db))
  app.use('/api/gpa', gpaRouter(db))
  app.use('/api/quiz', quizRouter(db))
  app.use('/api/ai', aiRouter(db))
  app.use('/api', generateRouter(db))

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Unknown API route' })
  })

  // Built client, if it exists (npm run build).
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir, { index: false, maxAge: '1h' }))
    app.use((req, res, next) => {
      if (req.method !== 'GET') return next()
      res.sendFile(path.join(distDir, 'index.html'))
    })
  }

  // Central error handler: every thrown ApiError becomes a JSON response.
  app.use((error, _req, res, _next) => {
    const status = error instanceof ApiError ? error.status : 500
    // Expected API errors (404, 503 AI not configured, ...) are not crashes.
    if (!(error instanceof ApiError)) console.error('[api]', error)
    res.status(status).json({ error: error instanceof Error ? error.message : 'Server error' })
  })

  return app
}

const db = createDatabase(config.dbPath)
if (config.seed && seedDatabase(db)) console.log('[db] seeded sample decks')

const ai = aiStatus()
console.log('[ai]', ai.configured ? `configured (${ai.model})` : 'not configured (AI endpoints return 503)')

createApp(db).listen(config.port, config.host, () => {
  console.log(`[api] listening on http://${config.host}:${config.port}`)
})
