/**
 * SQLite connection + a minimal, forward-only migration runner.
 *
 * The database is libsql: a local file in development (`file:` URL) and a
 * hosted Turso database in production (`libsql://` URL + auth token). The
 * SQL dialect is SQLite in both cases, so the migrations and the queries in
 * server/routes are the same code on either backend.
 *
 * The wrapper below keeps the call sites shaped like the old better-sqlite3
 * code — db.prepare(sql).get/.all/.run — but every call is async, because a
 * remote database is a network round trip. Express 5 forwards a rejected
 * promise from an async handler to the central error handler.
 *
 * Migrations are plain .sql files in server/migrations, applied in filename
 * order and recorded in `_migrations` so re-running is a no-op. There is no
 * down migration on purpose: this is a small app database.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@libsql/client'

const here = path.dirname(fileURLToPath(import.meta.url))
export const MIGRATIONS_DIR = path.join(here, 'migrations')

/**
 * Positional args stay an array; a single object arg is a named-parameter
 * map ({ id, ... } binds @id, :id or $id). Both shapes are accepted by the
 * prepare().get/.all/.run calls below, exactly as better-sqlite3 accepted
 * them before.
 */
function normalizeArgs(args) {
  if (args.length === 1 && args[0] !== null && typeof args[0] === 'object' && !Array.isArray(args[0])) {
    return args[0]
  }
  return args
}

/**
 * Wrap a libsql client (or transaction) in the small prepare/get/all/run
 * surface the routes use. `get` returns the first row (or undefined),
 * `all` returns every row, `run` returns the write summary.
 */
function wrapClient(client) {
  return {
    prepare(sql) {
      return {
        async get(...args) {
          const result = await client.execute({ sql, args: normalizeArgs(args) })
          return result.rows[0]
        },
        async all(...args) {
          const result = await client.execute({ sql, args: normalizeArgs(args) })
          return result.rows
        },
        async run(...args) {
          const result = await client.execute({ sql, args: normalizeArgs(args) })
          return { changes: result.rowsAffected, lastInsertRowid: result.lastInsertRowid }
        },
      }
    },
    /** Run one or more statements (used for migrations). */
    async exec(sql) {
      await client.executeMultiple(sql)
    },
    /**
     * Run fn(tx) inside a transaction and commit; roll back on any error.
     * The tx object has the same prepare/get/all/run surface.
     */
    async transaction(fn) {
      const tx = await client.transaction()
      try {
        const result = await fn(wrapClient(tx))
        await tx.commit()
        return result
      } catch (error) {
        await tx.rollback()
        throw error
      }
    },
    async close() {
      client.close()
    },
  }
}

/**
 * Open a database. `url` is a libsql URL: `file:/abs/path.db` for local
 * development, `libsql://<db>-<org>.turso.io` in production. Pass the
 * Turso auth token for a remote database.
 */
export function openDatabase(url, { authToken } = {}) {
  if (url.startsWith('file:')) {
    const file = fileURLToPath(url)
    if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true })
  }
  const client = createClient({ url, authToken: authToken || undefined })
  return wrapClient(client)
}

/**
 * Apply pending migrations.
 * @returns {Promise<string[]>} names of the migrations that were applied now
 */
export async function migrate(db, dir = MIGRATIONS_DIR) {
  await db.exec('CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)')
  const done = new Set((await db.prepare('SELECT name FROM _migrations').all()).map((row) => row.name))
  const files = fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.sql'))
    .sort()

  const applied = []
  for (const name of files) {
    if (done.has(name)) continue
    // Every statement in this app's migrations is IF NOT EXISTS, so
    // re-applying after a failed run is safe.
    const sql = fs.readFileSync(path.join(dir, name), 'utf8')
    await db.exec(sql)
    await db.prepare('INSERT INTO _migrations (name, applied_at) VALUES (?, ?)').run(name, Date.now())
    applied.push(name)
  }
  return applied
}

/** Open + migrate in one call. Used by the server and by scripts. */
export async function createDatabase(url, options) {
  const db = openDatabase(url, options)
  await migrate(db)
  return db
}
