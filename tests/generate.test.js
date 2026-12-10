/**
 * Card generation from uploaded notes. These tests only cover the pure parser;
 * the network call lives in server/routes/generate.js.
 */
import { describe, expect, it } from 'vitest'
import { GENERATE_LIMITS, buildGeneratePrompt, parseGeneratedCards, titleFromText } from '../shared/generate.js'

describe('parseGeneratedCards', () => {
  it('reads a plain JSON array', () => {
    const cards = parseGeneratedCards('[{"front":"What is a stack?","back":"LIFO list"}]')
    expect(cards).toEqual([{ front: 'What is a stack?', back: 'LIFO list' }])
  })

  it('reads JSON inside a fenced block with chatter around it', () => {
    const answer = 'Here you go:\n```json\n[{"front":"O(n)?","back":"linear"}]\n```\nGood luck!'
    expect(parseGeneratedCards(answer)).toEqual([{ front: 'O(n)?', back: 'linear' }])
  })

  it('accepts an object with a cards array', () => {
    const answer = '{"cards":[{"front":"a","back":"b"},{"front":"c","back":"d"}]}'
    expect(parseGeneratedCards(answer)).toHaveLength(2)
  })

  it('drops empty cards and duplicates, keeping the first', () => {
    const answer = JSON.stringify([
      { front: 'SQL', back: 'query language' },
      { front: ' sql ', back: 'duplicate' },
      { front: '', back: 'no front' },
      { front: 'no back' },
    ])
    expect(parseGeneratedCards(answer)).toEqual([{ front: 'SQL', back: 'query language' }])
  })

  it('caps the number of cards', () => {
    const list = Array.from({ length: 20 }, (_, index) => ({ front: `q${index}`, back: `a${index}` }))
    expect(parseGeneratedCards(JSON.stringify(list), { max: 5 })).toHaveLength(5)
  })

  it('trims very long sides', () => {
    const long = 'x'.repeat(GENERATE_LIMITS.back + 500)
    const [card] = parseGeneratedCards(JSON.stringify([{ front: long, back: long }]))
    expect(card.front).toHaveLength(GENERATE_LIMITS.front)
    expect(card.back).toHaveLength(GENERATE_LIMITS.back)
  })

  it('falls back to Q/A lines when the answer is not JSON', () => {
    const answer = 'Q: What is a deadlock?\nA: Two processes waiting forever.\nQ: What is a page fault?\nA: A missing page.'
    expect(parseGeneratedCards(answer)).toEqual([
      { front: 'What is a deadlock?', back: 'Two processes waiting forever.' },
      { front: 'What is a page fault?', back: 'A missing page.' },
    ])
  })

  it('falls back to pipe-separated lines', () => {
    expect(parseGeneratedCards('Heap | tree with a max root')).toEqual([{ front: 'Heap', back: 'tree with a max root' }])
  })

  it('returns an empty list for unusable answers', () => {
    expect(parseGeneratedCards('I cannot help with that.')).toEqual([])
    expect(parseGeneratedCards('')).toEqual([])
  })
})

describe('buildGeneratePrompt', () => {
  it('includes the count, the topic and the notes', () => {
    const prompt = buildGeneratePrompt({ text: 'Deadlock needs four conditions.', count: 7, title: 'OS' })
    expect(prompt).toContain('Make 7 flashcards')
    expect(prompt).toContain('Topic: OS')
    expect(prompt).toContain('Deadlock needs four conditions.')
  })

  it('clamps out-of-range counts', () => {
    expect(buildGeneratePrompt({ text: 'x', count: 0 })).toContain('Make 1 flashcards')
    expect(buildGeneratePrompt({ text: 'x', count: 999 })).toContain(`Make ${GENERATE_LIMITS.cards} flashcards`)
  })
})

describe('titleFromText', () => {
  it('uses the first non-empty line without markdown heading marks', () => {
    expect(titleFromText('\n\n# Operating Systems\nrest')).toBe('Operating Systems')
  })

  it('falls back when the text is empty', () => {
    expect(titleFromText('   ')).toBe('Imported notes')
  })
})
