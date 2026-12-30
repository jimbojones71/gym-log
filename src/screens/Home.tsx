import { useState } from 'react'
import { useData } from '../data'
import { startWorkout } from '../db/activeWorkout'
import type { ActiveWorkout, RestTimer } from '../db/types'
import { backupIsDue } from '../logic/backup'
import { formatClock, formatDate, formatDaysAgo, plural } from '../logic/format'
import { lastDone, leastRecentFirst } from '../logic/routines'
import { isOver, remainingSeconds } from '../logic/timer'
import { countSets } from '../logic/workout'
import { navigate } from '../router'
import { useNow } from '../timers'
import { Button } from '../ui/controls'
import { Screen } from '../ui/Screen'
import { dismissToast } from '../ui/toast'
import { runExport } from './runExport'

export function Home() {
  const { routines, workouts, exercises, active, settings } = useData()
  const sorted = leastRecentFirst(routines, workouts)
  const [chosenId, setChosenId] = useState<string | null>(null)
  const chosen = sorted.find((r) => r.id === chosenId) ?? sorted[0]

  return (
    <Screen
      title="Gym Log"
      tabs
      actions={
        active ? (
          <ResumeBar active={active} />
        ) : chosen ? (
          <Button
            look="go"
            big
            disabled={chosen.items.length === 0}
            onClick={async () => {
              dismissToast()
              await startWorkout(chosen.id)
              navigate('/workout')
            }}
          >
            <span className="truncate">Start {chosen.name}</span>
          </Button>
        ) : (
          <Button look="go" big onClick={() => navigate('/routines')}>
            Add a routine
          </Button>
        )
      }
    >
      {backupIsDue(settings.lastBackupAt, workouts, Date.now()) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-muted">
            {settings.lastBackupAt
              ? `Last backup ${formatDaysAgo(settings.lastBackupAt)}`
              : 'Your log has never been backed up'}
          </p>
          <Button className="shrink-0" onClick={() => runExport('json', 'download')}>
            Back up now
          </Button>
        </div>
      )}
      <ul className="space-y-3">
        {sorted.map((routine) => {
          const last = lastDone(routine.id, workouts)
          const isChosen = routine === chosen
          return (
            <li key={routine.id}>
              <button
                type="button"
                aria-pressed={isChosen}
                onClick={() => setChosenId(routine.id)}
                className={`min-h-18 w-full rounded-xl border-2 bg-surface px-4 py-3 text-left ${isChosen ? 'border-go' : 'border-transparent'}`}
              >
                <span className="block text-2xl font-bold break-words">{routine.name}</span>
                <span className="block text-muted">
                  {last === null ? 'Not done yet' : `${formatDate(last)}, ${formatDaysAgo(last)}`}
                </span>
                {isChosen && (
                  <span className="mt-2 block text-lg leading-snug">
                    {routine.items.length === 0 && 'No exercises yet. Add some under Routines.'}
                    {routine.items.map((item, i) => (
                      <span key={i} className="block">
                        {exercises.get(item.exerciseId)?.name}
                      </span>
                    ))}
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
      {sorted.length === 0 && <p className="text-muted">No routines yet.</p>}
    </Screen>
  )
}

function ResumeBar({ active }: { active: ActiveWorkout }) {
  const { done, total } = countSets(active)
  return (
    <Button look="go" big className="flex-col gap-0!" onClick={() => navigate('/workout')}>
      <span>Resume workout</span>
      <span className="max-w-full truncate text-base font-semibold">
        {active.routineName}, {done} of {plural(total, 'set')} done
        {active.rest && <RestLeft rest={active.rest} />}
      </span>
    </Button>
  )
}

function RestLeft({ rest }: { rest: RestTimer }) {
  const now = useNow()
  if (isOver(rest.endTime, now)) return ', rest over'
  return `, rest ${formatClock(remainingSeconds(rest.endTime, now))}`
}
