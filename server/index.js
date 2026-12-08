/**
 * Local entry point: `npm start` / `npm run dev` (via scripts/dev.mjs).
 * The app itself lives in server/app.js so the same code can also run as a
 * Vercel serverless function (see api/index.js).
 */
import { aiStatus } from './ai/provider.js'
import { createApp } from './app.js'
import { config } from './config.js'
import { createDatabase } from './db.js'
import { seedDatabase } from './seed.js'

const db = await createDatabase(config.dbUrl, { authToken: config.tursoAuthToken })
if (config.seed && (await seedDatabase(db))) console.log('[db] seeded sample decks')

const ai = aiStatus()
console.log('[ai]', ai.configured ? `configured (${ai.model})` : 'not configured (AI endpoints return 503)')

createApp(db).listen(config.port, config.host, () => {
  console.log(`[api] listening on http://${config.host}:${config.port}`)
})
