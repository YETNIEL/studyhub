import { describe, expect, it } from 'vitest'
import { computeStreak, dateKey, longestStreak } from '../shared/streak.js'

const day = 24 * 60 * 60 * 1000
const today = new Date('2026-12-08T18:00:00').getTime()

describe('dateKey', () => {
  it('formats a local calendar day', () => {
    expect(dateKey(new Date('2026-12-08T23:30:00').getTime())).toBe('2026-12-08')
  })
})

describe('computeStreak', () => {
  it('is 0 with no activity', () => {
    expect(computeStreak([], today)).toBe(0)
  })

  it('counts today and the days before it', () => {
    expect(computeStreak([today, today - day, today - 2 * day], today)).toBe(3)
  })

  it('still counts a streak that ends yesterday', () => {
    expect(computeStreak([today - day, today - 2 * day], today)).toBe(2)
  })

  it('breaks when a day is missed', () => {
    expect(computeStreak([today, today - 3 * day], today)).toBe(1)
    expect(computeStreak([today - 2 * day], today)).toBe(0)
  })

  it('counts a day once however many reviews it holds', () => {
    expect(computeStreak([today, today - 1000, today - day], today)).toBe(2)
  })
})

describe('longestStreak', () => {
  it('finds the longest run', () => {
    const stamps = [today, today - day, today - 2 * day, today - 5 * day]
    expect(longestStreak(stamps)).toBe(3)
  })

  it('is 0 without activity', () => {
    expect(longestStreak([])).toBe(0)
  })
})
