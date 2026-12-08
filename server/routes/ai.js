/**
 * /api/ai - the tutor. All model access goes through server/ai/provider.js.
 */
import { Router } from 'express'
import { AiNotConfiguredError, aiStatus, generateAI } from '../ai/provider.js'
import { ApiError, optionalString, requireString } from '../lib/validate.js'

const SYSTEM_PROMPT = `You are a patient tutor for software engineering students at an Ethiopian university.
Explain ideas in plain English, then give one short worked example.
Use $...$ for inline maths and $$...$$ for display maths (KaTeX).
Keep answers under 250 words and never invent sources.`

export function aiRouter(db) {
  const router = Router()

  router.get('/status', (_req, res) => {
    res.json(aiStatus())
  })

  router.post('/explain', async (req, res) => {
    const question = requireString(req.body?.question, 'question', { max: 600 })
    const cardId = optionalString(req.body?.cardId, 'cardId', { max: 64 })

    let context = ''
    if (cardId) {
      const card = await db.prepare('SELECT front, back FROM cards WHERE id = ?').get(cardId)
      if (card) context = `Card front: ${card.front}\nCard back: ${card.back}\n\n`
    }

    try {
      const result = await generateAI({
        system: SYSTEM_PROMPT,
        prompt: `${context}Student question: ${question}`,
      })
      res.json(result)
    } catch (error) {
      if (error instanceof AiNotConfiguredError) throw new ApiError(503, error.message)
      throw new ApiError(502, `AI request failed: ${error.message}`)
    }
  })

  return router
}
