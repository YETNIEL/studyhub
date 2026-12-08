/**
 * One deck: its cards, adding cards, and the entry points into study, quiz and
 * the AI tutor.
 */
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { ArrowLeft, CircleHelp, Plus, Sparkles, Trash2 } from 'lucide-react'

import { api, type Card } from '../lib/api'
import { intervalLabel, relativeDays } from '../lib/format'
import { MathText } from '../components/MathText'
import { Badge, Button, Card as Panel, Dialog, EmptyState, Field, PageHeader, Skeleton, Textarea, useToast } from '../components/ui'

/** Small tutor dialog backed by POST /api/ai/explain. */
function TutorDialog({ card, onClose }: { card: Card | null; onClose: () => void }) {
  const [question, setQuestion] = useState('Explain this in simpler terms')
  const [answer, setAnswer] = useState<string | null>(null)

  const ask = useMutation({
    mutationFn: () => api.ai.explain({ cardId: card?.id, question }),
    onSuccess: (data) => setAnswer(data.text),
    onError: (error: Error) => setAnswer(`⚠️ ${error.message}`),
  })

  return (
    <Dialog
      open={Boolean(card)}
      onClose={() => {
        setAnswer(null)
        onClose()
      }}
      title="Ask the tutor"
      description={card ? card.front.slice(0, 90) : undefined}
      width={560}
      footer={
        <>
          <Button onClick={onClose}>Close</Button>
          <Button variant="primary" loading={ask.isPending} onClick={() => ask.mutate()}>
            <Sparkles /> Ask
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Your question">
          <Textarea value={question} onChange={(event) => setQuestion(event.target.value)} />
        </Field>
        {answer && (
          <div className="rounded-control bg-surface-2 p-3 text-[13.5px] leading-relaxed">
            <MathText text={answer} />
          </div>
        )}
        <p className="text-[12px] text-faint">The tutor needs a server-side AI key. Everything else works without one.</p>
      </div>
    </Dialog>
  )
}

export function DeckDetail() {
  const { id = '' } = useParams()
  const queryClient = useQueryClient()
  const toast = useToast()

  const [addOpen, setAddOpen] = useState(false)
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')
  const [tutorCard, setTutorCard] = useState<Card | null>(null)

  const deck = useQuery({ queryKey: ['deck', id], queryFn: () => api.decks.get(id), enabled: Boolean(id) })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['deck', id] })
    void queryClient.invalidateQueries({ queryKey: ['decks'] })
    void queryClient.invalidateQueries({ queryKey: ['stats'] })
  }

  const addCard = useMutation({
    mutationFn: () => api.cards.create(id, { front, back }),
    onSuccess: () => {
      invalidate()
      setFront('')
      setBack('')
      setAddOpen(false)
      toast('Card added')
    },
    onError: (error: Error) => toast(error.message, 'danger'),
  })

  const removeCard = useMutation({
    mutationFn: (cardId: string) => api.cards.remove(cardId),
    onSuccess: () => {
      invalidate()
      toast('Card deleted')
    },
    onError: (error: Error) => toast(error.message, 'danger'),
  })

  if (deck.isLoading) return <Skeleton className="h-64" />
  if (deck.error || !deck.data) return <EmptyState title="Deck not found" action={<Link to="/decks"><Button>Back to decks</Button></Link>} />

  const { deck: info, cards } = deck.data
  const dueCards = cards.filter((card) => card.due)

  return (
    <div className="space-y-5">
      <Link to="/decks" className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Decks
      </Link>

      <PageHeader
        title={info.title}
        subtitle={`${info.courseCode ?? 'General'} · ${cards.length} cards · ${dueCards.length} due`}
        actions={
          <>
            <Button onClick={() => setAddOpen(true)}>
              <Plus /> Add card
            </Button>
            <Link to={`/quiz?deckId=${info.id}`}>
              <Button>Quiz</Button>
            </Link>
            <Link to={`/study?deckId=${info.id}`}>
              <Button variant="primary">Study {dueCards.length > 0 ? `${dueCards.length} due` : ''}</Button>
            </Link>
          </>
        }
      />

      {info.description && <p className="text-[13.5px] text-muted">{info.description}</p>}

      {cards.length === 0 ? (
        <Panel>
          <EmptyState
            icon={<Plus />}
            title="This deck is empty"
            description="Add a card. Put maths between $ … $ to render it with KaTeX."
            action={
              <Button variant="primary" onClick={() => setAddOpen(true)}>
                Add the first card
              </Button>
            }
          />
        </Panel>
      ) : (
        <ul className="space-y-2">
          {cards.map((card) => (
            <li key={card.id}>
              <Panel className="p-4">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <MathText text={card.front} className="text-[14px] font-medium" />
                    <div className="mt-1.5 border-t border-dashed border-line pt-1.5">
                      <MathText text={card.back} className="text-[13.5px] text-muted" />
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11.5px] text-faint">
                      <Badge tone={card.due ? 'accent' : 'success'}>{card.due ? 'Due now' : `Next ${relativeDays(card.dueAt)}`}</Badge>
                      <span>{card.reps > 0 ? `interval ${intervalLabel(card.intervalDays)}` : 'new card'}</span>
                      <span>·</span>
                      <span>{Math.round(card.mastery * 100)}% mastered</span>
                      {card.tags.map((tag) => (
                        <span key={tag} className="rounded-[6px] bg-surface-2 px-1.5 py-0.5">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button variant="ghost" size="icon-sm" aria-label="Ask the tutor" onClick={() => setTutorCard(card)}>
                      <CircleHelp />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Delete card"
                      onClick={() => {
                        if (confirm('Delete this card?')) removeCard.mutate(card.id)
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>
              </Panel>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add a card"
        description="Maths inside $ … $ renders with KaTeX. $$ … $$ is display maths."
        width={560}
        footer={
          <>
            <Button onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={addCard.isPending} disabled={!front.trim() || !back.trim()} onClick={() => addCard.mutate()}>
              Add card
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Front (question)">
            <Textarea value={front} onChange={(event) => setFront(event.target.value)} placeholder="What is the time complexity of binary search?" />
          </Field>
          <Field label="Back (answer)">
            <Textarea value={back} onChange={(event) => setBack(event.target.value)} placeholder="$O(\log n)$" />
          </Field>
          {(front || back) && (
            <div className="rounded-control border border-line bg-surface-2 p-3 text-[13px]">
              <p className="mb-1 text-[11.5px] font-medium uppercase tracking-wide text-faint">Preview</p>
              <MathText text={front} className="font-medium" />
              <div className="mt-1.5 border-t border-dashed border-line pt-1.5 text-muted">
                <MathText text={back} />
              </div>
            </div>
          )}
        </div>
      </Dialog>

      <TutorDialog card={tutorCard} onClose={() => setTutorCard(null)} />
    </div>
  )
}
