import type { RestTimer } from '../db/types'

// Timers are stored as the moment they end, never as a counter, so they stay
// right however long the app was asleep, backgrounded or closed.

export const remainingMs = (endTime: number, now: number) => Math.max(0, endTime - now)

/** Whole seconds to show. Rounds up, so a 90s timer starts at 1:30 and 0:00 means finished. */
export const remainingSeconds = (endTime: number, now: number) =>
  Math.ceil(remainingMs(endTime, now) / 1000)

export const isOver = (endTime: number, now: number) => now >= endTime

export const startRest = (setId: string, seconds: number, now: number): RestTimer => ({
  setId,
  endTime: now + seconds * 1000,
  durationMs: seconds * 1000,
  alerted: false,
})

/**
 * The +30s and −30s buttons. Adding time to a rest that has finished starts
 * counting from now. Taking away more than is left ends the rest (null).
 */
export function adjustRest(rest: RestTimer, bySeconds: number, now: number): RestTimer | null {
  const endTime = Math.max(rest.endTime, now) + bySeconds * 1000
  if (isOver(endTime, now)) return null
  return {
    ...rest,
    endTime,
    durationMs: Math.max(rest.durationMs, endTime - now),
    alerted: false,
  }
}
