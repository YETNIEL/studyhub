/**
 * Deck library: browse, create and delete decks.
 */
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { BookOpen, FileUp, Plus, Trash2 } from 'lucide-react'

import { api } from '../lib/api'
import { percent } from '../lib/format'
import { Badge, Button, Card, Dialog, EmptyState, Field, Input, PageHeader, ProgressBar, Skeleton, Textarea, useToast } from '../components/ui'

export function Decks() {
  const queryClient = useQueryClient()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [courseCode, setCourseCode] = useState('')
  const [description, setDescription] = useState('')

  const decks = useQuery({ queryKey: ['decks'], queryFn: api.decks.list })

  const create = useMutation({
    mutationFn: () => api.decks.create({ title, courseCode: courseCode || undefined, description: description || undefined }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['decks'] })
      void queryClient.invalidateQueries({ queryKey: ['stats'] })
      setOpen(false)
      setTitle('')
      setCourseCode('')
      setDescription('')
      toast('Deck created')
    },
    onError: (error: Error) => toast(error.message, 'danger'),
  })

  const remove = useMutation({
    mutationFn: (id: string) => api.decks.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['decks'] })
      void queryClient.invalidateQueries({ queryKey: ['stats'] })
      toast('Deck deleted')
    },
    onError: (error: Error) => toast(error.message, 'danger'),
  })

  return (
    <div className="space-y-5">
      <PageHeader
        title="Decks"
        subtitle="One deck per course or topic. Cards can hold maths with $…$."
        actions={
          <>
            <Link to="/import">
              <Button>
                <FileUp /> Import file
              </Button>
            </Link>
            <Button variant="primary" onClick={() => setOpen(true)}>
              <Plus /> New deck
            </Button>
          </>
        }
      />

      {decks.isLoading && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      )}

      {decks.data && decks.data.decks.length === 0 && (
        <Card>
          <EmptyState
            icon={<BookOpen />}
            title="No decks yet"
            description="Create a deck for a course, then add the definitions, formulas and facts you need to recall."
            action={
              <Button variant="primary" onClick={() => setOpen(true)}>
                <Plus /> New deck
              </Button>
            }
          />
        </Card>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {decks.data?.decks.map((deck) => (
          <Card key={deck.id} className="group relative p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Badge tone="neutral">{deck.courseCode ?? 'General'}</Badge>
                <Link to={`/decks/${deck.id}`} className="mt-2 block truncate text-[15px] font-semibold hover:underline">
                  {deck.title}
                </Link>
                <p className="mt-1 line-clamp-2 min-h-[18px] text-[12.5px] text-muted">{deck.description ?? 'No description'}</p>
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Delete ${deck.title}`}
                onClick={() => {
                  if (confirm(`Delete "${deck.title}" and its ${deck.cardCount} cards?`)) remove.mutate(deck.id)
                }}
              >
                <Trash2 />
              </Button>
            </div>

            <div className="mt-3 flex items-center justify-between text-[12px] text-faint">
              <span>
                {deck.cardCount} cards · {percent(deck.mastery)} mastered
              </span>
              {deck.dueCount > 0 ? <Badge tone="accent">{deck.dueCount} due</Badge> : <Badge tone="success">Scheduled</Badge>}
            </div>
            <ProgressBar value={deck.mastery} className="mt-2" />
          </Card>
        ))}
      </div>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="New deck"
        description="A course code keeps the library tidy."
        footer={
          <>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={create.isPending} disabled={!title.trim()} onClick={() => create.mutate()}>
              Create deck
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Title">
            <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Data Structures & Algorithms" autoFocus />
          </Field>
          <Field label="Course code" hint="Optional, e.g. CoSc 201">
            <Input value={courseCode} onChange={(event) => setCourseCode(event.target.value)} placeholder="CoSc 201" />
          </Field>
          <Field label="Description" hint="Optional">
            <Textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What this deck covers" />
          </Field>
        </div>
      </Dialog>
    </div>
  )
}
