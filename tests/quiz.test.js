import { describe, expect, it } from 'vitest'
import { buildQuiz, rng, shuffle } from '../shared/quiz.js'

const cards = [
  { id: '1', front: 'What is a stack?', back: 'LIFO' },
  { id: '2', front: 'What is a queue?', back: 'FIFO' },
  { id: '3', front: 'Big-O of binary search?', back: 'O(log n)' },
  { id: '4', front: 'Big-O of bubble sort?', back: 'O(n^2)' },
  { id: '5', front: 'What is a hash table?', back: 'Key-value store' },
]

describe('shuffle', () => {
  it('keeps every item and does not mutate the input', () => {
    const input = [1, 2, 3, 4, 5]
    const out = shuffle(input, rng(7))
    expect(out).toHaveLength(5)
    expect([...out].sort()).toEqual([1, 2, 3, 4, 5])
    expect(input).toEqual([1, 2, 3, 4, 5])
  })
})

describe('buildQuiz', () => {
  it('is deterministic for a seed', () => {
    expect(buildQuiz(cards, { count: 3, seed: 42 })).toEqual(buildQuiz(cards, { count: 3, seed: 42 }))
  })

  it('marks exactly one correct option per question', () => {
    const quiz = buildQuiz(cards, { count: 5, seed: 3 })
    expect(quiz).toHaveLength(5)
    for (const question of quiz) {
      expect(question.options[question.answerIndex]).toBe(question.answer)
      expect(question.options.filter((option) => option === question.answer)).toHaveLength(1)
    }
  })

  it('does not repeat options within a question', () => {
    for (const question of buildQuiz(cards, { count: 5, seed: 11 })) {
      expect(new Set(question.options).size).toBe(question.options.length)
    }
  })

  it('needs at least two cards', () => {
    expect(buildQuiz([{ id: '1', front: 'a', back: 'b' }])).toEqual([])
  })

  it('never asks more questions than there are cards', () => {
    expect(buildQuiz(cards, { count: 50 }).length).toBe(cards.length)
  })
})
