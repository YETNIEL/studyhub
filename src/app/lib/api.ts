/**
 * The only place the browser talks to the API.
 * Same-origin requests via the Vite proxy in dev, and the Express static
 * server in production. No API keys here: the AI key stays in server/.env.
 */

export interface Deck {
  id: string
  title: string
  description: string | null
  courseCode: string | null
  cardCount: number
  dueCount: number
  mastery: number
  createdAt: number
  updatedAt: number
}

export interface Card {
  id: string
  deckId: string
  front: string
  back: string
  tags: string[]
  ease: number
  intervalDays: number
  reps: number
  lapses: number
  dueAt: number
  lastReviewedAt: number | null
  createdAt: number
  mastery: number
  due: boolean
}

export interface Stats {
  cards: number
  due: number
  dueToday: number
  learned: number
  decks: number
  reviews: number
  streak: number
  longestStreak: number
  sessions: number
  accuracy: number | null
  minutes: number
  days: { date: string; reviews: number }[]
}

export interface SessionRecord {
  id: string
  deckId: string | null
  mode: 'flashcards' | 'quiz'
  score: number
  total: number
  correct: number
  accuracy: number
  bestStreak: number
  durationMs: number
  createdAt: number
  grade: string
}

export interface GpaCourse {
  id: string
  semesterId: string
  code: string
  title: string | null
  credits: number
  grade: string
  gradePoint: number | null
}

export interface GpaSemester {
  id: string
  name: string
  year: number
  term: string
  courses: GpaCourse[]
  gpa: number | null
  credits: number
  points: number
}

export interface GpaReport {
  semesters: GpaSemester[]
  cgpa: number | null
  credits: number
  points: number
  standing: { label: string; tone: string } | null
}

export interface QuizQuestion {
  cardId: string
  prompt: string
  answer: string
  options: string[]
  answerIndex: number
}

export interface GenerateInput {
  text: string
  mode: 'flashcards' | 'quiz'
  title?: string
  courseCode?: string
  count?: number
}

export interface AiStatus {
  configured: boolean
  model: string | null
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      ...init,
      headers: {
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
    })
  } catch {
    throw new ApiError(0, 'Cannot reach the StudyHub server. Your changes are saved and will sync when you are back online.')
  }

  if (response.status === 204) return undefined as T
  const text = await response.text()
  const data = text ? safeJson(text) : null

  if (!response.ok) {
    const payload = data as { error?: unknown } | null
    const message = typeof payload?.error === 'string' && payload.error ? payload.error : `Request failed (${response.status})`
    throw new ApiError(response.status, message)
  }
  return data as T
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

const post = <T>(path: string, body: unknown) => request<T>(path, { method: 'POST', body: JSON.stringify(body) })
const patch = <T>(path: string, body: unknown) => request<T>(path, { method: 'PATCH', body: JSON.stringify(body) })

export const api = {
  aiStatus: () => request<AiStatus>('/api/ai/status'),

  decks: {
    list: () => request<{ decks: Deck[] }>('/api/decks'),
    get: (id: string) => request<{ deck: Deck; cards: Card[] }>(`/api/decks/${id}`),
    create: (body: { title: string; description?: string; courseCode?: string }) => post<{ deck: Deck }>('/api/decks', body),
    remove: (id: string) => request<void>(`/api/decks/${id}`, { method: 'DELETE' }),
  },

  cards: {
    create: (deckId: string, body: { front: string; back: string; tags?: string[] }) =>
      post<{ card: Card }>(`/api/decks/${deckId}/cards`, body),
    remove: (id: string) => request<void>(`/api/cards/${id}`, { method: 'DELETE' }),
  },

  study: {
    queue: (deckId?: string, limit = 30) =>
      request<{ cards: Card[]; now: number }>(`/api/study/queue?limit=${limit}${deckId ? `&deckId=${encodeURIComponent(deckId)}` : ''}`),
    review: (body: { cardId: string; rating: number; durationMs: number }) =>
      post<{ card: Card; scheduled: { ease: number; intervalDays: number; reps: number; lapses: number; dueAt: number } }>(
        '/api/study/review',
        body,
      ),
  },

  quiz: {
    build: (deckId?: string, count = 8) =>
      request<{ questions: QuizQuestion[]; seed: number; available: number }>(
        `/api/quiz?count=${count}${deckId ? `&deckId=${encodeURIComponent(deckId)}` : ''}`,
      ),
  },

  sessions: {
    record: (body: { deckId?: string | null; mode: 'flashcards' | 'quiz'; durationMs: number; answers: { correct: boolean; elapsedMs: number }[] }) =>
      post<{ session: SessionRecord }>('/api/sessions', body),
  },

  stats: () => request<Stats>('/api/stats'),

  gpa: {
    report: () => request<GpaReport>('/api/gpa'),
    addSemester: (body: { name: string; year: number; term: string }) => post<GpaReport>('/api/gpa/semesters', body),
    removeSemester: (id: string) => request<void>(`/api/gpa/semesters/${id}`, { method: 'DELETE' }),
    addCourse: (body: { semesterId: string; code: string; title?: string; credits: number; grade: string }) =>
      post<GpaReport>('/api/gpa/courses', body),
    updateCourse: (id: string, body: { code?: string; title?: string; credits?: number; grade?: string }) =>
      patch<GpaReport>(`/api/gpa/courses/${id}`, body),
    removeCourse: (id: string) => request<void>(`/api/gpa/courses/${id}`, { method: 'DELETE' }),
  },

  ai: {
    explain: (body: { question: string; cardId?: string }) => post<{ text: string; model: string }>('/api/ai/explain', body),
  },

  generate: {
    fromText: (body: GenerateInput) => post<{ deck: Deck; cards: Card[] }>('/api/generate', body),
  },
}
