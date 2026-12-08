/**
 * /api/sessions - finished study sessions (quiz results and flashcard runs).
 * The score is recomputed here from the raw answers with shared/scoring.js, so
 * a modified client cannot store an impossible score.
 */
import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import { gradeForAccuracy, scoreSession } from '../../shared/scoring.js'
import { badRequest, notFound, requireNumber, requireString } from '../lib/validate.js'

const MODES = new Set(['flashcards', 'quiz'])

const toSession = (row) => ({
  id: row.id,
  deckId: row.deck_id,
  mode: row.mode,
  score: row.score,
  total: row.total,
  correct: row.correct,
  accuracy: row.accuracy,
  bestStreak: row.best_streak,
  durationMs: row.duration_ms,
  createdAt: row.created_at,
  grade: gradeForAccuracy(row.accuracy),
})

export function sessionsRouter(db) {
  const router = Router()

  router.post('/', async (req, res) => {
    const mode = requireString(req.body?.mode, 'mode', { max: 20 })
    if (!MODES.has(mode)) throw badRequest(`mode must be one of: ${[...MODES].join(', ')}`)

    const deckId = req.body?.deckId ? requireString(req.body.deckId, 'deckId', { max: 64 }) : null
    if (deckId && !(await db.prepare('SELECT id FROM decks WHERE id = ?').get(deckId))) throw notFound('Deck not found')

    const rawAnswers = Array.isArray(req.body?.answers) ? req.body.answers.slice(0, 300) : []
    const summary = scoreSession(
      rawAnswers.map((answer) => ({ correct: Boolean(answer?.correct), elapsedMs: Number(answer?.elapsedMs) || 0 })),
    )
    const durationMs = requireNumber(req.body?.durationMs, 'durationMs', { min: 0, max: 3_600_000, fallback: 0 })

    const session = {
      id: randomUUID(),
      deck_id: deckId,
      mode,
      score: summary.score,
      total: summary.total,
      correct: summary.correct,
      accuracy: summary.accuracy,
      best_streak: summary.bestStreak,
      duration_ms: Math.round(durationMs),
      created_at: Date.now(),
    }

    await db.prepare(
      `INSERT INTO sessions (id, deck_id, mode, score, total, correct, accuracy, best_streak, duration_ms, created_at)
       VALUES (@id, @deck_id, @mode, @score, @total, @correct, @accuracy, @best_streak, @duration_ms, @created_at)`,
    ).run(session)

    res.status(201).json({ session: toSession(session) })
  })

  return router
}
