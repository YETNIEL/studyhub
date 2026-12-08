import { describe, expect, it } from 'vitest'
import {
  BASE_POINTS,
  STREAK_BONUS,
  TIME_BONUS_MAX,
  TIME_BONUS_WINDOW_MS,
  gradeForAccuracy,
  scoreAnswer,
  scoreSession,
} from '../shared/scoring.js'

describe('scoreAnswer', () => {
  it('gives nothing for a wrong answer and resets the streak', () => {
    expect(scoreAnswer({ correct: false, streak: 3, elapsedMs: 100 })).toEqual({ points: 0, streak: 0, timeBonus: 0 })
  })

  it('awards the base plus a full time bonus for an instant answer', () => {
    const result = scoreAnswer({ correct: true, streak: 0, elapsedMs: 0 })
    expect(result.points).toBe(BASE_POINTS + TIME_BONUS_MAX)
    expect(result.streak).toBe(1)
  })

  it('awards no time bonus once the window is used up', () => {
    const result = scoreAnswer({ correct: true, streak: 0, elapsedMs: TIME_BONUS_WINDOW_MS })
    expect(result.points).toBe(BASE_POINTS)
  })

  it('is monotonic in speed', () => {
    const fast = scoreAnswer({ correct: true, streak: 0, elapsedMs: 1000 }).points
    const slow = scoreAnswer({ correct: true, streak: 0, elapsedMs: 9000 }).points
    expect(fast).toBeGreaterThan(slow)
  })

  it('adds a streak bonus capped at four prior correct answers', () => {
    expect(scoreAnswer({ correct: true, streak: 2, elapsedMs: 0 }).points).toBe(BASE_POINTS + 2 * STREAK_BONUS + TIME_BONUS_MAX)
    expect(scoreAnswer({ correct: true, streak: 10, elapsedMs: 0 }).points).toBe(BASE_POINTS + 4 * STREAK_BONUS + TIME_BONUS_MAX)
  })
})

describe('scoreSession', () => {
  it('aggregates score, accuracy and best streak', () => {
    const result = scoreSession([
      { correct: true, elapsedMs: 0 },
      { correct: true, elapsedMs: 0 },
      { correct: false, elapsedMs: 3000 },
      { correct: true, elapsedMs: 0 },
    ])
    expect(result.total).toBe(4)
    expect(result.correct).toBe(3)
    expect(result.accuracy).toBe(0.75)
    expect(result.bestStreak).toBe(2)
    expect(result.score).toBe(150 + 175 + 0 + 150)
  })

  it('handles an empty session', () => {
    expect(scoreSession([])).toEqual({ score: 0, correct: 0, total: 0, accuracy: 0, bestStreak: 0 })
  })

  it('handles missing input without throwing', () => {
    expect(scoreSession(undefined).score).toBe(0)
  })
})

describe('gradeForAccuracy', () => {
  it('maps accuracy to a letter', () => {
    expect(gradeForAccuracy(1)).toBe('A')
    expect(gradeForAccuracy(0.8)).toBe('B')
    expect(gradeForAccuracy(0.65)).toBe('D')
    expect(gradeForAccuracy(0.2)).toBe('F')
    expect(gradeForAccuracy(undefined)).toBe('F')
  })
})
