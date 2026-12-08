/**
 * Session-critical writes (a flashcard answer, a finished quiz).
 *
 * If the network is down - or the request never leaves the device - the write
 * goes into the offline outbox and is replayed when the connection returns.
 * `queued: true` tells the UI it was stored locally instead of on the server.
 */
import { ApiError, api, isOffline } from './api'
import { enqueueWrite } from './offline'

export interface ReviewBody {
  cardId: string
  rating: number
  durationMs: number
}

export interface SessionBody {
  deckId?: string | null
  mode: 'flashcards' | 'quiz'
  durationMs: number
  answers: { correct: boolean; elapsedMs: number }[]
}

export async function sendReview(body: ReviewBody): Promise<{ queued: boolean }> {
  if (isOffline()) {
    enqueueWrite('/api/study/review', body)
    return { queued: true }
  }
  try {
    await api.study.review(body)
    return { queued: false }
  } catch (error) {
    if (error instanceof ApiError && error.status === 0) {
      enqueueWrite('/api/study/review', body)
      return { queued: true }
    }
    throw error
  }
}

export async function sendSession(body: SessionBody): Promise<{ queued: boolean }> {
  if (isOffline()) {
    enqueueWrite('/api/sessions', body)
    return { queued: true }
  }
  try {
    await api.sessions.record(body)
    return { queued: false }
  } catch (error) {
    if (error instanceof ApiError && error.status === 0) {
      enqueueWrite('/api/sessions', body)
      return { queued: true }
    }
    throw error
  }
}
