/**
 * /api/generate - make a deck of cards from uploaded notes.
 *
 * The browser reads the file and posts its text; the model turns the text into
 * card pairs; this route stores the deck and its cards in one transaction.
 * Without an AI key the route answers 503 and nothing is written.
 */
import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import { GENERATE_LIMITS, buildGeneratePrompt, generateSystemPrompt, parseGeneratedCards, titleFromText } from '../../shared/generate.js'
import { newCardState } from '../../shared/srs.js'
import { AiNotConfiguredError, generateAI } from '../ai/provider.js'
import { listCards } from '../lib/cards.js'
import { ApiError, badRequest, optionalString, requireNumber, requireString } from '../lib/validate.js'

const MODES = new Set(['flashcards', 'quiz'])

const INSERT_CARD = `INSERT INTO cards (id, deck_id, front, back, tags, ease, interval_days, reps, lapses, due_at, created_at)
  VALUES (@id, @deck_id, @front, @back, @tags, @ease, @interval_days, @reps, @lapses, @due_at, @created_at)`

export function generateRouter(db) {
  const router = Router()

  router.post('/generate', async (req, res) => {
    const text = requireString(req.body?.text, 'text', { min: 60, max: GENERATE_LIMITS.source })
    const mode = req.body?.mode === undefined ? 'flashcards' : requireString(req.body.mode, 'mode', { max: 20 })
    if (!MODES.has(mode)) throw badRequest(`mode must be one of: ${[...MODES].join(', ')}`)

    const count = Math.round(requireNumber(req.body?.count, 'count', { min: 1, max: GENERATE_LIMITS.cards, fallback: 12 }))
    const title = optionalString(req.body?.title, 'title', { max: 120 }) ?? titleFromText(text)
    const courseCode = optionalString(req.body?.courseCode, 'courseCode', { max: 24 })

    let answer
    try {
      answer = await generateAI({
        system: generateSystemPrompt(),
        prompt: buildGeneratePrompt({ text, count, title }),
        temperature: 0.2,
        maxTokens: 2000,
        timeoutMs: 60_000,
      })
    } catch (error) {
      if (error instanceof AiNotConfiguredError) throw new ApiError(503, error.message)
      throw new ApiError(502, `AI request failed: ${error.message}`)
    }

    const cards = parseGeneratedCards(answer.text, { max: count })
    if (cards.length === 0) {
      throw new ApiError(502, 'The AI answer had no usable cards. Try again with clearer notes, or add cards by hand.')
    }

    const now = Date.now()
    const deckId = randomUUID()

    const insert = db.transaction(() => {
      db.prepare(
        'INSERT INTO decks (id, title, description, course_code, created_at, updated_at) VALUES (@id, @title, @description, @course_code, @created_at, @updated_at)',
      ).run({
        id: deckId,
        title,
        description: `Made from an uploaded file (${mode === 'quiz' ? 'quiz' : 'flashcards'}).`,
        course_code: courseCode,
        created_at: now,
        updated_at: now,
      })
      const statement = db.prepare(INSERT_CARD)
      for (const card of cards) {
        const state = newCardState(now)
        statement.run({
          id: randomUUID(),
          deck_id: deckId,
          front: card.front,
          back: card.back,
          tags: null,
          ease: state.ease,
          interval_days: state.intervalDays,
          reps: state.reps,
          lapses: state.lapses,
          due_at: state.dueAt,
          created_at: now,
        })
      }
    })
    insert()

    res.status(201).json({
      deck: {
        id: deckId,
        title,
        description: `Made from an uploaded file (${mode === 'quiz' ? 'quiz' : 'flashcards'}).`,
        courseCode,
        createdAt: now,
        updatedAt: now,
        cardCount: cards.length,
        dueCount: cards.length,
        mastery: 0,
      },
      cards: listCards(db, deckId),
    })
  })

  return router
}
