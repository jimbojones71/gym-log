import { moveItem, tidySupersets } from '../logic/routines'
import { DEFAULT_SETS } from './seed'
import { db } from './schema'
import type { Exercise, ExerciseType, Routine, RoutineItem, Settings, Workout } from './types'

// Every change to stored data goes through a function here. Each one is a single
// IndexedDB write or transaction, so quick taps can't overwrite each other and
// nothing is half-saved if the app is killed. Deletes return their own undo.

type Undo = () => Promise<unknown>

export const newId = () => crypto.randomUUID()

// --- Settings ---------------------------------------------------------------

export const updateSettings = (changes: Partial<Settings>) => db.settings.update('settings', changes)

// --- Routines ---------------------------------------------------------------

export async function createRoutine(): Promise<string> {
  const id = newId()
  await db.transaction('rw', db.routines, async () => {
    const last = await db.routines.orderBy('order').last()
    await db.routines.add({ id, name: 'New routine', order: (last?.order ?? -1) + 1, items: [] })
  })
  return id
}

export const renameRoutine = (id: string, name: string) => db.routines.update(id, { name })

export function moveRoutine(id: string, by: -1 | 1) {
  return db.transaction('rw', db.routines, async () => {
    const routines = await db.routines.orderBy('order').toArray()
    const from = routines.findIndex((r) => r.id === id)
    const to = from + by
    if (from < 0 || !routines[to]) return
    routines.splice(to, 0, ...routines.splice(from, 1))
    await db.routines.bulkPut(routines.map((r, order) => ({ ...r, order })))
  })
}

export async function deleteRoutine(routine: Routine): Promise<Undo> {
  await db.routines.delete(routine.id)
  return () => db.routines.put(routine)
}

export function changeItems(routineId: string, change: (items: RoutineItem[]) => RoutineItem[]) {
  return db.transaction('rw', db.routines, async () => {
    const routine = await db.routines.get(routineId)
    if (routine) await db.routines.update(routineId, { items: change(routine.items) })
  })
}

export const addToRoutine = (routineId: string, exerciseId: string) =>
  changeItems(routineId, (items) => [...items, { exerciseId, sets: DEFAULT_SETS, supersetId: null }])

export const moveInRoutine = (routineId: string, index: number, by: -1 | 1) =>
  changeItems(routineId, (items) => moveItem(items, index, by))

export async function removeFromRoutine(routine: Routine, index: number): Promise<Undo> {
  await changeItems(routine.id, (items) => tidySupersets(items.filter((_, i) => i !== index)))
  return () => changeItems(routine.id, () => routine.items)
}

// --- Exercises --------------------------------------------------------------

export async function createExercise(name: string, type: ExerciseType): Promise<string> {
  const id = newId()
  await db.exercises.add({
    id,
    name: name.trim(),
    type,
    perSide: false,
    weightStep: 2.5,
    holdSeconds: 30,
    notes: '',
  })
  return id
}

export const updateExercise = (id: string, changes: Partial<Exercise>) =>
  db.exercises.update(id, changes)

/**
 * Takes an exercise out of the library and out of every routine. Logged
 * workouts keep their own copy of its name, so history is untouched.
 */
export function deleteExercise(exercise: Exercise): Promise<Undo> {
  return db.transaction('rw', db.exercises, db.routines, async () => {
    const uses = (r: Routine) => r.items.some((item) => item.exerciseId === exercise.id)
    const affected = await db.routines.filter(uses).toArray()
    await db.routines.bulkPut(
      affected.map((r) => ({
        ...r,
        items: tidySupersets(r.items.filter((item) => item.exerciseId !== exercise.id)),
      })),
    )
    await db.exercises.delete(exercise.id)
    return () =>
      db.transaction('rw', db.exercises, db.routines, async () => {
        await db.exercises.put(exercise)
        await db.routines.bulkPut(affected)
      })
  })
}

// --- History ----------------------------------------------------------------

export async function deleteWorkout(workout: Workout): Promise<Undo> {
  await db.workouts.delete(workout.id)
  return () => db.workouts.put(workout)
}
