/**
 * Multiple-choice quiz. One question at a time, timed, scored by
 * shared/scoring.js (server-side too, when the session is recorded).
 */
import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { ArrowLeft, Check, CloudOff, X } from 'lucide-react'

import { gradeForAccuracy, scoreSession } from '../../../shared/scoring.js'
import { api } from '../lib/api'
import { useOnline } from '../lib/offline'
import { sendSession } from '../lib/writes'
import { MathText } from '../components/MathText'
import { Badge, Button, Card as Panel, EmptyState, ProgressBar, Skeleton, useToast } from '../components/ui'

interface Answer {
  correct: boolean
  elapsedMs: number
}

export function Quiz() {
  const [params] = useSearchParams()
  const deckId = params.get('deckId') ?? undefined
  const queryClient = useQueryClient()
  const toast = useToast()
  const online = useOnline()

  const quiz = useQuery({ queryKey: ['quiz', deckId ?? 'all'], queryFn: () => api.quiz.build(deckId, 8) })

  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [answers, setAnswers] = useState<Answer[]>([])
  const [elapsed, setElapsed] = useState(0)
  const [done, setDone] = useState(false)
  const [saving, setSaving] = useState(false)
  const startedAt = useRef(Date.now())
  const questionStart = useRef(Date.now())

  const question = quiz.data?.questions[index]
  const finished = done || (quiz.data ? index >= quiz.data.questions.length : false)

  // Per-question clock, stopped once an option is picked.
  useEffect(() => {
    if (selected !== null || finished) return
    setElapsed(0)
    const timer = window.setInterval(() => setElapsed(Date.now() - questionStart.current), 100)
    return () => window.clearInterval(timer)
  }, [index, selected, finished])

  const choose = (optionIndex: number) => {
    if (selected !== null || !question) return
    const elapsedMs = Date.now() - questionStart.current
    setSelected(optionIndex)
    setAnswers((current) => [...current, { correct: optionIndex === question.answerIndex, elapsedMs }])
  }

  const next = async () => {
    setSelected(null)
    questionStart.current = Date.now()
    if (!quiz.data) return
    const isLast = index + 1 >= quiz.data.questions.length
    if (!isLast) {
      setIndex((value) => value + 1)
      return
    }
    setSaving(true)
    try {
      await sendSession({ deckId, mode: 'quiz', durationMs: Date.now() - startedAt.current, answers })
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not save the session', 'danger')
    } finally {
      setSaving(false)
      setDone(true)
      void queryClient.invalidateQueries({ queryKey: ['stats'] })
      void queryClient.invalidateQueries({ queryKey: ['sessions'] })
    }
  }

  if (quiz.isLoading) {
    return (
      <div className="mx-auto max-w-2xl space-y-3 p-4 pt-10">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-72" />
      </div>
    )
  }

  if (!quiz.data || quiz.data.questions.length === 0) {
    return (
      <div className="mx-auto max-w-xl p-4 pt-16">
        <Panel>
          <EmptyState
            title="Not enough cards"
            description="A quiz needs at least two cards with answers. Add a few, then come back."
            action={
              <Link to={deckId ? `/decks/${deckId}` : '/decks'}>
                <Button variant="primary">Back to deck</Button>
              </Link>
            }
          />
        </Panel>
      </div>
    )
  }

  if (finished) {
    const summary = scoreSession(answers)
    const grade = gradeForAccuracy(summary.accuracy)
    return (
      <div className="mx-auto max-w-xl space-y-4 p-4 pt-10">
        <Panel className="p-6 text-center">
          <p className="text-[12.5px] font-medium uppercase tracking-wide text-faint">Quiz finished</p>
          <p className="mt-2 text-[34px] font-semibold leading-none">{summary.score} points</p>
          <p className="mt-2 text-[13.5px] text-muted">
            {summary.correct} of {summary.total} correct · {Math.round(summary.accuracy * 100)}% · best streak {summary.bestStreak}
          </p>
          <div className="mt-3 flex justify-center">
            <Badge tone={summary.accuracy >= 0.8 ? 'success' : summary.accuracy >= 0.6 ? 'warning' : 'danger'}>Grade {grade}</Badge>
          </div>
          <div className="mt-5 flex justify-center gap-2">
            <Link to="/">
              <Button variant="primary">Done</Button>
            </Link>
            <Link to={deckId ? `/decks/${deckId}` : '/decks'}>
              <Button>Back to deck</Button>
            </Link>
          </div>
        </Panel>
        <p className="text-center text-[12px] text-faint">
          {online ? 'Session recorded.' : 'Session saved on this device and will sync when you are online.'}
        </p>
      </div>
    )
  }

  if (!question) return null
  const answered = selected !== null
  const seconds = Math.floor(elapsed / 1000)

  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col p-4">
      <header className="flex items-center gap-3 py-2">
        <Link
          to={deckId ? `/decks/${deckId}` : '/'}
          aria-label="Exit quiz"
          className="grid size-10 place-items-center rounded-control text-muted hover:bg-surface-2 hover:text-fg"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <div className="flex-1">
          <div className="flex items-center justify-between text-[12px] text-faint">
            <span>
              Question {index + 1} of {quiz.data.questions.length}
            </span>
            <span className="flex items-center gap-2">
              {!online && (
                <span className="flex items-center gap-1 text-warning">
                  <CloudOff className="size-3.5" /> offline
                </span>
              )}
              {answered ? <span>answered</span> : <span>{seconds}s</span>}
            </span>
          </div>
          <ProgressBar value={(index + (answered ? 1 : 0)) / quiz.data.questions.length} className="mt-1.5" />
        </div>
      </header>

      <main className="flex flex-1 flex-col justify-center py-4">
        <Panel className="p-6">
          <MathText text={question.prompt} className="text-[16.5px] font-medium leading-relaxed" />
        </Panel>

        <ul className="mt-3 space-y-2">
          {question.options.map((option, optionIndex) => {
            const isCorrect = optionIndex === question.answerIndex
            const isChosen = optionIndex === selected
            const tone = !answered
              ? 'border-line bg-surface hover:border-line-strong hover:bg-surface-2'
              : isCorrect
                ? 'border-success bg-success-soft text-success'
                : isChosen
                  ? 'border-danger bg-danger-soft text-danger'
                  : 'border-line bg-surface opacity-60'
            return (
              <li key={`${option}-${optionIndex}`}>
                <button
                  type="button"
                  disabled={answered}
                  onClick={() => choose(optionIndex)}
                  className={`flex w-full items-start gap-2.5 rounded-control border p-3 text-left text-[13.5px] transition-colors ${tone}`}
                >
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-[6px] bg-black/5 text-[11px] font-semibold">
                    {answered && isCorrect ? <Check className="size-3.5" /> : answered && isChosen ? <X className="size-3.5" /> : String.fromCharCode(65 + optionIndex)}
                  </span>
                  <MathText text={option} className="flex-1" />
                </button>
              </li>
            )
          })}
        </ul>

        {answered && (
          <Button variant="primary" className="mt-3 w-full" loading={saving} onClick={() => void next()}>
            {index + 1 >= quiz.data.questions.length ? 'Finish quiz' : 'Next question'}
          </Button>
        )}
      </main>
    </div>
  )
}
