import { describe, expect, it } from 'vitest'
import { DAY_MS, RATING, RELEARN_MINUTES, isDue, masteryOf, newCardState, scheduleReview } from '../shared/srs.js'

const NOW = new Date('2026-12-08T09:00:00').getTime()

describe('newCardState', () => {
  it('starts due immediately with a 2.5 ease', () => {
    const state = newCardState(NOW)
    expect(state).toEqual({ ease: 2.5, intervalDays: 0, reps: 0, lapses: 0, dueAt: NOW })
    expect(isDue(state, NOW)).toBe(true)
  })
})

describe('scheduleReview', () => {
  it('schedules a new card one day out when answered "good"', () => {
    const next = scheduleReview(newCardState(NOW), RATING.good, NOW)
    expect(next.reps).toBe(1)
    expect(next.intervalDays).toBe(1)
    expect(next.dueAt).toBe(NOW + DAY_MS)
    expect(next.ease).toBe(2.5)
  })

  it('schedules a new card three days out when answered "easy" and raises ease', () => {
    const next = scheduleReview(newCardState(NOW), RATING.easy, NOW)
    expect(next.intervalDays).toBe(3)
    expect(next.ease).toBeCloseTo(2.65, 5)
  })

  it('multiplies the interval by the ease on a mature card', () => {
    const mature = { ease: 2.5, intervalDays: 10, reps: 3, lapses: 0, dueAt: NOW }
    const next = scheduleReview(mature, RATING.good, NOW)
    expect(next.intervalDays).toBe(25)
    expect(next.dueAt).toBe(NOW + 25 * DAY_MS)
  })

  it('uses the relearning step for "again": 10 minutes, lapse recorded, reps reset', () => {
    const mature = { ease: 2.5, intervalDays: 10, reps: 4, lapses: 1, dueAt: NOW }
    const next = scheduleReview(mature, RATING.again, NOW)
    expect(next.reps).toBe(0)
    expect(next.lapses).toBe(2)
    expect(next.dueAt).toBe(NOW + RELEARN_MINUTES * 60 * 1000)
    expect(next.intervalDays).toBeLessThan(1)
  })

  it('never lets ease fall below 1.3', () => {
    let state = newCardState(NOW)
    for (let i = 0; i < 20; i += 1) state = scheduleReview(state, RATING.again, NOW)
    expect(state.ease).toBe(1.3)
  })

  it('caps the interval at one year', () => {
    const state = { ease: 3.0, intervalDays: 300, reps: 10, lapses: 0, dueAt: NOW }
    const next = scheduleReview(state, RATING.easy, NOW)
    expect(next.intervalDays).toBe(365)
  })

  it('grows a "hard" interval more slowly than "good"', () => {
    const state = { ease: 2.5, intervalDays: 10, reps: 3, lapses: 0, dueAt: NOW }
    expect(scheduleReview(state, RATING.hard, NOW).intervalDays).toBe(12)
    expect(scheduleReview(state, RATING.good, NOW).intervalDays).toBe(25)
  })

  it('rejects an unknown rating', () => {
    expect(() => scheduleReview(newCardState(NOW), 9, NOW)).toThrow(RangeError)
  })
})

describe('masteryOf', () => {
  it('is 0 for an unseen card and bounded by 1', () => {
    expect(masteryOf({ reps: 0, ease: 2.5, lapses: 0 })).toBe(0)
    const mastered = masteryOf({ reps: 9, ease: 3.2, lapses: 0 })
    expect(mastered).toBeGreaterThan(0.9)
    expect(mastered).toBeLessThanOrEqual(1)
  })

  it('drops with lapses', () => {
    const clean = masteryOf({ reps: 3, ease: 2.5, lapses: 0 })
    const reset = masteryOf({ reps: 3, ease: 2.5, lapses: 2 })
    expect(reset).toBeLessThan(clean)
  })
})
