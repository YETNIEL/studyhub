/**
 * Spaced-repetition session: show, reveal, rate. Each rating is sent as a
 * review; the next interval is previewed on the buttons using the same
 * scheduler the server uses (shared/srs.js).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { ArrowLeft, Check, CloudOff, RotateCcw } from 'lucide-react'

import { RATING, scheduleReview } from '../../../shared/srs.js'
import { api, type Card } from '../lib/api'
import { intervalLabel } from '../lib/format'
import { useOnline } from '../lib/offline'
import { sendSession, sendReview } from '../lib/writes'
import { MathText } from '../components/MathText'
import { Button, Card as Panel, EmptyState, ProgressBar, Skeleton, useToast } from '../components/ui'

const RATINGS = [
  { rating: RATING.again, label: 'Again', hint: 'forgot', className: 'border-danger/30 bg-danger-soft text-danger hover:bg-danger hover:text-white' },
  { rating: RATING.hard, label: 'Hard', hint: 'barely', className: 'border-warning/30 bg-warning-soft text-warning hover:bg-warning hover:text-white' },
  { rating: RATING.good, label: 'Good', hint: 'recalled', className: 'border-line-strong bg-surface text-fg hover:bg-surface-2' },
  { rating: RATING.easy, label: 'Easy', hint: 'instant', className: 'border-success/30 bg-success-soft text-success hover:bg-success hover:text-white' },
] as const

interface Result {
  rating: number
  correct: boolean
  elapsedMs: number
}

export function Study() {
  const [params] = useSearchParams()
  const deckId = params.get('deckId') ?? undefined
  const queryClient = useQueryClient()
  const toast = useToast()
  const online = useOnline()

  const queue = useQuery({ queryKey: ['study-queue', deckId ?? 'all'], queryFn: () => api.study.queue(deckId, 20) })

  const [cards, setCards] = useState<Card[] | null>(null)
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [results, setResults] = useState<Result[]>([])
  const [saving, setSaving] = useState(false)
  const [finished, setFinished] = useState(false)
  const shownAt = useRef(Date.now())
  const sessionStart = useRef(Date.now())

  // Freeze the queue when it arrives: ratings must not reshuffle the stack.
  useEffect(() => {
    if (queue.data && cards === null) setCards(queue.data.cards)
  }, [queue.data, cards])

  const card = cards && index < cards.length ? cards[index] : undefined
  const progress = cards && cards.length > 0 ? Math.min(1, index / cards.length) : 0

  const previews = useMemo(() => {
    if (!card) return null
    const state = { ease: card.ease, intervalDays: card.intervalDays, reps: card.reps, lapses: card.lapses, dueAt: card.dueAt }
    return RATINGS.map((entry) => intervalLabel(scheduleReview(state, entry.rating, Date.now()).intervalDays))
  }, [card])

  const rate = async (rating: number) => {
    if (!card) return
    const elapsedMs = Date.now() - shownAt.current
    const correct = rating > RATING.again
    setResults((current) => [...current, { rating, correct, elapsedMs }])
    try {
      await sendReview({ cardId: card.id, rating, durationMs: elapsedMs })
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not save that answer', 'danger')
    }

    if (index + 1 >= (cards?.length ?? 0)) {
      const answers = [...results, { rating, correct, elapsedMs }].map((result) => ({ correct: result.correct, elapsedMs: result.elapsedMs }))
      setSaving(true)
      try {
        await sendSession({
          deckId,
          mode: 'flashcards',
          durationMs: Date.now() - sessionStart.current,
          answers,
        })
      } catch {
        /* already surfaced by sendSession's queue */
      } finally {
        setSaving(false)
        setFinished(true)
        void queryClient.invalidateQueries({ queryKey: ['stats'] })
        void queryClient.invalidateQueries({ queryKey: ['decks'] })
      }
      return
    }

    setIndex((value) => value + 1)
    setRevealed(false)
    shownAt.current = Date.now()
  }

  // The keyboard listener reads `rate` through a ref, so the effect does not
  // have to re-subscribe on every render.
  const rateRef = useRef(rate)
  rateRef.current = rate

  // Space reveals, 1-4 rate. Keeps a session going without the mouse.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (finished || !card) return
      if (!revealed && (event.code === 'Space' || event.key === 'Enter')) {
        event.preventDefault()
        setRevealed(true)
        return
      }
      if (revealed && RATINGS.some((entry) => String(entry.rating) === event.key)) {
        void rateRef.current(Number(event.key))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [card, revealed, finished])

  if (queue.isLoading || cards === null) {
    return (
      <div className="mx-auto max-w-2xl space-y-3 p-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-64" />
      </div>
    )
  }

  if (cards.length === 0) {
    return (
      <div className="mx-auto max-w-xl p-4 pt-16">
        <Panel>
          <EmptyState
            icon={<Check />}
            title="Nothing due right now"
            description="Your cards are scheduled for later. Come back when they are due, or take a quiz instead."
            action={
              <Link to="/">
                <Button variant="primary">Back to Today</Button>
              </Link>
            }
          />
        </Panel>
      </div>
    )
  }

  if (finished) {
    const total = results.length
    const remembered = results.filter((result) => result.correct).length
    const again = total - remembered
    return (
      <div className="mx-auto max-w-xl space-y-4 p-4 pt-10">
        <Panel className="p-6 text-center">
          <p className="text-[12.5px] font-medium uppercase tracking-wide text-faint">Session complete</p>
          <p className="mt-2 text-[34px] font-semibold leading-none">{remembered}/{total}</p>
          <p className="mt-2 text-[13.5px] text-muted">
            {again === 0 ? 'Every card recalled. Those intervals just grew.' : `${again} ${again === 1 ? 'card' : 'cards'} went back into relearning.`}
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Link to="/">
              <Button variant="primary">Done</Button>
            </Link>
            <Link to={`/quiz${deckId ? `?deckId=${deckId}` : ''}`}>
              <Button>Quiz myself</Button>
            </Link>
          </div>
        </Panel>
        <p className="text-center text-[12px] text-faint">{online ? 'Saved to your history.' : 'Saved on this device; it will sync when you are online.'}</p>
      </div>
    )
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col p-4">
      <header className="flex items-center gap-3 py-2">
        <Link to={deckId ? `/decks/${deckId}` : '/'} aria-label="Exit session" className="grid size-10 place-items-center rounded-control text-muted hover:bg-surface-2 hover:text-fg">
          <ArrowLeft className="size-5" />
        </Link>
        <div className="flex-1">
          <div className="flex items-center justify-between text-[12px] text-faint">
            <span>
              Card {index + 1} of {cards.length}
            </span>
            {!online && (
              <span className="flex items-center gap-1 text-warning">
                <CloudOff className="size-3.5" /> saving offline
              </span>
            )}
          </div>
          <ProgressBar value={progress} className="mt-1.5" />
        </div>
      </header>

      <main className="flex flex-1 flex-col justify-center py-4">
        <Panel className="p-6 sm:p-8">
          <div className="min-h-[130px]">
            <MathText text={card?.front ?? ''} className="text-[18px] font-medium leading-relaxed" />
          </div>

          {revealed ? (
            <div className="mt-5 border-t border-line pt-5">
              <p className="mb-2 text-[11.5px] font-medium uppercase tracking-wide text-faint">Answer</p>
              <MathText text={card?.back ?? ''} className="text-[15px] leading-relaxed text-fg" />
            </div>
          ) : (
            <Button variant="primary" className="mt-5 w-full" onClick={() => setRevealed(true)}>
              Show answer <span className="ml-1 text-[11px] opacity-70">space</span>
            </Button>
          )}
        </Panel>

        {revealed && (
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {RATINGS.map((entry, position) => (
              <button
                key={entry.label}
                type="button"
                disabled={saving}
                onClick={() => void rate(entry.rating)}
                className={`flex h-16 flex-col items-center justify-center rounded-control border text-[13.5px] font-medium transition-colors disabled:opacity-50 ${entry.className}`}
              >
                <span>{entry.label}</span>
                <span className="text-[11px] opacity-70">{previews?.[position]}</span>
              </button>
            ))}
          </div>
        )}

        <p className="mt-3 flex items-center justify-center gap-1.5 text-[11.5px] text-faint">
          <RotateCcw className="size-3" /> Paper ratings 1–4 · space reveals
        </p>
      </main>
    </div>
  )
}
