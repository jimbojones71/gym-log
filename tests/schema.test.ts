import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { GymDB, migrate, SCHEMA, type SchemaDefinition } from '../src/db/schema'
import { SEED_EXERCISES, SEED_ROUTINES, seedOnFirstLaunch } from '../src/db/seed'

test('first launch seeds both routines, later launches do not', async () => {
  const db = new GymDB('seed-test')
  expect(await seedOnFirstLaunch(db)).toBe(true)
  expect(await db.routines.count()).toBe(2)
  expect(await db.exercises.count()).toBe(SEED_EXERCISES.length)

  // Emptying the app must not bring the seed data back.
  await db.routines.clear()
  await db.exercises.clear()
  expect(await seedOnFirstLaunch(db)).toBe(false)
  expect(await db.routines.count()).toBe(0)
})

test('seed routines only reference exercises that exist', () => {
  const ids = new Set(SEED_EXERCISES.map((e) => e.id))
  expect(ids.size).toBe(SEED_EXERCISES.length)
  for (const item of SEED_ROUTINES.flatMap((r) => r.items)) {
    expect(ids).toContain(item.exerciseId)
  }
})

// An invented next version: exercises gain a `muscle` field, and there is a new table.
const next = SCHEMA.version + 1
const nextSchema: SchemaDefinition = {
  version: next,
  stores: { ...SCHEMA.stores, [next]: { bodyweights: 'id' } },
  migrations: {
    ...SCHEMA.migrations,
    [next]: (data) => ({
      ...data,
      exercises: data.exercises!.map((e) => ({ ...e, muscle: 'unknown' })),
    }),
  },
}

test('a schema migration upgrades the database on the phone and keeps the data', async () => {
  const before = new GymDB('migration-test')
  await seedOnFirstLaunch(before)
  before.close()

  const after = new GymDB('migration-test', nextSchema)
  const exercises = await after.exercises.toArray()
  expect(exercises).toHaveLength(SEED_EXERCISES.length)
  expect(exercises.every((e) => (e as any).muscle === 'unknown')).toBe(true)
  expect(await after.routines.orderBy('order').toArray()).toEqual(SEED_ROUTINES)
  expect(await after.table('bodyweights').count()).toBe(0)
  expect(after.verno).toBe(next)
})

test('the same migration upgrades an old backup, and current data is left alone', () => {
  const old = { exercises: [{ id: 'x', name: 'Squat' }] }
  expect(migrate(old, SCHEMA.version, nextSchema)).toEqual({
    exercises: [{ id: 'x', name: 'Squat', muscle: 'unknown' }],
  })
  expect(migrate(old, next, nextSchema)).toBe(old)
})
