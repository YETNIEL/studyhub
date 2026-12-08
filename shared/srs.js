/**
 * Spaced repetition scheduler (a trimmed SM-2).
 *
 * Pure functions only: no database, no clock of its own. `now` is always
 * injected so the behaviour is deterministic and testable.
 *
 * A card state is a plain object:
 *   { ease, intervalDays, reps, lapses, dueAt }
 */

/** Rating values stored in the `reviews` table. */
export const RATING = {
  again: 1,
  hard: 2,
  good: 3,
  easy: 4,
}

export const DAY_MS = 24 * 60 * 60 * 1000
const MINUTE_MS = 60 * 1000

const MIN_EASE = 1.3
const MAX_INTERVAL_DAYS = 365
/** A card answered "again" comes back in ten minutes. */
export const RELEARN_MINUTES = 10

/** State for a brand new card: due immediately. */
export function newCardState(now = Date.now()) {
  return { ease: 2.5, intervalDays: 0, reps: 0, lapses: 0, dueAt: now }
}

function clampEase(ease) {
  return Math.max(MIN_EASE, Math.round(ease * 100) / 100)
}

function roundDays(days) {
  return Math.min(MAX_INTERVAL_DAYS, Math.round(days * 100) / 100)
}

/**
 * Apply one answer to a card state.
 *
 * - again : lapse, ease down 0.2, relearn in 10 minutes
 * - hard  : ease down 0.15, interval grows slowly (x1.2, at least 1 day)
 * - good  : ease unchanged, interval x ease (1 day, then 3 days for new cards)
 * - easy  : ease up 0.15, interval x ease x 1.3 (3 days for a new card)
 *
 * @param {{ease:number, intervalDays:number, reps:number, lapses:number, dueAt:number}} state
 * @param {number} rating one of RATING
 * @param {number} now epoch milliseconds
 */
export function scheduleReview(state, rating, now = Date.now()) {
  if (!Object.values(RATING).includes(rating)) {
    throw new RangeError(`Unknown review rating: ${rating}`)
  }
  const current = {
    ease: Number.isFinite(state?.ease) ? state.ease : 2.5,
    intervalDays: Number.isFinite(state?.intervalDays) ? state.intervalDays : 0,
    reps: Number.isFinite(state?.reps) ? state.reps : 0,
    lapses: Number.isFinite(state?.lapses) ? state.lapses : 0,
    dueAt: Number.isFinite(state?.dueAt) ? state.dueAt : now,
  }

  if (rating === RATING.again) {
    return {
      ease: clampEase(current.ease - 0.2),
      intervalDays: RELEARN_MINUTES / (24 * 60),
      reps: 0,
      lapses: current.lapses + 1,
      dueAt: now + RELEARN_MINUTES * MINUTE_MS,
    }
  }

  const isNew = current.reps === 0 || current.intervalDays === 0
  let ease = current.ease
  let intervalDays

  if (rating === RATING.hard) {
    ease = clampEase(current.ease - 0.15)
    intervalDays = isNew ? 1 : Math.max(1, current.intervalDays * 1.2)
  } else if (rating === RATING.good) {
    intervalDays = isNew ? 1 : current.intervalDays * current.ease
  } else {
    ease = clampEase(current.ease + 0.15)
    intervalDays = isNew ? 3 : current.intervalDays * current.ease * 1.3
  }

  intervalDays = roundDays(intervalDays)

  return {
    ease,
    intervalDays,
    reps: current.reps + 1,
    lapses: current.lapses,
    dueAt: now + intervalDays * DAY_MS,
  }
}

/** True when the card is scheduled for now or earlier. */
export function isDue(state, now = Date.now()) {
  return Number.isFinite(state?.dueAt) ? state.dueAt <= now : true
}

/** Mastery 0..1 shown in the UI: reps and ease, with lapses counted against it. */
export function masteryOf(card) {
  const reps = Math.max(0, card?.reps ?? 0)
  const lapses = Math.max(0, card?.lapses ?? 0)
  const ease = Math.min(3.2, Math.max(1.3, card?.ease ?? 2.5))
  if (reps === 0) return 0
  const width = Math.min(1, reps / 5) * ((ease - 1.3) / (3.2 - 1.3))
  return Math.max(0, Math.min(1, width - Math.min(0.4, lapses * 0.1)))
}
