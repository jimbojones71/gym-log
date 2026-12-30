import type { LastTime, Workout } from '../db/types'

/**
 * The sets from the most recent workout that included this exercise, in any
 * routine. Matches on id, so renaming an exercise keeps its history.
 */
export function lastTimeFor(exerciseId: string, workouts: Workout[]): LastTime | null {
  let latest: LastTime | null = null
  for (const workout of workouts) {
    if (latest && workout.startedAt <= latest.date) continue
    const sets = workout.entries.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets)
    if (sets.length) latest = { date: workout.startedAt, sets }
  }
  return latest
}
