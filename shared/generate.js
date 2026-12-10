/**
 * File-to-cards helpers.
 *
 * The prompt that asks the model for cards, and the parser that turns its
 * answer back into clean `{ front, back }` pairs. Both are pure functions, so
 * the tests cover them without a network or a key.
 */

export const GENERATE_LIMITS = {
  /** Characters of uploaded text we send to the model at most. */
  source: 20_000,
  /** Cards kept from one answer. */
  cards: 40,
  front: 300,
  back: 1000,
}

const SYSTEM_PROMPT = `You turn study notes into flashcards for software engineering students at an Ethiopian university.
Answer with JSON only: an array of objects like [{"front": "...", "back": "..."}].
One fact per card. Keep the front a short question, the back a short answer.
Use $...$ for maths. Never invent facts that are not in the notes.`

/** The system message for a generate request. */
export function generateSystemPrompt() {
  return SYSTEM_PROMPT
}

/**
 * @param {{ text: string, count?: number, title?: string }} input
 * @returns {string} the user message
 */
export function buildGeneratePrompt({ text, count = 12, title } = {}) {
  const limit = clampCount(count)
  const heading = title ? `Topic: ${title}\n\n` : ''
  return `${heading}Make ${limit} flashcards from these notes. Keep the original wording where you can.\n\n<notes>\n${String(text ?? '').trim()}\n</notes>`
}

function clampCount(value) {
  const number = Math.round(Number(value))
  if (!Number.isFinite(number)) return 12
  return Math.max(1, Math.min(number, GENERATE_LIMITS.cards))
}

/** Text inside ```fences```, largest block first, plus the whole answer. */
function textBlocks(answer) {
  const source = String(answer ?? '')
  const fenced = [...source.matchAll(/```[a-z]*\s*([\s\S]*?)```/gi)].map((match) => match[1].trim())
  return [...fenced, source]
}

/** First JSON array or `{ cards: [...] }` object found in a string. */
function findJsonList(text) {
  const starts = [text.indexOf('['), text.indexOf('{')].filter((index) => index >= 0)
  if (starts.length === 0) return null
  const start = Math.min(...starts)
  const end = Math.max(text.lastIndexOf(']'), text.lastIndexOf('}'))
  if (end <= start) return null
  try {
    const value = JSON.parse(text.slice(start, end + 1))
    if (Array.isArray(value)) return value
    if (value && Array.isArray(value.cards)) return value.cards
  } catch {
    return null
  }
  return null
}

/** `Q: … / A: …`, `front | back` and numbered pairs, for answers that missed the JSON. */
function findPlainPairs(text) {
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean)
  const pairs = []
  for (let index = 0; index < lines.length; index += 1) {
    const question = lines[index].match(/^(?:q(?:uestion)?\s*[:.]\s*|\d+[.)]\s*)(.+)$/i)
    const answer = lines[index + 1]?.match(/^(?:a(?:nswer)?\s*[:.]\s*)(.+)$/i)
    if (question && answer) {
      pairs.push({ front: question[1], back: answer[1] })
      index += 1
      continue
    }
    const pipe = lines[index].match(/^(.+?)\s*(?:\||=>|->|::)\s*(.+)$/)
    if (pipe) pairs.push({ front: pipe[1], back: pipe[2] })
  }
  return pairs
}

function cleanCard(item) {
  if (!item || typeof item !== 'object') return null
  const front = typeof item.front === 'string' ? item.front.trim() : ''
  const back = typeof item.back === 'string' ? item.back.trim() : ''
  if (!front || !back) return null
  return {
    front: front.slice(0, GENERATE_LIMITS.front),
    back: back.slice(0, GENERATE_LIMITS.back),
  }
}

/**
 * Turn a model answer into cards: valid pairs only, no duplicates, capped.
 * @param {string} answer
 * @param {{ max?: number }} [options]
 * @returns {{ front: string, back: string }[]}
 */
export function parseGeneratedCards(answer, { max = 40 } = {}) {
  const limit = clampCount(max)
  const blocks = textBlocks(answer)

  let raw = null
  for (const block of blocks) {
    raw = findJsonList(block)
    if (raw) break
  }
  if (!raw) raw = findPlainPairs(blocks[0] ?? '')

  const cards = []
  const seen = new Set()
  for (const item of raw) {
    const card = cleanCard(item)
    if (!card) continue
    const key = card.front.toLowerCase().replace(/\s+/g, ' ')
    if (seen.has(key)) continue
    seen.add(key)
    cards.push(card)
    if (cards.length >= limit) break
  }
  return cards
}

/** A deck title from the first line of the notes, when the user gave none. */
export function titleFromText(text, fallback = 'Imported notes') {
  const line = String(text ?? '')
    .split('\n')
    .map((value) => value.trim())
    .find(Boolean)
  if (!line) return fallback
  const cleaned = line.replace(/^#+\s*/, '')
  if (cleaned.length <= 60) return cleaned || fallback
  const cut = cleaned.slice(0, 60)
  const space = cut.lastIndexOf(' ')
  return `${(space > 30 ? cut.slice(0, space) : cut).trim()}…`
}
