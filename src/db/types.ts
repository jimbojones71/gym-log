// Every shape that is stored on the phone. If you change one of these in a way
// that old data doesn't fit, add a migration in schema.ts.

export type ExerciseType = 'weight' | 'bodyweight' | 'hold'

export interface Exercise {
  id: string
  name: string
  type: ExerciseType
  /** Shows an "each side" label. Still one log entry per set. */
  perSide: boolean
  weightStep: number
  /** Target for a timed hold that has never been logged. */
  holdSeconds: number
  notes: string
}

export interface RoutineItem {
  exerciseId: string
  sets: number
  /** Two neighbouring items with the same id form a superset. */
  supersetId: string | null
}

export interface Routine {
  id: string
  name: string
  order: number
  items: RoutineItem[]
}

export interface SetValues {
  /** For bodyweight exercises this is the added weight; null means none. */
  weight: number | null
  reps: number | null
  seconds: number | null
}

/**
 * What an exercise looked like when it was logged. The library entry wins if it
 * still exists, so renames show up in history; this is the fallback once the
 * exercise has been deleted.
 */
export interface LoggedExercise {
  exerciseId: string
  name: string
  type: ExerciseType
  perSide: boolean
}

export interface WorkoutEntry extends LoggedExercise {
  sets: SetValues[]
}

export interface Workout {
  id: string
  routineId: string | null
  routineName: string
  startedAt: number
  finishedAt: number
  entries: WorkoutEntry[]
}

export interface ActiveSet extends SetValues {
  id: string
  done: boolean
  /** True once the numbers were changed by hand, so nothing overwrites them. */
  edited: boolean
}

export interface LastTime {
  date: number
  sets: SetValues[]
}

export interface ActiveEntry extends LoggedExercise {
  id: string
  supersetId: string | null
  last: LastTime | null
  sets: ActiveSet[]
}

export interface SetPointer {
  entryId: string
  setId: string
}

export interface RestTimer {
  setId: string
  endTime: number
  durationMs: number
  /** The end has been dealt with: either it buzzed, or the app was in the background. */
  alerted: boolean
}

export interface HoldTimer extends SetPointer {
  durationMs: number
  /** Per-side holds count down once for each side. */
  side: 1 | 2
  /** null while waiting for the second side to start. */
  endTime: number | null
}

/** The workout in progress. There is at most one, stored under a fixed id. */
export interface ActiveWorkout {
  id: 'active'
  workoutId: string
  routineId: string | null
  routineName: string
  startedAt: number
  entries: ActiveEntry[]
  /** null when every set is done. */
  current: SetPointer | null
  rest: RestTimer | null
  hold: HoldTimer | null
}

export interface Settings {
  id: 'settings'
  unit: 'kg' | 'lbs'
  restSeconds: number
  sound: boolean
  lastBackupAt: number | null
}
