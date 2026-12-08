/**
 * Offline support for writes.
 *
 * Reads are handled by the service worker (public/sw.js). Writes that matter
 * to a student mid-session - a flashcard answer and a finished quiz - are
 * queued here when the network is down and replayed in order when it returns.
 */
import { useEffect, useState } from 'react'

const OUTBOX_KEY = 'studyhub.outbox.v1'

export interface PendingWrite {
  id: string
  path: string
  body: unknown
  at: number
}

/** Reactive navigator.onLine. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))

  useEffect(() => {
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])

  return online
}

export function readOutbox(): PendingWrite[] {
  try {
    const raw = localStorage.getItem(OUTBOX_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as PendingWrite[]) : []
  } catch {
    return []
  }
}

function writeOutbox(items: PendingWrite[]): void {
  try {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(items))
  } catch {
    // Storage full or disabled: the session still works, it just will not sync.
  }
}

export function enqueueWrite(path: string, body: unknown): void {
  const items = readOutbox()
  items.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, path, body, at: Date.now() })
  writeOutbox(items)
}

/**
 * Replay queued writes in order. Stops at the first failure so ordering is kept.
 * @returns how many writes were sent
 */
export async function flushOutbox(): Promise<number> {
  const items = readOutbox()
  if (items.length === 0) return 0

  const remaining = [...items]
  let sent = 0
  while (remaining.length > 0) {
    const next = remaining[0]
    try {
      const response = await fetch(next.path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next.body),
      })
      // 4xx means the write will never succeed; drop it instead of blocking the queue.
      if (!response.ok && response.status < 500) {
        remaining.shift()
        continue
      }
      if (!response.ok) break
      remaining.shift()
      sent += 1
      writeOutbox(remaining)
    } catch {
      break
    }
  }
  writeOutbox(remaining)
  return sent
}

/** Flush whenever the browser comes back online, and once on mount. */
export function useOutboxSync(onSynced?: (count: number) => void): number {
  const [pending, setPending] = useState(() => readOutbox().length)

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return
      const sent = await flushOutbox()
      if (cancelled) return
      setPending(readOutbox().length)
      if (sent > 0) onSynced?.(sent)
    }
    void run()
    window.addEventListener('online', run)
    const timer = window.setInterval(() => setPending(readOutbox().length), 5000)
    return () => {
      cancelled = true
      window.removeEventListener('online', run)
      window.clearInterval(timer)
    }
    // Runs once on mount: onSynced is a toast helper, and re-subscribing on its
    // identity changes would flush the outbox repeatedly.
  }, [])

  return pending
}
