/** Presentation helpers. Pure, no React. */

export function percent(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '–'
  return `${Math.round(value * 100)}%`
}

export function minutes(value: number | null | undefined): string {
  if (!value) return '0m'
  if (value < 60) return `${Math.round(value)}m`
  const hours = Math.floor(value / 60)
  return `${hours}h ${Math.round(value % 60)}m`
}

/** "in 3 days" / "now" / "2 days ago" from an epoch-ms gap. */
export function relativeDays(target: number, now = Date.now()): string {
  const diff = target - now
  const days = Math.round(diff / 86_400_000)
  if (days === 0) return 'today'
  if (days === 1) return 'tomorrow'
  if (days === -1) return 'yesterday'
  if (days > 1) return `in ${days} days`
  return `${Math.abs(days)} days ago`
}

/** Human wording for the next interval, e.g. "10 min", "1 day", "3 days". */
export function intervalLabel(days: number): string {
  if (!Number.isFinite(days) || days <= 0) return 'today'
  if (days < 1) return `${Math.max(1, Math.round(days * 24 * 60))} min`
  const rounded = Math.round(days * 10) / 10
  return `${rounded} ${rounded === 1 ? 'day' : 'days'}`
}

/** "1 day" / "3 days" without repeating the plural logic at every call site. */
export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`
}

export function weekday(dateKey: string): string {
  const date = new Date(`${dateKey}T12:00:00`)
  return date.toLocaleDateString(undefined, { weekday: 'short' })
}
