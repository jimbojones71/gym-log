import type { ExerciseType, SetValues } from '../db/types'

export const TYPE_LABELS: Record<ExerciseType, string> = {
  weight: 'Weight × reps',
  bodyweight: 'Bodyweight reps',
  hold: 'Timed hold',
}

/** A set in one short line: "60 × 8", "60 kg × 8", "BW × 8", "+10 × 8" or "30s". */
export function formatSet(set: SetValues, type: ExerciseType, unit?: string): string {
  if (type === 'hold') return `${set.seconds ?? '–'}s`
  const reps = set.reps ?? '–'
  if (type === 'bodyweight' && !set.weight) return `BW × ${reps}`
  const weight = `${type === 'bodyweight' ? '+' : ''}${set.weight ?? '–'}`
  return `${weight}${unit ? ` ${unit}` : ''} × ${reps}`
}

/** 95 -> "1:35". */
export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

const dateFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})
const dateWithYearFormat = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

/** "Tue, 30 Dec", or "30 Dec 2025" for other years. */
export function formatDate(time: number, now = Date.now()): string {
  const sameYear = new Date(time).getFullYear() === new Date(now).getFullYear()
  return (sameYear ? dateFormat : dateWithYearFormat).format(time)
}

/** Calendar days between two moments, in local time. */
export function daysBetween(from: number, to: number): number {
  const midnight = (time: number) => new Date(time).setHours(0, 0, 0, 0)
  // Rounding absorbs the 23- and 25-hour days around clock changes.
  return Math.round((midnight(to) - midnight(from)) / 86_400_000)
}

export function formatDaysAgo(time: number, now = Date.now()): string {
  const days = daysBetween(time, now)
  if (days <= 0) return 'today'
  return days === 1 ? 'yesterday' : `${days} days ago`
}

/** Local date as 2026-12-30, for exports and file names. */
export function isoDate(time: number): string {
  const d = new Date(time)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`
