import type {
  ActiveEntry,
  ActiveSet,
  ActiveWorkout,
  Exercise,
  LastTime,
  LoggedExercise,
  Routine,
  SetPointer,
  SetValues,
  Workout,
} from '../db/types'
import { lastTimeFor } from './lastTime'
import { isOver, remainingMs, startRest } from './timer'

// The rules for a workout in progress. These functions change the workout they
// are given and touch nothing else; db/activeWorkout.ts runs them inside a
// transaction and saves the result.

/** Reps shown for an exercise that has never been logged. */
export const DEFAULT_REPS = 10

const newId = () => crypto.randomUUID()

function startingValues(exercise: Exercise, last: LastTime | null, index: number): SetValues {
  const before = last?.sets[index] ?? last?.sets.at(-1)
  if (exercise.type === 'hold') {
    return { weight: null, reps: null, seconds: before?.seconds ?? exercise.holdSeconds }
  }
  return { weight: before?.weight ?? null, reps: before?.reps ?? DEFAULT_REPS, seconds: null }
}

const toActiveSet = (values: SetValues): ActiveSet => ({
  id: newId(),
  weight: values.weight,
  reps: values.reps,
  seconds: values.seconds,
  done: false,
  edited: false,
})

export function buildEntry(
  exercise: Exercise,
  setCount: number,
  supersetId: string | null,
  workouts: Workout[],
): ActiveEntry {
  const last = lastTimeFor(exercise.id, workouts)
  return {
    id: newId(),
    exerciseId: exercise.id,
    name: exercise.name,
    type: exercise.type,
    perSide: exercise.perSide,
    supersetId,
    last,
    sets: Array.from({ length: setCount }, (_, i) => toActiveSet(startingValues(exercise, last, i))),
  }
}

export function buildWorkout(
  routine: Routine,
  exercises: Map<string, Exercise>,
  workouts: Workout[],
  now: number,
): ActiveWorkout {
  const entries = routine.items.flatMap((item) => {
    const exercise = exercises.get(item.exerciseId)
    return exercise ? [buildEntry(exercise, item.sets, item.supersetId, workouts)] : []
  })
  return {
    id: 'active',
    workoutId: newId(),
    routineId: routine.id,
    routineName: routine.name,
    startedAt: now,
    entries,
    current: firstUndone(entries),
    rest: null,
    hold: null,
  }
}

// --- Finding things ---------------------------------------------------------

export function findSet(workout: ActiveWorkout, at: SetPointer | null) {
  const entry = workout.entries.find((e) => e.id === at?.entryId)
  const index = entry?.sets.findIndex((s) => s.id === at?.setId) ?? -1
  const set = entry?.sets[index]
  return entry && set ? { entry, set, index } : null
}

export function countSets(workout: ActiveWorkout) {
  const sets = workout.entries.flatMap((e) => e.sets)
  return { done: sets.filter((s) => s.done).length, total: sets.length }
}

function firstUndone(entries: ActiveEntry[]): SetPointer | null {
  for (const entry of entries) {
    const set = entry.sets.find((s) => !s.done)
    if (set) return { entryId: entry.id, setId: set.id }
  }
  return null
}

/**
 * What to do after finishing a set: the next set, and whether to rest first.
 * In a superset you go straight to the other exercise, and rest once both are
 * done. Otherwise: the rest of this exercise, then later ones, then any that
 * were skipped.
 */
export function whatNext(
  workout: ActiveWorkout,
  after: SetPointer,
): { next: SetPointer | null; rest: boolean } {
  const { entries } = workout
  const at = entries.findIndex((e) => e.id === after.entryId)
  const entry = entries[at]
  if (!entry) return { next: firstUndone(entries), rest: true }
  const round = entry.sets.findIndex((s) => s.id === after.setId)

  const group = entry.supersetId
    ? entries.filter((e) => e.supersetId === entry.supersetId)
    : [entry]
  const sameRound = firstUndone(group.map((e) => ({ ...e, sets: e.sets.slice(0, round + 1) })))
  if (group.length > 1 && sameRound && sameRound.entryId !== entry.id) {
    return { next: sameRound, rest: false }
  }

  // Next round of the group: lowest set number first, in the order they're listed.
  const longest = Math.max(...group.map((e) => e.sets.length))
  let next: SetPointer | null = null
  for (let i = 1; i <= longest && !next; i++) {
    next = firstUndone(group.map((e) => ({ ...e, sets: e.sets.slice(0, i) })))
  }
  next ??= firstUndone(entries.slice(at + 1)) ?? firstUndone(entries)
  return { next, rest: next !== null }
}

// --- Changing the workout ---------------------------------------------------

export function editSet(workout: ActiveWorkout, at: SetPointer, values: Partial<SetValues>) {
  const found = findSet(workout, at)
  if (found) Object.assign(found.set, values, { edited: true })
}

export function completeSet(
  workout: ActiveWorkout,
  at: SetPointer,
  now: number,
  restSeconds: number,
) {
  const found = findSet(workout, at)
  if (!found || found.set.done) return
  const { entry, set, index } = found
  set.done = true

  // With no history to go on, use this set's numbers for the ones still to come.
  if (!entry.last) {
    for (const later of entry.sets.slice(index + 1)) {
      if (later.done || later.edited) continue
      later.weight = set.weight
      later.reps = set.reps
      later.seconds = set.seconds
    }
  }

  const { next, rest } = whatNext(workout, at)
  workout.current = next
  workout.rest = rest ? startRest(set.id, restSeconds, now) : null
}

export function reopenSet(workout: ActiveWorkout, at: SetPointer) {
  const found = findSet(workout, at)
  if (!found) return
  found.set.done = false
  workout.current = at
  if (workout.rest?.setId === at.setId) workout.rest = null
}

/** Adds a set with the same numbers as the one before it, and selects it. */
export function addSet(workout: ActiveWorkout, entryId: string) {
  const entry = workout.entries.find((e) => e.id === entryId)
  if (!entry) return
  const set = toActiveSet(entry.sets.at(-1) ?? { weight: null, reps: DEFAULT_REPS, seconds: null })
  entry.sets.push(set)
  workout.current = { entryId, setId: set.id }
}

/** Removes a set and returns a function that puts it back. */
export function removeSet(workout: ActiveWorkout, at: SetPointer) {
  const found = findSet(workout, at)
  if (!found) return null
  const { entry, set, index } = found
  entry.sets.splice(index, 1)
  if (workout.hold?.setId === set.id) workout.hold = null
  const neighbour = entry.sets[index] ?? entry.sets[index - 1]
  workout.current = neighbour
    ? { entryId: entry.id, setId: neighbour.id }
    : firstUndone(workout.entries)
  return (later: ActiveWorkout) => {
    const target = later.entries.find((e) => e.id === entry.id)
    target?.sets.splice(index, 0, set)
    if (target) later.current = at
  }
}

export function addEntry(workout: ActiveWorkout, entry: ActiveEntry) {
  workout.entries.push(entry)
  workout.current = firstUndone([entry]) ?? workout.current
}

/** Removes an exercise from this workout and returns a function that puts it back. */
export function removeEntry(workout: ActiveWorkout, entryId: string) {
  const index = workout.entries.findIndex((e) => e.id === entryId)
  const [entry] = index < 0 ? [] : workout.entries.splice(index, 1)
  if (!entry) return null
  if (workout.hold?.entryId === entryId) workout.hold = null
  const current = workout.current
  if (current?.entryId === entryId) {
    workout.current = firstUndone(workout.entries.slice(index)) ?? firstUndone(workout.entries)
  }
  return (later: ActiveWorkout) => {
    later.entries.splice(index, 0, entry)
    if (current?.entryId === entryId) later.current = current
  }
}

// --- Timed holds ------------------------------------------------------------

export function startHold(workout: ActiveWorkout, at: SetPointer, now: number) {
  const found = findSet(workout, at)
  if (!found?.set.seconds) return
  const waiting = workout.hold?.setId === at.setId && workout.hold.endTime === null
  const durationMs = found.set.seconds * 1000
  workout.hold = { ...at, durationMs, side: waiting ? 2 : 1, endTime: now + durationMs }
  workout.rest = null
}

function finishHold(workout: ActiveWorkout, now: number, restSeconds: number) {
  const { hold } = workout
  if (!hold) return
  workout.hold = null
  completeSet(workout, hold, now, restSeconds)
}

/**
 * Ends a hold before its time and logs the seconds actually held. On the first
 * side that becomes the target for the second, so one number fits both.
 */
export function stopHold(
  workout: ActiveWorkout,
  now: number,
  restSeconds: number,
  perSide: boolean,
) {
  const { hold } = workout
  if (!hold?.endTime) return
  const held = Math.max(1, Math.round((hold.durationMs - remainingMs(hold.endTime, now)) / 1000))
  editSet(workout, hold, { seconds: held })
  if (perSide && hold.side === 1) {
    workout.hold = { ...hold, durationMs: held * 1000, endTime: null }
  } else {
    finishHold(workout, now, restSeconds)
  }
}

/**
 * Deals with any timer that has run out. Returns the moments they ended, so the
 * caller can decide whether to buzz.
 */
export function expireTimers(
  workout: ActiveWorkout,
  now: number,
  restSeconds: number,
  isPerSide: (entry: LoggedExercise) => boolean = (entry) => entry.perSide,
): number[] {
  const ended: number[] = []
  const { hold } = workout
  if (hold?.endTime && isOver(hold.endTime, now)) {
    ended.push(hold.endTime)
    const entry = workout.entries.find((e) => e.id === hold.entryId)
    if (hold.side === 1 && entry && isPerSide(entry)) workout.hold = { ...hold, endTime: null }
    // The rest starts from when the hold ended, even if the app was asleep then.
    else finishHold(workout, hold.endTime, restSeconds)
  }
  const { rest } = workout
  if (rest && !rest.alerted && isOver(rest.endTime, now)) {
    ended.push(rest.endTime)
    rest.alerted = true
  }
  return ended
}

export const hasDueTimer = (workout: ActiveWorkout, now: number) =>
  (!!workout.hold?.endTime && isOver(workout.hold.endTime, now)) ||
  (!!workout.rest && !workout.rest.alerted && isOver(workout.rest.endTime, now))

// --- Finishing --------------------------------------------------------------

/** The finished workout: only the sets marked done. null if there are none. */
export function toHistory(
  active: ActiveWorkout,
  exercises: Map<string, Exercise>,
  now: number,
): Workout | null {
  const entries = active.entries.flatMap((entry) => {
    const { name, type, perSide } = exercises.get(entry.exerciseId) ?? entry
    const sets = entry.sets
      .filter((s) => s.done)
      .map(({ weight, reps, seconds }) =>
        type === 'hold'
          ? { weight: null, reps: null, seconds }
          : { weight: type === 'bodyweight' ? weight || null : weight, reps, seconds: null },
      )
    return sets.length ? [{ exerciseId: entry.exerciseId, name, type, perSide, sets }] : []
  })
  if (!entries.length) return null
  const { workoutId: id, routineId, routineName, startedAt } = active
  return { id, routineId, routineName, startedAt, finishedAt: now, entries }
}
