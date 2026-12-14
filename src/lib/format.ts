import type { StudentInfo } from '../api/types.ts'

/** The student's full name as the portal lists it: last name, first name, father's name. */
export function studentName(info: Pick<StudentInfo, 'last_name' | 'first_name' | 'father_name'>) {
  return [info.last_name, info.first_name, info.father_name].filter(Boolean).join(' ')
}

/** `start_date` / `startDate` -> `Start date`. */
export function humanize(key: string) {
  const words = key
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** Parses numbers the portal prints, including decimal commas. Returns null for blanks and text. */
export function toNumber(value: string | null | undefined) {
  if (value === null || value === undefined) return null
  const parsed = Number.parseFloat(value.replace('%', '').replace(',', '.').trim())
  return Number.isFinite(parsed) ? parsed : null
}

export function initials(name: string) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
  return letters.join('') || '?'
}

export function isUrl(value: string) {
  return /^https?:\/\//i.test(value)
}

/** A link the API passed on from teacher-written text that is safe to put in an href: web or mail addresses only. */
export function isSafeLink(value: string) {
  return /^(https?:\/\/|mailto:)/i.test(value.trim())
}

export type Tone = 'success' | 'info' | 'warning' | 'error' | 'default'

export function gradeTone(grade: string): Tone {
  const letter = grade.trim().toUpperCase().charAt(0)
  if (letter === 'A' || letter === 'B') return 'success'
  if (letter === 'C') return 'info'
  if (letter === 'D' || letter === 'E') return 'warning'
  if (letter === 'F') return 'error'
  return 'default'
}

/** Colour for a percentage where higher is better. */
export function percentTone(value: number | null): Tone {
  if (value === null) return 'default'
  if (value >= 70) return 'success'
  if (value >= 50) return 'warning'
  return 'error'
}

/** `20261026` or `2026-10-26` -> `26 October 2026`, in the given language. Anything else is returned as it came. */
export function formatDate(value: string | null | undefined, language: string) {
  const match = /^(\d{4})-?(\d{2})-?(\d{2})$/.exec((value ?? '').trim())
  if (!match) return value ?? ''
  const [, year, month, day] = match.map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCMonth() !== month - 1) return value ?? ''
  return new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : language, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date)
}

/** A moment as `11 Dec 2026, 14:05` (or the language's own order), on the browser's clock. */
export function formatDateTime(ms: number, language: string) {
  return new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : language, { dateStyle: 'medium', timeStyle: 'short' }).format(ms)
}
