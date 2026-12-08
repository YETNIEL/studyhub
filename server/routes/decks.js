/**
 * /api/decks - deck CRUD and the deck detail view.
 */
import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import { masteryOf } from '../../shared/srs.js'
import { listCards } from '../lib/cards.js'
import { notFound, optionalString, requireString } from '../lib/validate.js'

/** Deck list with card count, due count and average mastery. */
export async function deckSummaries(db) {
  const now = Date.now()
  const decks = await db
    .prepare('SELECT id, title, description, course_code, created_at, updated_at FROM decks ORDER BY updated_at DESC')
    .all()
  const cards = await db.prepare('SELECT deck_id, ease, reps, lapses, due_at FROM cards').all()

  const stats = new Map()
  for (const card of cards) {
    const entry = stats.get(card.deck_id) ?? { total: 0, due: 0, mastery: 0 }
    entry.total += 1
    if (card.due_at <= now) entry.due += 1
    entry.mastery += masteryOf(card)
    stats.set(card.deck_id, entry)
  }

  return decks.map((deck) => {
    const entry = stats.get(deck.id) ?? { total: 0, due: 0, mastery: 0 }
    return {
      id: deck.id,
      title: deck.title,
      description: deck.description,
      courseCode: deck.course_code,
      createdAt: deck.created_at,
      updatedAt: deck.updated_at,
      cardCount: entry.total,
      dueCount: entry.due,
      mastery: entry.total ? Math.round((entry.mastery / entry.total) * 100) / 100 : 0,
    }
  })
}

export async function findDeck(db, id) {
  return await db.prepare('SELECT * FROM decks WHERE id = ?').get(id)
}

export function decksRouter(db) {
  const router = Router()

  router.get('/', async (_req, res) => {
    res.json({ decks: await deckSummaries(db) })
  })

  router.post('/', async (req, res) => {
    const title = requireString(req.body?.title, 'title', { max: 120 })
    const description = optionalString(req.body?.description, 'description', { max: 600 })
    const courseCode = optionalString(req.body?.courseCode, 'courseCode', { max: 24 })
    const now = Date.now()
    const deck = {
      id: randomUUID(),
      title,
      description,
      course_code: courseCode,
      created_at: now,
      updated_at: now,
    }
    await db.prepare('INSERT INTO decks (id, title, description, course_code, created_at, updated_at) VALUES (@id, @title, @description, @course_code, @created_at, @updated_at)').run(deck)
    res.status(201).json({ deck: { id: deck.id, title, description, courseCode, createdAt: now, updatedAt: now, cardCount: 0, dueCount: 0, mastery: 0 } })
  })

  router.get('/:id', async (req, res) => {
    const deck = await findDeck(db, req.params.id)
    if (!deck) throw notFound('Deck not found')
    const cards = await listCards(db, deck.id)
    res.json({
      deck: {
        id: deck.id,
        title: deck.title,
        description: deck.description,
        courseCode: deck.course_code,
        createdAt: deck.created_at,
        updatedAt: deck.updated_at,
        cardCount: cards.length,
        dueCount: cards.filter((card) => card.due).length,
        mastery: cards.length ? Math.round((cards.reduce((sum, card) => sum + card.mastery, 0) / cards.length) * 100) / 100 : 0,
      },
      cards,
    })
  })

  router.patch('/:id', async (req, res) => {
    const deck = await findDeck(db, req.params.id)
    if (!deck) throw notFound('Deck not found')
    const title = req.body?.title === undefined ? deck.title : requireString(req.body.title, 'title', { max: 120 })
    const description = req.body?.description === undefined ? deck.description : optionalString(req.body.description, 'description', { max: 600 })
    const courseCode = req.body?.courseCode === undefined ? deck.course_code : optionalString(req.body.courseCode, 'courseCode', { max: 24 })
    const updatedAt = Date.now()
    await db.prepare('UPDATE decks SET title = ?, description = ?, course_code = ?, updated_at = ? WHERE id = ?').run(title, description, courseCode, updatedAt, deck.id)
    res.json({ deck: { id: deck.id, title, description, courseCode, createdAt: deck.created_at, updatedAt } })
  })

  router.delete('/:id', async (req, res) => {
    const deck = await findDeck(db, req.params.id)
    if (!deck) throw notFound('Deck not found')
    // Turso does not guarantee foreign keys are enforced on every connection,
    // so remove the deck's children explicitly; ON DELETE CASCADE covers the
    // same rows on a local database, where this is a harmless no-op.
    await db.prepare('DELETE FROM reviews WHERE card_id IN (SELECT id FROM cards WHERE deck_id = ?)').run(deck.id)
    await db.prepare('DELETE FROM cards WHERE deck_id = ?').run(deck.id)
    await db.prepare('UPDATE sessions SET deck_id = NULL WHERE deck_id = ?').run(deck.id)
    await db.prepare('DELETE FROM decks WHERE id = ?').run(deck.id)
    res.status(204).end()
  })

  return router
}
