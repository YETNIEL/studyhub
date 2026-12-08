/**
 * `npm run migrate` - apply pending migrations and report what ran.
 */
import { config } from './config.js'
import { migrate, openDatabase } from './db.js'

const db = openDatabase(config.dbUrl, { authToken: config.tursoAuthToken })
const applied = await migrate(db)
await db.close()

if (applied.length === 0) console.log('Database is up to date.')
else console.log(`Applied migrations: ${applied.join(', ')}`)
