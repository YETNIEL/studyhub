/**
 * /api/quiz - builds a multiple-choice quiz from a deck (or all cards).
 * Question building lives in shared/quiz.js; the seed is returned so a quiz
 * can be reproduced.
 */
import { Router } from 'express'
import { buildQuiz } from '../../shared/quiz.js'
import { notFound, queryInt } from '../lib/validate.js'

export function quizRouter(db) {
  const router = Router()

  router.get('/', async (req, res) => {
    const deckId = req.query.deckId ? String(req.query.deckId) : null
    const count = queryInt(req.query.count, 'count', { min: 1, max: 30, fallback: 8 })
    const seed = queryInt(req.query.seed, 'seed', { min: 1, max: 2_147_483_646, fallback: (Date.now() % 2_147_483_646) + 1 })

    if (deckId && !(await db.prepare('SELECT id FROM decks WHERE id = ?').get(deckId))) throw notFound('Deck not found')

    const rows = deckId
      ? await db.prepare('SELECT id, front, back FROM cards WHERE deck_id = ?').all(deckId)
      : await db.prepare('SELECT id, front, back FROM cards').all()

    const questions = buildQuiz(rows, { count, seed })
    res.json({ questions, seed, available: rows.length })
  })

  return router
}
