/**
 * Vercel serverless entry: the same Express app as server/index.js, backed
 * by the hosted Turso database (TURSO_DATABASE_URL + TURSO_AUTH_TOKEN).
 *
 * The module loads once per warm function instance; the database connection
 * is created on first load and reused by later requests on that instance.
 * vercel.json routes every /api/* request here and serves the built client
 * (dist/) as static files.
 */
import { createApp } from '../server/app.js'
import { config } from '../server/config.js'
import { createDatabase } from '../server/db.js'
import { seedDatabase } from '../server/seed.js'

const db = await createDatabase(config.dbUrl, { authToken: config.tursoAuthToken })
if (config.seed) await seedDatabase(db)

export default createApp(db)
