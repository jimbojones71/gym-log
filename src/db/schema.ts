import Dexie, { type EntityTable, type Transaction } from 'dexie'
import type { ActiveWorkout, Exercise, Routine, Settings, Workout } from './types'

/**
 * The version of the stored data. It is both the IndexedDB version and the
 * `schemaVersion` written into JSON backups.
 *
 * To change the data shape:
 *   1. Add 1 to SCHEMA_VERSION.
 *   2. Add MIGRATIONS[<new version>], a function that takes everything in the
 *      previous shape and returns it in the new one.
 *   3. If you need a new table or index, add STORES[<new version>] too.
 * The same function then upgrades the phone's database the next time the app
 * opens and any older backup when it is imported.
 */
export const SCHEMA_VERSION = 1

/** All tables, as plain arrays. */
export type RawData = Record<string, any[]>
export type Migration = (data: RawData) => RawData

export interface SchemaDefinition {
  version: number
  stores: Record<number, Record<string, string>>
  migrations: Record<number, Migration>
}

export const SCHEMA: SchemaDefinition = {
  version: SCHEMA_VERSION,
  stores: {
    1: {
      exercises: 'id',
      routines: 'id, order',
      workouts: 'id, startedAt',
      active: 'id',
      settings: 'id',
    },
  },
  migrations: {},
}

/** Brings data from an older version up to the current one, a step at a time. */
export function migrate(data: RawData, from: number, schema: SchemaDefinition = SCHEMA): RawData {
  let result = data
  for (let v = from + 1; v <= schema.version; v++) {
    result = schema.migrations[v]?.(result) ?? result
  }
  return result
}

async function migrateTables(tx: Transaction, migration: Migration) {
  const names = tx.storeNames.filter((name) => !name.startsWith('_'))
  const before: RawData = {}
  for (const name of names) before[name] = await tx.table(name).toArray()
  const after = migration(before)
  for (const name of names) {
    await tx.table(name).clear()
    await tx.table(name).bulkAdd(after[name] ?? [])
  }
}

export class GymDB extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>
  routines!: EntityTable<Routine, 'id'>
  workouts!: EntityTable<Workout, 'id'>
  active!: EntityTable<ActiveWorkout, 'id'>
  settings!: EntityTable<Settings, 'id'>

  constructor(name = 'gym-log', schema: SchemaDefinition = SCHEMA) {
    super(name)
    for (let v = 1; v <= schema.version; v++) {
      const version = this.version(v).stores(schema.stores[v] ?? {})
      const migration = schema.migrations[v]
      if (migration) version.upgrade((tx) => migrateTables(tx, migration))
    }
  }
}

export const db = new GymDB()
