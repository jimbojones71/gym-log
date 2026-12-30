import type { Exercise, Settings, Workout } from '../db/types'
import { isoDate } from './format'

const HEADER = ['date', 'routine', 'exercise', 'set number', 'weight', 'unit', 'reps', 'seconds', 'notes']

const cell = (value: string | number | null) => {
  const text = String(value ?? '')
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

/** The whole history, oldest first, one row per set. */
export function toCsv(
  workouts: Workout[],
  exercises: Map<string, Exercise>,
  unit: Settings['unit'],
): string {
  const rows = [...workouts]
    .sort((a, b) => a.startedAt - b.startedAt)
    .flatMap((workout) =>
      workout.entries.flatMap((entry) => {
        const exercise = exercises.get(entry.exerciseId)
        return entry.sets.map((set, i) => [
          isoDate(workout.startedAt),
          workout.routineName,
          exercise?.name ?? entry.name,
          i + 1,
          set.weight,
          unit,
          set.reps,
          set.seconds,
          exercise?.notes ?? '',
        ])
      }),
    )
  return [HEADER, ...rows].map((row) => row.map(cell).join(',') + '\r\n').join('')
}
