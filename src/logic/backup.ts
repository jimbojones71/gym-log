import { migrate, SCHEMA, type RawData, type SchemaDefinition } from '../db/schema'
import type { Exercise, Routine, Settings, Workout } from '../db/types'

export interface BackupData {
  exercises: Exercise[]
  routines: Routine[]
  workouts: Workout[]
  settings: Settings[]
}

export interface Backup {
  app: 'gym-log'
  schemaVersion: number
  exportedAt: number
  data: BackupData
}

export function toBackup(data: BackupData, now: number): Backup {
  return {
    app: 'gym-log',
    schemaVersion: SCHEMA.version,
    exportedAt: now,
    data: { ...data, settings: data.settings.map((s) => ({ ...s, lastBackupAt: now })) },
  }
}

const isRecordList = (value: unknown): value is { id: string }[] =>
  Array.isArray(value) && value.every((v) => typeof v?.id === 'string')

/**
 * Reads a backup file, brings it up to the current schema and checks it. Throws
 * with a readable message if anything is off, before any stored data is touched.
 */
export function readBackup(text: string, schema: SchemaDefinition = SCHEMA): Backup {
  let file: Backup
  try {
    file = JSON.parse(text)
  } catch {
    throw new Error("That file isn't a JSON backup.")
  }
  if (file?.app !== 'gym-log' || !Number.isInteger(file.schemaVersion) || !file.data) {
    throw new Error("That file isn't a Gym Log backup.")
  }
  if (file.schemaVersion > schema.version) {
    throw new Error('That backup is from a newer version of Gym Log. Update the app first.')
  }
  const raw: RawData = { active: [], ...file.data }
  const { exercises, routines, workouts, settings } = migrate(raw, file.schemaVersion, schema)
  const complete =
    isRecordList(exercises) &&
    isRecordList(routines) &&
    routines.every((r) => Array.isArray((r as Routine).items)) &&
    isRecordList(workouts) &&
    workouts.every((w) => (w as Workout).entries?.every((e) => Array.isArray(e.sets))) &&
    isRecordList(settings) &&
    settings.length === 1
  if (!complete) throw new Error('That backup is damaged, so nothing was imported.')
  return {
    ...file,
    schemaVersion: schema.version,
    data: { exercises, routines, workouts, settings } as BackupData,
  }
}

const REMIND_AFTER_MS = 14 * 24 * 60 * 60 * 1000

/** True once logged workouts have gone more than 14 days without a backup. */
export function backupIsDue(lastBackupAt: number | null, workouts: Workout[], now: number): boolean {
  if (!workouts.length) return false
  const since = lastBackupAt ?? Math.min(...workouts.map((w) => w.startedAt))
  return now - since > REMIND_AFTER_MS
}
