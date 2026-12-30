import { leastRecentFirst } from '../logic/routines'
import {
  addEntry,
  buildEntry,
  buildWorkout,
  expireTimers,
  toHistory,
} from '../logic/workout'
import { DEFAULT_SETS } from './seed'
import { db } from './schema'
import type { ActiveWorkout } from './types'

// The workout in progress lives in IndexedDB, not in React. Every tap is a
// read-change-write in one transaction, so the stored copy is always current
// and a reload or crash loses nothing.

/** Runs a change from logic/workout.ts on the stored workout, and returns its result. */
export function changeActive<T>(change: (workout: ActiveWorkout) => T): Promise<T | undefined> {
  return db.transaction('rw', db.active, async () => {
    const workout = await db.active.get('active')
    if (!workout) return undefined
    const result = change(workout)
    await db.active.put(workout)
    return result
  })
}

const loadExercises = async () => new Map((await db.exercises.toArray()).map((e) => [e.id, e]))

/** Starts a routine, unless a workout is already in progress. */
export function startWorkout(routineId: string) {
  return db.transaction('rw', db.active, db.routines, db.exercises, db.workouts, async () => {
    if (await db.active.get('active')) return
    const routine = await db.routines.get(routineId)
    if (!routine) return
    const workouts = await db.workouts.toArray()
    await db.active.add(buildWorkout(routine, await loadExercises(), workouts, Date.now()))
  })
}

export async function startNextWorkout() {
  const [routines, workouts] = await Promise.all([db.routines.toArray(), db.workouts.toArray()])
  const next = leastRecentFirst(routines, workouts)[0]
  if (next) await startWorkout(next.id)
}

export function addExerciseToActive(exerciseId: string) {
  return db.transaction('rw', db.active, db.exercises, db.workouts, async () => {
    const workout = await db.active.get('active')
    const exercise = await db.exercises.get(exerciseId)
    if (!workout || !exercise) return
    addEntry(workout, buildEntry(exercise, DEFAULT_SETS, null, await db.workouts.toArray()))
    await db.active.put(workout)
  })
}

/** Settles timers that have run out and returns when they ended. */
export function expireActiveTimers(now = Date.now()): Promise<number[]> {
  return db.transaction('rw', db.active, db.settings, db.exercises, async () => {
    const workout = await db.active.get('active')
    if (!workout) return []
    const settings = await db.settings.get('settings')
    const exercises = await loadExercises()
    const ended = expireTimers(
      workout,
      now,
      settings?.restSeconds ?? 90,
      (entry) => (exercises.get(entry.exerciseId) ?? entry).perSide,
    )
    if (ended.length) await db.active.put(workout)
    return ended
  })
}

/** Moves the workout into history. `saved` is false if no set was marked done. */
export function finishWorkout() {
  return db.transaction('rw', db.active, db.workouts, db.exercises, async () => {
    const active = await db.active.get('active')
    if (!active) return null
    const workout = toHistory(active, await loadExercises(), Date.now())
    if (workout) await db.workouts.put(workout)
    await db.active.delete('active')
    const undo = () =>
      db.transaction('rw', db.active, db.workouts, async () => {
        await db.workouts.delete(active.workoutId)
        await db.active.put(active)
      })
    return { saved: workout !== null, undo }
  })
}

export async function discardWorkout() {
  const active = await db.active.get('active')
  await db.active.delete('active')
  return () => (active ? db.active.put(active) : undefined)
}
