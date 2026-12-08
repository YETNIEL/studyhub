/**
 * "Today" - what is due, how the week is going, and a way into a session.
 */
import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ArrowRight, BookOpen, Flame, GraduationCap, Target, Timer } from 'lucide-react'

import { api } from '../lib/api'
import { minutes, percent, plural, weekday } from '../lib/format'
import { Badge, Button, Card, EmptyState, PageHeader, ProgressBar, Skeleton } from '../components/ui'

function StatTile({ icon, label, value, hint }: { icon: ReactNode; label: string; value: string; hint?: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2 text-[12.5px] font-medium text-muted">
        <span className="grid size-6 place-items-center rounded-[8px] bg-surface-2 text-muted [&_svg]:size-3.5">{icon}</span>
        {label}
      </div>
      <p className="mt-2 text-[24px] font-semibold leading-none tracking-[-0.02em]">{value}</p>
      {hint && <p className="mt-1 text-[12px] text-faint">{hint}</p>}
    </Card>
  )
}

export function Dashboard() {
  const stats = useQuery({ queryKey: ['stats'], queryFn: api.stats })
  const decks = useQuery({ queryKey: ['decks'], queryFn: api.decks.list })
  const gpa = useQuery({ queryKey: ['gpa'], queryFn: api.gpa.report })

  const data = stats.data
  const dueDecks = (decks.data?.decks ?? []).filter((deck) => deck.dueCount > 0)
  const maxDay = Math.max(1, ...(data?.days ?? []).map((day) => day.reviews))

  return (
    <div className="space-y-5">
      <PageHeader title="Today" subtitle="Short sessions beat long ones. Clear what is due, then stop." />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <Badge tone={data?.due ? 'accent' : 'success'}>{data?.due ? 'Cards waiting' : 'All caught up'}</Badge>
            <p className="mt-3 text-[28px] font-semibold leading-none tracking-[-0.03em]">
              {data ? data.due : '–'} <span className="text-[16px] font-medium text-muted">cards due now</span>
            </p>
            <p className="mt-2 text-[13.5px] text-muted">
              {data ? `${data.cards} cards in ${data.decks} decks · ${percent(data.accuracy)} quiz accuracy` : 'Loading your decks…'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/study">
              <Button variant="primary">
                Start studying <ArrowRight />
              </Button>
            </Link>
            <Link to="/quiz">
              <Button>Take a quiz</Button>
            </Link>
          </div>
        </div>
        {data && (
          <div className="border-t border-line px-5 py-3 sm:px-6">
            <ProgressBar value={data.cards ? data.learned / data.cards : 0} />
            <p className="mt-2 text-[12px] text-faint">
              {data.learned} of {data.cards} cards are in long-term rotation
            </p>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.isLoading ? (
          Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-[92px]" />)
        ) : (
          <>
            <StatTile icon={<Flame />} label="Streak" value={`${data?.streak ?? 0}d`} hint={`Longest ${plural(data?.longestStreak ?? 0, 'day')}`} />
            <StatTile icon={<Target />} label="Reviews" value={String(data?.reviews ?? 0)} hint="All time" />
            <StatTile icon={<GraduationCap />} label="CGPA" value={gpa.data?.cgpa ? gpa.data.cgpa.toFixed(2) : '–'} hint={gpa.data?.standing?.label ?? 'Add courses'} />
            <StatTile icon={<Timer />} label="Studied" value={minutes(data?.minutes)} hint="Total quiz time" />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card className="min-w-0 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">Due by deck</h2>
            <Link to="/decks" className="text-[12.5px] font-medium text-accent hover:underline">
              All decks
            </Link>
          </div>

          {decks.isLoading && <Skeleton className="mt-4 h-20" />}

          {!decks.isLoading && dueDecks.length === 0 && (
            <EmptyState
              icon={<BookOpen />}
              title="Nothing due"
              description="Every card is scheduled for later. Add a deck, or take a quiz to keep the streak alive."
              action={
                <Link to="/decks">
                  <Button>Browse decks</Button>
                </Link>
              }
            />
          )}

          <ul className="mt-3 divide-y divide-line">
            {dueDecks.map((deck) => (
              <li key={deck.id} className="flex min-w-0 items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <Link to={`/decks/${deck.id}`} className="block truncate text-[14px] font-medium hover:underline">
                    {deck.title}
                  </Link>
                  <p className="mt-0.5 text-[12px] text-faint">
                    {deck.courseCode ?? 'General'} · {deck.cardCount} cards · {percent(deck.mastery)} mastered
                  </p>
                </div>
                <Badge tone="accent">{deck.dueCount} due</Badge>
                <Link to={`/study?deckId=${deck.id}`} className="shrink-0">
                  <Button size="sm">Study</Button>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="min-w-0 p-5">
          <h2 className="text-[15px] font-semibold">Last 14 days</h2>
          <p className="mt-0.5 text-[12px] text-faint">Reviews per day</p>
          <div className="mt-4 flex h-24 items-end gap-1">
            {(data?.days ?? []).map((day) => (
              <div key={day.date} className="group flex flex-1 flex-col items-center gap-1" title={`${day.reviews} reviews on ${day.date}`}>
                <div
                  className={`w-full rounded-[4px] ${day.reviews > 0 ? 'bg-accent/80' : 'bg-raised'}`}
                  style={{ height: `${Math.max(6, (day.reviews / maxDay) * 84)}px` }}
                />
                <span className="text-[9.5px] text-faint">{weekday(day.date)[0]}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  )
}
