import type { Link } from './types'

/** Odoo sends UTC dates as "2027-01-01 06:59:55", without a time zone. */
export function parseOdooDate(value: string): Date {
  return new Date(value.replace(' ', 'T') + 'Z')
}

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
export const formatDate = (value: string) => dateTime.format(parseOdooDate(value))

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
export function timeAgo(value: string, now = Date.now()): string {
  const minutes = Math.min(0, Math.round((parseOdooDate(value).getTime() - now) / 60_000))
  if (minutes > -1) return 'just now'
  if (minutes > -60) return relative.format(minutes, 'minute')
  if (minutes > -1440) return relative.format(Math.round(minutes / 60), 'hour')
  if (minutes > -43200) return relative.format(Math.round(minutes / 1440), 'day')
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(parseOdooDate(value))
}

export function formatDuration(hours: number): string {
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`
  if (hours < 48) return `${Math.round(hours)} h`
  return `${Math.round(hours / 24)} days`
}

export const linkName = (link: Link, fallback = 'Not set') => (link ? link[1] : fallback)

/** Message bodies are HTML. Only their text is shown, so no markup can run. */
export function htmlToText(html: string): string {
  const withBreaks = html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>\s*<p[^>]*>/gi, '\n')
  return new DOMParser().parseFromString(withBreaks, 'text/html').body.textContent?.trim() ?? ''
}
