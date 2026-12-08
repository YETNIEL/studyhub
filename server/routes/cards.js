/**
 * Card routes: adding cards to a deck, editing and deleting them.
 * Mounted at /api so paths read /api/decks/:deckId/cards and /api/cards/:id.
 */
import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import { newCardState } from '../../shared/srs.js'
import { toCard } from '../lib/cards.js'
import { badRequest, notFound, requireString } from '../lib/validate.js'

const MAX_TAGS = 8

/** Tags arrive as a string array and are stored comma-separated. */
function parseTags(value) {
  if (value === undefined || value === null) return null
  if (!Array.isArray(value)) throw badRequest('tags must be an array of strings')
  const tags = value
    .map((tag) => String(tag).trim())
    .filter(Boolean)
    .slice(0, MAX_TAGS)
  return tags.length ? tags.join(',') : null
}

export function cardsRouter(db) {
  const router = Router()

  router.post('/decks/:deckId/cards', async (req, res) => {
    const deck = await db.prepare('SELECT id FROM decks WHERE id = ?').get(req.params.deckId)
    if (!deck) throw notFound('Deck not found')

    const front = requireString(req.body?.front, 'front', { max: 2000 })
    const back = requireString(req.body?.back, 'back', { max: 4000 })
    const tags = parseTags(req.body?.tags)
    const now = Date.now()
    const state = newCardState(now)

    const card = {
      id: randomUUID(),
      deck_id: deck.id,
      front,
      back,
      tags,
      ease: state.ease,
      interval_days: state.intervalDays,
      reps: state.reps,
      lapses: state.lapses,
      due_at: state.dueAt,
      created_at: now,
    }

    await db.prepare(
      `INSERT INTO cards (id, deck_id, front, back, tags, ease, interval_days, reps, lapses, due_at, created_at)
       VALUES (@id, @deck_id, @front, @back, @tags, @ease, @interval_days, @reps, @lapses, @due_at, @created_at)`,
    ).run(card)
    await db.prepare('UPDATE decks SET updated_at = ? WHERE id = ?').run(now, deck.id)

    res.status(201).json({ card: toCard(await db.prepare('SELECT * FROM cards WHERE id = ?').get(card.id)) })
  })

  router.delete('/cards/:id', async (req, res) => {
    const existing = await db.prepare('SELECT id, deck_id FROM cards WHERE id = ?').get(req.params.id)
    if (!existing) throw notFound('Card not found')
    // See decks.js: do not rely on ON DELETE CASCADE on the hosted database.
    await db.prepare('DELETE FROM reviews WHERE card_id = ?').run(existing.id)
    await db.prepare('DELETE FROM cards WHERE id = ?').run(existing.id)
    await db.prepare('UPDATE decks SET updated_at = ? WHERE id = ?').run(Date.now(), existing.deck_id)
    res.status(204).end()
  })

  return router
}
