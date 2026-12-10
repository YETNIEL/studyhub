/**
 * Import a file: read the text in the browser, let the AI turn it into cards,
 * then jump straight into study or quiz.
 *
 * Only plain-text formats are accepted (.txt, .md, .csv). A PDF is a binary
 * format; export it to text first. Nothing is sent anywhere except the notes
 * text, and only when the user presses a generate button.
 */
import { useState, type DragEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
import { FileUp, Info } from 'lucide-react'

import { api, type Card } from '../lib/api'
import { Button, Card as Panel, Field, Input, PageHeader, Select, Textarea, useToast } from '../components/ui'

/** Kept in step with GENERATE_LIMITS.source in shared/generate.js. */
const MAX_CHARS = 20_000
const MAX_FILE_BYTES = 400_000

const COUNTS = [6, 12, 20, 30]

export function Import() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()

  const [fileName, setFileName] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [title, setTitle] = useState('')
  const [count, setCount] = useState(12)
  const [dragging, setDragging] = useState(false)

  const ai = useQuery({ queryKey: ['ai'], queryFn: api.aiStatus })
  const aiReady = ai.data?.configured ?? false

  const generate = useMutation({
    mutationFn: (mode: 'flashcards' | 'quiz') =>
      api.generate.fromText({ text, mode, title: title.trim() || undefined, count }),
    onSuccess: (data: { deck: { id: string }; cards: Card[] }, mode) => {
      void queryClient.invalidateQueries({ queryKey: ['decks'] })
      void queryClient.invalidateQueries({ queryKey: ['stats'] })
      toast(`Made ${data.cards.length} cards`)
      navigate(mode === 'quiz' ? `/quiz?deckId=${data.deck.id}` : `/decks/${data.deck.id}`)
    },
    onError: (error: Error) => toast(error.message, 'danger'),
  })

  async function readFile(file: File) {
    if (file.size > MAX_FILE_BYTES) {
      toast('That file is too big. Use a file under 400 KB.', 'danger')
      return
    }
    const raw = await file.text()
    if (/[\u0000-\u0008\u000e-\u001f]/.test(raw.slice(0, 2000))) {
      toast('That file is not plain text. Export it to .txt or .md first.', 'danger')
      return
    }
    const cleaned = raw.replace(/\r\n/g, '\n').trim()
    if (cleaned.length < 60) {
      toast('That file has too little text to make cards from.', 'danger')
      return
    }
    setFileName(file.name)
    setText(cleaned.slice(0, MAX_CHARS))
    if (!title.trim()) setTitle(file.name.replace(/\.[^.]+$/, '').slice(0, 80))
    if (cleaned.length > MAX_CHARS) toast(`Only the first ${MAX_CHARS} characters are used`, 'danger')
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    const file = event.dataTransfer.files[0]
    if (file) void readFile(file)
  }

  const canGenerate = text.trim().length >= 60 && aiReady && !generate.isPending

  return (
    <div className="space-y-5">
      <PageHeader
        title="Import a file"
        subtitle="Turn lecture notes into flashcards or a quiz. Text files only: .txt, .md, .csv."
        actions={
          <Link to="/decks">
            <Button>Back to decks</Button>
          </Link>
        }
      />

      <Panel className="p-4 sm:p-5">
        <div
          onDragOver={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`flex flex-col items-center justify-center rounded-card border border-dashed px-4 py-8 text-center transition-colors ${
            dragging ? 'border-accent bg-accent-soft' : 'border-line-strong bg-surface-2'
          }`}
        >
          <FileUp className="size-6 text-muted" />
          <p className="mt-2 text-[14px] font-medium">{fileName ?? 'Drop a file here'}</p>
          <p className="mt-1 text-[12.5px] text-muted">or choose one from your device</p>
          <label className="mt-3 inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-control border border-line-strong bg-surface px-4 text-[13.5px] font-medium hover:bg-surface-2">
            Choose file
            <input
              type="file"
              accept=".txt,.md,.markdown,.csv,text/plain,text/markdown,text/csv"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void readFile(file)
              }}
            />
          </label>
        </div>

        <div className="mt-4 space-y-3">
          <Field label="Notes text" hint={`${text.length} / ${MAX_CHARS} characters. You can edit the text before generating.`}>
            <Textarea
              value={text}
              onChange={(event) => setText(event.target.value.slice(0, MAX_CHARS))}
              placeholder="Paste notes here, or load a file above."
              className="min-h-[180px] font-[450]"
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Deck title" hint="Optional. The first line of the notes is used when empty.">
              <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Operating Systems — Week 4" />
            </Field>
            <Field label="How many cards" hint="Fewer cards are better than too many.">
              <Select value={count} onChange={(event) => setCount(Number(event.target.value))}>
                {COUNTS.map((value) => (
                  <option key={value} value={value}>
                    {value} cards
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          {!aiReady && (
            <p className="flex items-start gap-2 rounded-control bg-warning-soft px-3 py-2.5 text-[12.5px] text-warning">
              <Info className="mt-0.5 size-4 shrink-0" />
              <span>
                This page needs the AI key. Add <code>AI_API_KEY</code> to <code>.env</code> on the server and restart.
                Everything else in StudyHub works without it.
              </span>
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" loading={generate.isPending} disabled={!canGenerate} onClick={() => generate.mutate('flashcards')}>
              <FileUp /> Make flashcards
            </Button>
            <Button loading={generate.isPending} disabled={!canGenerate} onClick={() => generate.mutate('quiz')}>
              Make a quiz
            </Button>
          </div>
          <p className="text-[12px] text-faint">
            Both buttons save a new deck. “Make a quiz” opens the quiz with those cards straight away.
          </p>
        </div>
      </Panel>
    </div>
  )
}
