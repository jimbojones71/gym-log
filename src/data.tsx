import { useLiveQuery } from 'dexie-react-hooks'
import { createContext, use, useMemo, type ReactNode } from 'react'
import { db } from './db/schema'
import type { ActiveWorkout, Exercise, LoggedExercise, Routine, Settings, Workout } from './db/types'

/**
 * Everything the screens show, kept in step with IndexedDB. Screens never hold
 * their own copy of stored data: they call a function in db/actions.ts, and the
 * change comes back through here.
 */
export interface AppData {
  settings: Settings
  exercises: Map<string, Exercise>
  routines: Routine[]
  /** Newest first. */
  workouts: Workout[]
  active: ActiveWorkout | null
}

const DataContext = createContext<AppData | null>(null)

export function DataProvider({ children }: { children: ReactNode }) {
  const settings = useLiveQuery(() => db.settings.get('settings'))
  const exerciseList = useLiveQuery(() => db.exercises.toArray())
  const routines = useLiveQuery(() => db.routines.orderBy('order').toArray())
  const workouts = useLiveQuery(() => db.workouts.orderBy('startedAt').reverse().toArray())
  const active = useLiveQuery(async () => (await db.active.get('active')) ?? null)
  const exercises = useMemo(() => new Map(exerciseList?.map((e) => [e.id, e])), [exerciseList])

  if (!settings || !exerciseList || !routines || !workouts || active === undefined) return null
  return (
    <DataContext value={{ settings, exercises, routines, workouts, active }}>
      {children}
    </DataContext>
  )
}

export function useData(): AppData {
  const data = use(DataContext)
  if (!data) throw new Error('useData needs a DataProvider above it')
  return data
}

/** The library's current version of a logged exercise, or how it looked when logged. */
export function useResolve() {
  const { exercises } = useData()
  return (logged: LoggedExercise): Pick<Exercise, 'name' | 'type' | 'perSide'> =>
    exercises.get(logged.exerciseId) ?? logged
}
