/**
 * SQLite connection + a minimal, forward-only migration runner.
 *
 * Migrations are plain .sql files in server/migrations, applied in filename
 * order inside a transaction and recorded in `_migrations` so re-running is a
 * no-op. There is no down migration on purpose: this is a local app database.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'

const here = path.dirname(fileURLToPath(import.meta.url))
export const MIGRATIONS_DIR = path.join(here, 'migrations')

/** Open a database file (or ':memory:') with the pragmas this app wants. */
export function openDatabase(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true })
  const db = new Database(file)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  return db
}

/**
 * Apply pending migrations.
 * @returns {string[]} names of the migrations that were applied now
 */
export function migrate(db, dir = MIGRATIONS_DIR) {
  db.exec('CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)')
  const done = new Set(db.prepare('SELECT name FROM _migrations').all().map((row) => row.name))
  const files = fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.sql'))
    .sort()

  const applied = []
  const record = db.prepare('INSERT INTO _migrations (name, applied_at) VALUES (?, ?)')
  for (const name of files) {
    if (done.has(name)) continue
    const sql = fs.readFileSync(path.join(dir, name), 'utf8')
    db.transaction(() => {
      db.exec(sql)
      record.run(name, Date.now())
    })()
    applied.push(name)
  }
  return applied
}

/** Open + migrate in one call. Used by the server and by scripts. */
export function createDatabase(file) {
  const db = openDatabase(file)
  migrate(db)
  return db
}
