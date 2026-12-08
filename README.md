# StudyHub

A study app for software engineering students at an Ethiopian university.
Spaced-repetition flashcards, multiple-choice quizzes, a GPA planner on the
4.00 scale, and a code-practice editor — built mobile-first and working offline
for everything except the AI tutor.

## Stack

| Layer    | Choice |
| -------- | ------ |
| Frontend | React 19 + Vite 8 + Tailwind CSS 4 |
| Backend  | Node + Express 5 |
| Database | SQLite via `better-sqlite3`, one migration file |
| Maths    | KaTeX (`$…$` inline, `$$…$$` display) |
| Editor   | Monaco, practice page only |
| Tests    | Vitest for the pure logic (scheduler, GPA, scoring, quiz, streaks) |

No API key ever reaches the browser: the AI key is read from `.env` by the
Express server only.

## Deploy (Vercel + Turso)

The app runs as one Vercel project: the Vite client is served as static
files and the Express API runs as a serverless function (`api/index.js`).
The database is Turso — hosted SQLite, so the same migrations and queries
run locally and in production. A local SQLite file would not survive on
Vercel (serverless filesystems are wiped between runs), which is why the
database moved to Turso instead of a file.

1. Create a free Turso database (`turso db create studyhub`) and get its URL
   and auth token (`turso db show studyhub --url`, `turso db tokens create studyhub`).
2. Import the repo into Vercel and set these environment variables:
   `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` (AI is optional: `AI_API_KEY`,
   `AI_BASE_URL`, `AI_MODEL` — without a key the tutor answers 503 and the
   rest of the app works).
3. Deploy. On first boot the sample decks are seeded (`SEED=false` starts empty).

Local development is unchanged: `npm run dev` uses `server/data/studyhub.db`.

## Run it

```sh
npm install
cp .env.example .env      # optional; the defaults already work
npm run dev               # API on :3001, app on http://localhost:3000
```

Other scripts:

```sh
npm test          # Vitest (45 logic tests)
npm run typecheck # tsc --noEmit
npm run build     # production build into dist/
npm start         # Express serves dist/ + the API on :3001
npm run migrate   # apply pending migrations, print what ran
```

On first boot the database is created at `server/data/studyhub.db` and seeded
with four sample decks (DSA, discrete maths, operating systems, databases).
Set `SEED=false` to start empty; delete the file to reset.

## How it fits together

```
shared/            pure logic, imported by BOTH server and client
  srs.js           SM-2 style scheduler: scheduleReview(), masteryOf()
  gpa.js           grade points, semester/cumulative GPA, standing
  scoring.js       quiz points (base + streak + speed), accuracy, grade
  quiz.js          seeded multiple-choice builder
  streak.js        daily streaks and date keys

server/
  index.js         Express app: JSON, /api routes, dist/ in production
  db.js            connection + forward-only migration runner
  migrations/001_init.sql
  seed.js          sample decks
  ai/provider.js   THE only module that calls a model: generateAI()
  routes/          decks, cards, study, sessions, stats, gpa, quiz, ai

src/
  app/pages/       Today, Decks, Deck, Study, Quiz, GPA, Practice
  app/components/  ui primitives, shell, KaTeX renderer
  app/lib/         api client, offline outbox, formatting, monaco setup
public/sw.js       service worker: shell + read caching
```

### Spaced repetition

`shared/srs.js` is a trimmed SM-2. Ratings are `again / hard / good / easy`:
again relearns in 10 minutes and lowers the ease factor (floor 1.3); hard grows
the interval by 1.2×; good multiplies by the ease (1 day, then 3 days for a new
card); easy also raises ease and multiplies by 1.3×. Intervals are capped at a
year. The study screen previews the next interval on every rating button using
the exact same function the server uses.

### Quiz scoring

`100` base points, `+25` per consecutive correct answer (capped at four), plus
up to `50` points for speed over a 15 second window. The server recomputes the
score from the raw answers, so the stored score cannot be inflated by the
client.

### GPA

Ethiopian 4.00 letter scale: A 4.00, A- 3.75, B+ 3.50, B 3.00, B- 2.75,
C+ 2.50, C 2.00, C- 1.75, D 1.00, F 0. Semester GPA and CGPA are credit-hour
weighted; standing bands are Great Distinction ≥ 3.75, Distinction ≥ 3.50,
Very Good ≥ 3.00, Good ≥ 2.75, Satisfactory ≥ 2.00.

> Assumption: the exact letter-point table and band names differ slightly
> between Ethiopian universities. They live in one place, `shared/gpa.js`, so
> adjusting them is a one-file change.

### Offline

- `public/sw.js` caches the app shell, hashed assets and successful `/api` GETs
  (network first, cache fallback), so the last-loaded decks, cards, stats and
  GPA page are readable with no connection. It registers in production builds.
- Card answers and finished quizzes are queued in `localStorage`
  (`src/app/lib/offline.ts`) when a write fails or the browser is offline, and
  replayed in order when the connection returns. The sidebar shows how many
  writes are waiting.
- AI needs the network by design: without a key or connection the tutor reports
  that it is unavailable and nothing else breaks.

### AI tutor

`server/ai/provider.js` exports `generateAI({ system, prompt, temperature,
maxTokens, timeoutMs })` and is the only file that talks to a model. Transport
is the OpenAI-compatible `POST {baseUrl}/chat/completions` shape, configured
with:

```
AI_API_KEY=        # required for the tutor; stays on the server
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=gpt-4o-mini
```

With no key, `POST /api/ai/explain` answers `503` with a clear message and the
rest of the app works offline-first as usual.

## API

All under `/api`, JSON in and out. Errors are `{ "error": "..." }` with a 4xx/5xx
status.

| Method | Path | Purpose |
| ------ | ---- | ------- |
| GET | `/health` | liveness + AI configured flag |
| GET/POST | `/decks` | list with due counts / create |
| GET/PATCH/DELETE | `/decks/:id` | deck detail with cards / edit / delete |
| POST | `/decks/:deckId/cards` | add a card |
| DELETE | `/cards/:id` | delete a card |
| GET | `/study/queue?deckId=&limit=` | cards due now |
| POST | `/study/review` | `{ cardId, rating, durationMs }` |
| GET | `/quiz?deckId=&count=` | generated questions |
| POST | `/sessions` | record a finished session |
| GET | `/stats` | dashboard numbers + 14-day activity |
| GET | `/gpa` | semesters, courses, CGPA |
| POST | `/gpa/semesters`, `/gpa/courses` | add semester / course |
| PATCH/DELETE | `/gpa/courses/:id` | edit / remove a course |
| DELETE | `/gpa/semesters/:id` | remove a semester |
| GET | `/ai/status` | `{ configured, model }` |
| POST | `/ai/explain` | `{ question, cardId? }` → `{ text, model }` |

## Build phases

1. **Foundation** — Express + SQLite schema and migrations, seeded decks,
   Today / Decks / Deck pages, spaced repetition with KaTeX, Vitest for the
   scheduler, GPA and scoring logic.
2. **Study modes** — multiple-choice quiz with timing and scoring, study
   session summaries, dashboard stats and streaks, GPA calculator.
3. **Extras** — Monaco practice page, AI tutor through one provider module,
   offline reads and a queued-write outbox.

## Known limits

- Single-user, local-first: there is no login. The database is per device.
- The practice page is a scratchpad; code is not executed (no sandbox in this
  stack).
- Offline caching registers from production builds (`npm run build`), not the
  Vite dev server.
- The AI tutor is only as good as the configured model, and needs a network.
