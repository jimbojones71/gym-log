import { useEffect, useRef, useState } from 'react'
import { useData } from '../data'
import { updateSettings } from '../db/actions'
import { clearAllData, readBackup, restoreBackup } from '../db/backup'
import type { Backup } from '../logic/backup'
import { formatDate, formatDaysAgo, plural } from '../logic/format'
import { Button, Choice, Field } from '../ui/controls'
import { Screen } from '../ui/Screen'
import { showToast } from '../ui/toast'
import { runExport } from './runExport'

export function Settings() {
  const { settings } = useData()
  return (
    <Screen title="Settings" tabs>
      <div className="space-y-8">
        <Field label="Weight unit" hint="Only changes the label. Logged numbers stay as they are.">
          <Choice
            label="Weight unit"
            value={settings.unit}
            options={[
              { value: 'kg', label: 'kg' },
              { value: 'lbs', label: 'lbs' },
            ]}
            onChange={(unit) => updateSettings({ unit })}
          />
        </Field>
        <Field label="Rest between sets">
          <Choice
            label="Rest between sets"
            value={settings.restSeconds}
            options={[
              { value: 90, label: '90 seconds' },
              { value: 120, label: '120 seconds' },
            ]}
            onChange={(restSeconds) => updateSettings({ restSeconds })}
          />
        </Field>
        <Field label="Timer sound" hint="The phone vibrates either way.">
          <Choice
            label="Timer sound"
            value={settings.sound ? 1 : 0}
            options={[
              { value: 1, label: 'Beep' },
              { value: 0, label: 'Off' },
            ]}
            onChange={(sound) => updateSettings({ sound: sound === 1 })}
          />
        </Field>

        <Field
          label="Export JSON"
          hint={
            settings.lastBackupAt
              ? `Last backup: ${formatDate(settings.lastBackupAt)}, ${formatDaysAgo(settings.lastBackupAt)}`
              : 'Last backup: never. This phone has the only copy of your log.'
          }
        >
          <ExportButtons kind="json" />
        </Field>
        <Field label="Export CSV" hint="Your workout history for a spreadsheet, one row per set.">
          <ExportButtons kind="csv" />
        </Field>
        <Import />

        <Field label="Clear all data" hint="Removes routines, exercises, history and settings.">
          <Button
            look="danger"
            className="w-full"
            onClick={async () => showToast('Everything cleared', await clearAllData())}
          >
            Clear all data
          </Button>
        </Field>
        <About />
      </div>
    </Screen>
  )
}

function ExportButtons({ kind }: { kind: 'csv' | 'json' }) {
  return (
    <div className="flex gap-3">
      <Button className="flex-1" onClick={() => runExport(kind, 'download')}>
        Download
      </Button>
      <Button className="flex-1" onClick={() => runExport(kind, 'share')}>
        Share
      </Button>
    </div>
  )
}

function Import() {
  const { active } = useData()
  const input = useRef<HTMLInputElement>(null)
  const [backup, setBackup] = useState<Backup | null>(null)

  const choose = async (file: File | undefined) => {
    if (!file) return
    try {
      setBackup(readBackup(await file.text()))
    } catch (error) {
      setBackup(null)
      showToast(error instanceof Error ? error.message : "Couldn't read that file.")
    }
  }

  return (
    <Field label="Import JSON" hint={backup ? undefined : 'Restores a backup, replacing everything here.'}>
      <input
        ref={input}
        type="file"
        hidden
        // .txt because Share has to send backups as .json.txt.
        accept=".json,.txt,application/json,text/plain"
        onChange={(e) => {
          void choose(e.currentTarget.files?.[0])
          e.currentTarget.value = '' // so the same file can be picked again
        }}
      />
      {backup ? (
        <div className="space-y-3 rounded-xl border-2 border-danger p-4">
          <p>
            Replace everything on this phone{active && ', including the workout in progress,'} with
            the backup from {formatDate(backup.exportedAt)}? It has{' '}
            {plural(backup.data.workouts.length, 'workout')} and{' '}
            {plural(backup.data.routines.length, 'routine')}.
          </p>
          <div className="flex gap-3">
            <Button look="outline" className="flex-1" onClick={() => setBackup(null)}>
              Cancel
            </Button>
            <Button
              look="go"
              className="flex-1"
              onClick={async () => {
                try {
                  await restoreBackup(backup)
                  showToast('Backup restored')
                } catch {
                  showToast('Import failed. Nothing was changed.')
                }
                setBackup(null)
              }}
            >
              Replace
            </Button>
          </div>
        </div>
      ) : (
        <Button className="w-full" onClick={() => input.current?.click()}>
          Choose backup file
        </Button>
      )}
    </Field>
  )
}

function About() {
  const [persisted, setPersisted] = useState<boolean | null>(null)
  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersisted)
  }, [])
  return (
    <p className="text-muted">
      {persisted !== null &&
        (persisted
          ? 'Chrome has agreed not to clear this data to free up space. '
          : "Chrome hasn't yet agreed to protect this data if space runs low. ")}
      App version from {formatDate(Date.parse(__BUILD_TIME__))}.
    </p>
  )
}
