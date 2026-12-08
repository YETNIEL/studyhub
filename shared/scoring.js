/**
 * Quiz scoring.
 *
 * One rule set, pure functions, no UI. The same code runs on the server when a
 * session is recorded so a tampered client cannot inflate a score.
 *
 * points = BASE
 *        + STREAK_BONUS * min(streak, STREAK_CAP)      (streak = previous correct answers)
 *        + time bonus: up to TIME_BONUS_MAX, linear in how fast the answer was
 *
 * A wrong answer scores 0 and resets the streak.
 */

export const BASE_POINTS = 100
export const STREAK_BONUS = 25
export const STREAK_CAP = 4
export const TIME_BONUS_MAX = 50
export const TIME_BONUS_WINDOW_MS = 15_000

/**
 * @param {{correct:boolean, streak:number, elapsedMs:number, limitMs?:number}} answer
 * @returns {{points:number, streak:number, timeBonus:number}}
 */
export function scoreAnswer({ correct, streak = 0, elapsedMs = 0, limitMs = TIME_BONUS_WINDOW_MS }) {
  if (!correct) return { points: 0, streak: 0, timeBonus: 0 }

  const previousStreak = Math.max(0, Math.floor(Number(streak) || 0))
  const window = Number(limitMs) > 0 ? Number(limitMs) : TIME_BONUS_WINDOW_MS
  const elapsed = Math.max(0, Math.min(window, Number(elapsedMs) || 0))
  const timeBonus = Math.round(TIME_BONUS_MAX * (1 - elapsed / window))
  const points = BASE_POINTS + STREAK_BONUS * Math.min(previousStreak, STREAK_CAP) + timeBonus

  return { points, streak: previousStreak + 1, timeBonus }
}

/**
 * Aggregate a finished quiz.
 * @param {{correct:boolean, elapsedMs:number}[]} answers
 * @returns {{score:number, correct:number, total:number, accuracy:number, bestStreak:number}}
 */
export function scoreSession(answers) {
  const list = Array.isArray(answers) ? answers : []
  let score = 0
  let correct = 0
  let streak = 0
  let bestStreak = 0

  for (const answer of list) {
    const result = scoreAnswer({ correct: Boolean(answer?.correct), streak, elapsedMs: answer?.elapsedMs })
    score += result.points
    streak = result.streak
    if (answer?.correct) correct += 1
    bestStreak = Math.max(bestStreak, streak)
  }

  return {
    score,
    correct,
    total: list.length,
    accuracy: list.length ? round2(correct / list.length) : 0,
    bestStreak,
  }
}

/** Letter grade for a quiz, from accuracy 0..1. */
export function gradeForAccuracy(accuracy) {
  if (!Number.isFinite(accuracy)) return 'F'
  if (accuracy >= 0.9) return 'A'
  if (accuracy >= 0.8) return 'B'
  if (accuracy >= 0.7) return 'C'
  if (accuracy >= 0.6) return 'D'
  return 'F'
}

function round2(value) {
  return Math.round(value * 100) / 100
}
