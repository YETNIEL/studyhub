/**
 * /api/stats - the numbers on the dashboard.
 * Streaks are computed from review and session timestamps (shared/streak.js).
 */
import { Router } from 'express'
import { computeStreak, dateKey, longestStreak } from '../../shared/streak.js'

const DAY_MS = 24 * 60 * 60 * 1000

export function statsRouter(db) {
  const router = Router()

  router.get('/', async (_req, res) => {
    const now = Date.now()
    const startOfToday = new Date(now)
    startOfToday.setHours(0, 0, 0, 0)

    const count = async (sql, ...params) => (await db.prepare(sql).get(...params)).n

    const cards = await count('SELECT COUNT(*) AS n FROM cards')
    const due = await count('SELECT COUNT(*) AS n FROM cards WHERE due_at <= ?', now)
    const dueToday = await count('SELECT COUNT(*) AS n FROM cards WHERE due_at < ?', startOfToday.getTime() + DAY_MS)
    const learned = await count('SELECT COUNT(*) AS n FROM cards WHERE reps >= 2')
    const decks = await count('SELECT COUNT(*) AS n FROM decks')

    const reviewedAt = (await db.prepare('SELECT reviewed_at FROM reviews').all()).map((row) => row.reviewed_at)
    const sessions = await db.prepare('SELECT score, accuracy, correct, total, duration_ms, created_at FROM sessions').all()
    const activityTimes = [...reviewedAt, ...sessions.map((row) => row.created_at)]

    const totalAnswered = sessions.reduce((sum, row) => sum + row.total, 0)
    const totalCorrect = sessions.reduce((sum, row) => sum + row.correct, 0)

    // Last 14 days for the activity heatmap.
    const byDay = new Map()
    for (const time of activityTimes) {
      const key = dateKey(time)
      byDay.set(key, (byDay.get(key) ?? 0) + 1)
    }
    const days = []
    for (let offset = 13; offset >= 0; offset -= 1) {
      const time = startOfToday.getTime() - offset * DAY_MS
      const key = dateKey(time)
      days.push({ date: key, reviews: byDay.get(key) ?? 0 })
    }

    res.json({
      cards,
      due,
      dueToday,
      learned,
      decks,
      reviews: reviewedAt.length,
      streak: computeStreak(activityTimes, now),
      longestStreak: longestStreak(activityTimes),
      sessions: sessions.length,
      accuracy: totalAnswered ? Math.round((totalCorrect / totalAnswered) * 100) / 100 : null,
      minutes: Math.round(sessions.reduce((sum, row) => sum + row.duration_ms, 0) / 60_000),
      days,
    })
  })

  return router
}
