import type { GymDB } from './schema'
import type { Exercise, Routine, Settings } from './types'

export const DEFAULT_SETTINGS: Settings = {
  id: 'settings',
  unit: 'kg',
  restSeconds: 90,
  sound: true,
  lastBackupAt: null,
}

export const DEFAULT_SETS = 3

const exercise = (id: string, name: string, extra: Partial<Exercise> = {}): Exercise => ({
  id,
  name,
  type: 'weight',
  perSide: false,
  weightStep: 2.5,
  holdSeconds: 30,
  notes: '',
  ...extra,
})

export const SEED_EXERCISES: Exercise[] = [
  exercise('front-squat', 'Front squat'),
  exercise('deadlift', 'Deadlift'),
  exercise('chest-supported-db-row', 'Chest-supported DB row'),
  exercise('bench-press', 'Bench press'),
  exercise('standing-overhead-press', 'Standing overhead press'),
  exercise('pull-up', 'Pull-up', { type: 'bodyweight' }),
  exercise('hip-thrust', 'Hip thrust'),
  exercise('reverse-flies', 'Reverse flies'),
  exercise('woodchoppers', 'Woodchoppers', { perSide: true }),
  exercise('adductor-machine', 'Adductor machine'),
  exercise('side-plank-leg-raise', 'Side plank with leg raise', {
    type: 'bodyweight',
    perSide: true,
  }),
  exercise('back-squat', 'Back squat'),
  exercise('romanian-deadlift', 'Romanian deadlift'),
  exercise('pendlay-row', 'Pendlay row'),
  exercise('incline-db-press', 'Incline DB press'),
  exercise('chin-up', 'Chin-up', { type: 'bodyweight' }),
  exercise('bulgarian-split-squat', 'Bulgarian split squat', { perSide: true }),
  exercise('face-pulls', 'Face pulls'),
  exercise('pallof-press', 'Pallof press', { perSide: true }),
  exercise('copenhagen-plank', 'Copenhagen plank', { type: 'hold', perSide: true }),
  exercise('abductor-machine', 'Abductor machine'),
  exercise('curl', 'Curl'),
  exercise('triceps-extension', 'Triceps extension'),
]

const routine = (
  id: string,
  name: string,
  order: number,
  exerciseIds: string[],
  superset: string[] = [],
): Routine => ({
  id,
  name,
  order,
  items: exerciseIds.map((exerciseId) => ({
    exerciseId,
    sets: DEFAULT_SETS,
    supersetId: superset.includes(exerciseId) ? `${id}-superset` : null,
  })),
})

export const SEED_ROUTINES: Routine[] = [
  routine('day-a', 'Day A', 0, [
    'front-squat',
    'deadlift',
    'chest-supported-db-row',
    'bench-press',
    'standing-overhead-press',
    'pull-up',
    'hip-thrust',
    'reverse-flies',
    'woodchoppers',
    'adductor-machine',
    'side-plank-leg-raise',
  ]),
  routine(
    'day-b',
    'Day B',
    1,
    [
      'back-squat',
      'romanian-deadlift',
      'pendlay-row',
      'incline-db-press',
      'standing-overhead-press',
      'chin-up',
      'bulgarian-split-squat',
      'face-pulls',
      'pallof-press',
      'copenhagen-plank',
      'abductor-machine',
      'curl',
      'triceps-extension',
    ],
    ['curl', 'triceps-extension'],
  ),
]

/**
 * Seeds the starting routines on the very first launch. The settings row marks
 * that this has happened, and "Clear all data" keeps that row, so clearing
 * leaves the app empty instead of bringing the seed data back.
 */
export async function seedOnFirstLaunch(db: GymDB): Promise<boolean> {
  // Look before taking the write lock below: a write has to wait for every other
  // open copy of the app to finish reading, which would hold up every launch.
  if (await db.settings.get('settings')) return false
  return db.transaction('rw', db.settings, db.exercises, db.routines, async () => {
    if (await db.settings.get('settings')) return false
    await db.settings.add(DEFAULT_SETTINGS)
    await db.exercises.bulkAdd(SEED_EXERCISES)
    await db.routines.bulkAdd(SEED_ROUTINES)
    return true
  })
}
