/**
 * First-boot sample content: four decks a software engineering student at an
 * Ethiopian university would actually revise. Runs only when the database has
 * no decks yet (SEED=false disables it).
 */
import { randomUUID } from 'node:crypto'

const DAY_MS = 24 * 60 * 60 * 1000

const DECKS = [
  {
    title: 'Data Structures & Algorithms',
    description: 'Core vocabulary and complexity for CoSc 201.',
    courseCode: 'CoSc 201',
    /** New cards are due now; a few are staged for later. */
    cards: [
      { front: 'What is the time complexity of binary search?', back: 'O(log n) — the search space halves each step.', tags: 'complexity' },
      { front: 'Stack vs queue: which one is LIFO?', back: 'A stack is LIFO (last in, first out); a queue is FIFO.', tags: 'structures' },
      { front: 'Average-case complexity of a hash table lookup?', back: 'O(1) with a good hash function and low load factor.', tags: 'complexity' },
      { front: 'What does a balanced binary search tree guarantee?', back: 'Height stays $O(\\log n)$, so search, insert and delete are $O(\\log n)$.' },
      { front: 'Why does merge sort use $O(n)$ extra space?', back: 'The merge step copies elements into an auxiliary array of size up to $n$.' },
      { front: 'What is amortised analysis?', back: 'Averaging the cost of an operation over a worst-case sequence, e.g. dynamic array push is $O(1)$ amortised.' },
    ],
  },
  {
    title: 'Discrete Mathematics',
    description: 'Logic, sets, induction and counting.',
    courseCode: 'Math 205',
    cards: [
      { front: 'State De Morgan’s law for sets.', back: '$\\overline{A \\cup B} = \\overline{A} \\cap \\overline{B}$' },
      { front: 'What does the pigeonhole principle say?', back: 'If $n$ items go into $m$ boxes and $n > m$, at least one box holds more than one item.' },
      { front: 'What are the two steps of a proof by induction?', back: 'Base case, then the inductive step: assume $P(k)$ and prove $P(k+1)$.' },
      { front: 'Is $p \\to q$ the same as $q \\to p$?', back: 'No. $p \\to q \\equiv \\lnot q \\to \\lnot p$ (contrapositive). Converse is not equivalent.' },
      { front: 'How many subsets does a set of size $n$ have?', back: '$2^n$.' },
    ],
  },
  {
    title: 'Operating Systems',
    description: 'Processes, scheduling, memory and deadlock.',
    courseCode: 'CoSc 311',
    cards: [
      { front: 'Process vs thread?', back: 'Threads share the process address space; processes have separate memory.' },
      { front: 'What are the four Coffman conditions for deadlock?', back: 'Mutual exclusion, hold and wait, no preemption, circular wait.' },
      { front: 'What does a TLB cache?', back: 'Recent virtual-to-physical page translations, avoiding a page-table walk.' },
      { front: 'What is thrashing?', back: 'Excessive page faults when the working set does not fit in RAM; CPU utilisation collapses.' },
      { front: 'Round robin scheduling: what is the quantum?', back: 'The fixed time slice each ready process gets before being preempted.' },
    ],
  },
  {
    title: 'Database Systems',
    description: 'Normalisation, transactions and indexes.',
    courseCode: 'CoSc 341',
    cards: [
      { front: 'What does ACID stand for?', back: 'Atomicity, Consistency, Isolation, Durability.' },
      { front: 'What problem does 3NF remove?', back: 'Transitive dependencies on non-key attributes, reducing update anomalies.' },
      { front: 'Clustered vs non-clustered index?', back: 'A clustered index defines the physical row order; a non-clustered index is a separate structure with pointers.' },
      { front: 'What is a foreign key?', back: 'A column whose values must exist in another table’s primary key (or be NULL).' },
      { front: 'Why use a transaction for a transfer between two accounts?', back: 'Both updates must commit together; atomicity prevents money disappearing on failure.' },
    ],
  },
]

/** Populate sample decks when the database is empty. */
export async function seedDatabase(db) {
  const existing = (await db.prepare('SELECT COUNT(*) AS n FROM decks').get()).n
  if (existing > 0) return false

  const now = Date.now()

  await db.transaction(async (tx) => {
    const txInsertDeck = tx.prepare(
      'INSERT INTO decks (id, title, description, course_code, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    )
    const txInsertCard = tx.prepare(
      `INSERT INTO cards (id, deck_id, front, back, tags, ease, interval_days, reps, lapses, due_at, created_at)
       VALUES (?, ?, ?, ?, ?, 2.5, 0, 0, 0, ?, ?)`,
    )
    for (let deckIndex = 0; deckIndex < DECKS.length; deckIndex += 1) {
      const deck = DECKS[deckIndex]
      const deckId = randomUUID()
      await txInsertDeck.run(deckId, deck.title, deck.description, deck.courseCode, now, now)
      for (let cardIndex = 0; cardIndex < deck.cards.length; cardIndex += 1) {
        const card = deck.cards[cardIndex]
        // Stagger due dates so the queue is not one giant wall of cards.
        const dueAt = deckIndex < 2 ? now - (deck.cards.length - cardIndex) * 60_000 : now + (cardIndex + 1) * DAY_MS
        await txInsertCard.run(randomUUID(), deckId, card.front, card.back, card.tags ?? null, dueAt, now)
      }
    }
  })

  return true
}
