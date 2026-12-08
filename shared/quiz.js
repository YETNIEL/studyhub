/**
 * Quiz building: turns a deck's cards into multiple-choice questions.
 *
 * Deterministic for a given seed, so the server can build a quiz and the same
 * order can be replayed; tests rely on that too.
 */

/** mulberry32 - tiny seeded PRNG, good enough for shuffling options. */
export function rng(seed) {
  let state = (Number(seed) || 1) >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Fisher-Yates shuffle on a copy. */
export function shuffle(items, random = Math.random) {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

/**
 * @param {{id:string, front:string, back:string}[]} cards
 * @param {{count?:number, seed?:number, options?:number}} [opts]
 * @returns {{cardId:string, prompt:string, answer:string, options:string[], answerIndex:number}[]}
 */
export function buildQuiz(cards, { count = 10, seed = 1, options = 4 } = {}) {
  const pool = (Array.isArray(cards) ? cards : []).filter((c) => c && c.front && c.back)
  if (pool.length < 2) return []

  const random = rng(seed)
  const wanted = Math.max(1, Math.min(Number(count) || 10, pool.length))
  const optionCount = Math.max(2, Math.min(Number(options) || 4, pool.length))
  const chosen = shuffle(pool, random).slice(0, wanted)

  return chosen.map((card) => {
    const distractors = [];
    const seen = new Set([card.back.trim().toLowerCase()])
    for (const other of shuffle(pool, random)) {
      if (distractors.length >= optionCount - 1) break
      const answer = String(other.back).trim()
      const key = answer.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      distractors.push(answer)
    }
    const answers = shuffle([card.back, ...distractors], random)
    return {
      cardId: card.id,
      prompt: card.front,
      answer: card.back,
      options: answers,
      answerIndex: answers.indexOf(card.back),
    }
  })
}
