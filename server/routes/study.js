/**
 * /api/study - the spaced-repetition queue and answer recording.
 */
import { Router } from 'express'
import { scheduleReview } from '../../shared/srs.js'
import { toCard, toCardState } from '../lib/cards.js'
import { notFound, queryInt, requireNumber, requireString } from '../lib/validate.js'

export function studyRouter(db) {
  const router = Router()

  /** Cards that are due now, soonest first. */
  router.get('/queue', async (req, res) => {
    const deckId = req.query.deckId ? String(req.query.deckId) : null
    const limit = queryInt(req.query.limit, 'limit', { min: 1, max: 100, fallback: 30 })
    const now = Date.now()

    const rows = deckId
      ? await db.prepare('SELECT * FROM cards WHERE deck_id = ? AND due_at <= ? ORDER BY due_at ASC LIMIT ?').all(deckId, now, limit)
      : await db.prepare('SELECT * FROM cards WHERE due_at <= ? ORDER BY due_at ASC LIMIT ?').all(now, limit)

    res.json({ cards: rows.map(toCard), now })
  })

  /** Record one answer and reschedule the card. */
  router.post('/review', async (req, res) => {
    const cardId = requireString(req.body?.cardId, 'cardId', { max: 64 })
    const rating = requireNumber(req.body?.rating, 'rating', { min: 1, max: 4 })
    const durationMs = requireNumber(req.body?.durationMs, 'durationMs', { min: 0, max: 600_000, fallback: 0 })

    const row = await db.prepare('SELECT * FROM cards WHERE id = ?').get(cardId)
    if (!row) throw notFound('Card not found')

    const before = toCardState(row)
    const now = Date.now()
    const scheduled = scheduleReview(before, rating, now)

    await db.transaction(async (tx) => {
      await tx.prepare('UPDATE cards SET ease = ?, interval_days = ?, reps = ?, lapses = ?, due_at = ?, last_reviewed_at = ? WHERE id = ?').run(
        scheduled.ease,
        scheduled.intervalDays,
        scheduled.reps,
        scheduled.lapses,
        scheduled.dueAt,
        now,
        row.id,
      )
      await tx.prepare(
        'INSERT INTO reviews (card_id, rating, interval_before, interval_after, duration_ms, reviewed_at) VALUES (?, ?, ?, ?, ?, ?)',
      ).run(row.id, rating, before.intervalDays, scheduled.intervalDays, Math.round(durationMs), now)
    })

    res.json({ card: toCard(await db.prepare('SELECT * FROM cards WHERE id = ?').get(row.id)), scheduled })
  })

  return router
}
