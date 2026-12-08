/**
 * Streaks and small date helpers, kept pure for testing.
 */

/** Local calendar date key, e.g. "2026-12-08". */
export function dateKey(value = Date.now()) {
  const date = new Date(value)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/**
 * Current streak in days from a list of activity timestamps.
 * A streak survives if the most recent activity was today or yesterday.
 *
 * @param {number[]} timestamps epoch ms, any order, duplicates allowed
 * @param {number} now
 * @returns {number}
 */
export function computeStreak(timestamps, now = Date.now()) {
  const days = new Set((timestamps ?? []).filter(Number.isFinite).map((t) => dateKey(t)))
  if (days.size === 0) return 0

  const dayMs = 24 * 60 * 60 * 1000
  const startOfToday = new Date(now)
  startOfToday.setHours(0, 0, 0, 0)

  let cursor = startOfToday.getTime()
  if (!days.has(dateKey(cursor))) {
    cursor -= dayMs
    if (!days.has(dateKey(cursor))) return 0
  }

  let streak = 0
  while (days.has(dateKey(cursor))) {
    streak += 1
    cursor -= dayMs
  }
  return streak
}

/** Longest run of consecutive active days. */
export function longestStreak(timestamps) {
  const days = [...new Set((timestamps ?? []).filter(Number.isFinite).map((t) => dateKey(t)))].sort()
  let best = 0
  let run = 0
  let previous = null
  const dayMs = 24 * 60 * 60 * 1000
  for (const day of days) {
    const time = new Date(`${day}T00:00:00`).getTime()
    run = previous !== null && time - previous === dayMs ? run + 1 : 1
    previous = time
    best = Math.max(best, run)
  }
  return best
}
