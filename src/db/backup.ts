import { readBackup, toBackup, type Backup } from '../logic/backup'
import { toCsv } from '../logic/csv'
import { isoDate } from '../logic/format'
import { db, type GymDB } from './schema'
import { DEFAULT_SETTINGS } from './seed'

export interface ExportFile {
  name: string
  type: string
  text: string
}

export async function exportCsv(from: GymDB = db, now = Date.now()): Promise<ExportFile> {
  const [workouts, exercises, settings] = await Promise.all([
    from.workouts.toArray(),
    from.exercises.toArray(),
    from.settings.get('settings'),
  ])
  const library = new Map(exercises.map((e) => [e.id, e]))
  return {
    name: `gym-log-${isoDate(now)}.csv`,
    type: 'text/csv',
    text: toCsv(workouts, library, settings?.unit ?? 'kg'),
  }
}

export async function exportJson(from: GymDB = db, now = Date.now()): Promise<ExportFile> {
  const data = await from.transaction('r', from.tables, async () => ({
    exercises: await from.exercises.toArray(),
    routines: await from.routines.toArray(),
    workouts: await from.workouts.toArray(),
    settings: await from.settings.toArray(),
  }))
  return {
    name: `gym-log-${isoDate(now)}.json`,
    type: 'application/json',
    text: JSON.stringify(toBackup(data, now), null, 2),
  }
}

export { readBackup }

/** Replaces everything with the backup, or changes nothing if any of it fails. */
export function restoreBackup({ data }: Backup, to: GymDB = db) {
  return to.transaction('rw', to.tables, async () => {
    for (const table of to.tables) await table.clear()
    await to.exercises.bulkAdd(data.exercises)
    await to.routines.bulkAdd(data.routines)
    await to.workouts.bulkAdd(data.workouts)
    await to.settings.add({ ...DEFAULT_SETTINGS, ...data.settings[0] })
  })
}

/** Empties the app. The settings row stays, so the seed routines don't return. */
export function clearAllData() {
  return db.transaction('rw', db.tables, async () => {
    const before = new Map<string, unknown[]>()
    for (const table of db.tables) {
      before.set(table.name, await table.toArray())
      await table.clear()
    }
    await db.settings.add(DEFAULT_SETTINGS)
    return () =>
      db.transaction('rw', db.tables, async () => {
        for (const table of db.tables) {
          await table.clear()
          await table.bulkAdd(before.get(table.name) ?? [])
        }
      })
  })
}
