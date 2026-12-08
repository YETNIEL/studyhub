-- StudyHub initial schema.
-- Applied once by server/db.js (tracked in the `_migrations` table).
-- Every timestamp is epoch milliseconds (INTEGER).

CREATE TABLE IF NOT EXISTS decks (
  id           TEXT PRIMARY KEY,
  title        TEXT NOT NULL,
  description  TEXT,
  course_code  TEXT,
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS cards (
  id               TEXT PRIMARY KEY,
  deck_id          TEXT NOT NULL REFERENCES decks (id) ON DELETE CASCADE,
  front            TEXT NOT NULL,
  back             TEXT NOT NULL,
  tags             TEXT,
  -- Spaced-repetition state (see shared/srs.js)
  ease             REAL NOT NULL DEFAULT 2.5,
  interval_days    REAL NOT NULL DEFAULT 0,
  reps             INTEGER NOT NULL DEFAULT 0,
  lapses           INTEGER NOT NULL DEFAULT 0,
  due_at           INTEGER NOT NULL,
  last_reviewed_at INTEGER,
  created_at       INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cards_deck_due ON cards (deck_id, due_at);

CREATE TABLE IF NOT EXISTS reviews (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  card_id         TEXT NOT NULL REFERENCES cards (id) ON DELETE CASCADE,
  rating          INTEGER NOT NULL,
  interval_before REAL NOT NULL,
  interval_after  REAL NOT NULL,
  duration_ms     INTEGER NOT NULL DEFAULT 0,
  reviewed_at     INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reviews_time ON reviews (reviewed_at);

CREATE TABLE IF NOT EXISTS sessions (
  id          TEXT PRIMARY KEY,
  deck_id     TEXT REFERENCES decks (id) ON DELETE SET NULL,
  mode        TEXT NOT NULL,
  score       INTEGER NOT NULL,
  total       INTEGER NOT NULL,
  correct     INTEGER NOT NULL,
  accuracy    REAL NOT NULL,
  best_streak INTEGER NOT NULL,
  duration_ms INTEGER NOT NULL,
  created_at  INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_time ON sessions (created_at);

CREATE TABLE IF NOT EXISTS semesters (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  year       INTEGER NOT NULL,
  term       TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS courses (
  id          TEXT PRIMARY KEY,
  semester_id TEXT NOT NULL REFERENCES semesters (id) ON DELETE CASCADE,
  code        TEXT NOT NULL,
  title       TEXT,
  credits     REAL NOT NULL,
  grade       TEXT NOT NULL,
  created_at  INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_courses_semester ON courses (semester_id);
