import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { exportCsv, exportJson, restoreBackup } from '../src/db/backup'
import { GymDB, SCHEMA } from '../src/db/schema'
import { seedOnFirstLaunch } from '../src/db/seed'
import type { SetValues, Workout, WorkoutEntry } from '../src/db/types'
import { backupIsDue, readBackup } from '../src/logic/backup'

const NOW = new Date(2026, 11, 30, 18, 0).getTime()
const DAY = 86_400_000

const set = (weight: number | null, reps: number | null, seconds: number | null = null): SetValues => ({
  weight,
  reps,
  seconds,
})
const entry = (
  exerciseId: string,
  type: WorkoutEntry['type'],
  sets: SetValues[],
): WorkoutEntry => ({ exerciseId, name: `old ${exerciseId}`, type, perSide: false, sets })

const workout = (id: string, startedAt: number, entries: WorkoutEntry[]): Workout => ({
  id,
  routineId: 'day-a',
  routineName: 'Day A',
  startedAt,
  finishedAt: startedAt + 3_600_000,
  entries,
})

async function sampleDb(name: string) {
  const db = new GymDB(name)
  await seedOnFirstLaunch(db)
  await db.settings.update('settings', { unit: 'lbs', restSeconds: 120, sound: false })
  await db.exercises.update('front-squat', { name: 'Front squat, paused', notes: 'use "big" wedges\nbelt' })
  await db.workouts.bulkAdd([
    workout('w2', NOW, [
      entry('pull-up', 'bodyweight', [set(null, 8), set(10, 5)]),
      entry('deleted-one', 'weight', [set(20, 12)]),
    ]),
    workout('w1', NOW - DAY, [
      entry('front-squat', 'weight', [set(62.5, 5)]),
      entry('copenhagen-plank', 'hold', [set(null, null, 30)]),
    ]),
  ])
  return db
}

const dump = async (db: GymDB) =>
  Object.fromEntries(
    await Promise.all(db.tables.map(async (t) => [t.name, await t.toArray()] as const)),
  )

test('CSV has one row per set, oldest first, with awkward text quoted', async () => {
  const { name, text } = await exportCsv(await sampleDb('csv'), NOW)
  expect(name).toBe('gym-log-2026-12-30.csv')
  expect(text.split('\r\n')).toEqual([
    'date,routine,exercise,set number,weight,unit,reps,seconds,notes',
    '2026-12-29,Day A,"Front squat, paused",1,62.5,lbs,5,,"use ""big"" wedges\nbelt"',
    '2026-12-29,Day A,Copenhagen plank,1,,lbs,,30,',
    '2026-12-30,Day A,Pull-up,1,,lbs,8,,',
    '2026-12-30,Day A,Pull-up,2,10,lbs,5,,',
    '2026-12-30,Day A,old deleted-one,1,20,lbs,12,,',
    '',
  ])
})

test('export then import brings back exactly the same data', async () => {
  const from = await sampleDb('round-trip-from')
  const file = await exportJson(from, NOW)
  expect(file.name).toBe('gym-log-2026-12-30.json')

  // A phone that already has other data, including a workout in progress.
  const to = new GymDB('round-trip-to')
  await seedOnFirstLaunch(to)
  await to.workouts.add(workout('other', NOW, []))
  await to.active.add({ id: 'active' } as any)
  await restoreBackup(readBackup(file.text), to)

  await from.settings.update('settings', { lastBackupAt: NOW })
  expect(await dump(to)).toEqual(await dump(from))
  expect(await to.active.count()).toBe(0)
})

test('a backup from an older schema is migrated on import', async () => {
  const { text } = await exportJson(await sampleDb('old-backup'), NOW)
  const next = SCHEMA.version + 1
  const backup = readBackup(text, {
    ...SCHEMA,
    version: next,
    migrations: {
      ...SCHEMA.migrations,
      [next]: (data) => ({
        ...data,
        workouts: data.workouts!.map((w) => ({ ...w, place: 'gym' })),
      }),
    },
  })
  expect(backup.schemaVersion).toBe(next)
  expect(backup.data.workouts.map((w) => (w as any).place)).toEqual(['gym', 'gym'])
})

test('files that are not usable backups are refused with a reason', async () => {
  const good = JSON.parse((await exportJson(await sampleDb('refuse'), NOW)).text)
  const read = (change: object) => () => readBackup(JSON.stringify({ ...good, ...change }))
  expect(() => readBackup('hello')).toThrow("isn't a JSON backup")
  expect(read({ app: 'other' })).toThrow("isn't a Gym Log backup")
  expect(read({ schemaVersion: SCHEMA.version + 1 })).toThrow('newer version')
  expect(read({ data: { ...good.data, routines: undefined } })).toThrow('damaged')
  expect(read({ data: { ...good.data, workouts: [{ id: 'x' }] } })).toThrow('damaged')
  expect(read({})).not.toThrow()
})

test('the backup reminder appears after 14 days', () => {
  const workouts = [workout('a', NOW - 15 * DAY, []), workout('b', NOW - DAY, [])]
  expect(backupIsDue(null, [], NOW)).toBe(false)
  expect(backupIsDue(null, workouts, NOW)).toBe(true)
  expect(backupIsDue(null, workouts.slice(1), NOW)).toBe(false)
  expect(backupIsDue(NOW - 14 * DAY, workouts, NOW)).toBe(false)
  expect(backupIsDue(NOW - 14 * DAY - 1, workouts, NOW)).toBe(true)
})
