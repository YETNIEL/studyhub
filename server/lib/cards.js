/**
 * Row -> API shape conversion for cards, plus a couple of read helpers.
 * Every route that returns cards goes through here so the client sees one
 * consistent object.
 */
import { isDue, masteryOf } from '../../shared/srs.js'

export function toCard(row) {
  const state = toCardState(row)
  return {
    id: row.id,
    deckId: row.deck_id,
    front: row.front,
    back: row.back,
    tags: row.tags ? row.tags.split(',').map((tag) => tag.trim()).filter(Boolean) : [],
    ease: row.ease,
    intervalDays: row.interval_days,
    reps: row.reps,
    lapses: row.lapses,
    dueAt: row.due_at,
    lastReviewedAt: row.last_reviewed_at,
    createdAt: row.created_at,
    mastery: Math.round(masteryOf(state) * 100) / 100,
    due: isDue(state),
  }
}

/** Cards of one deck, in creation order. */
export async function listCards(db, deckId) {
  const rows = await db.prepare('SELECT * FROM cards WHERE deck_id = ? ORDER BY created_at ASC').all(deckId)
  return rows.map(toCard)
}

/** SRS state of a card row, in the shape shared/srs.js expects. */
export function toCardState(row) {
  return {
    ease: row.ease,
    intervalDays: row.interval_days,
    reps: row.reps,
    lapses: row.lapses,
    dueAt: row.due_at,
  }
}
