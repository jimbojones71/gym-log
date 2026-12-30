import { useData, useResolve } from '../data'
import { deleteWorkout } from '../db/actions'
import { formatDate, formatSet, plural } from '../logic/format'
import { back, navigate } from '../router'
import { Button } from '../ui/controls'
import { Screen } from '../ui/Screen'
import { showToast } from '../ui/toast'
import { NotFound } from './NotFound'

export function History() {
  const { workouts } = useData()
  return (
    <Screen title="History" tabs>
      {workouts.length === 0 && <p className="text-muted">Finished workouts show up here.</p>}
      <ul className="divide-y divide-line">
        {workouts.map((w) => (
          <li key={w.id}>
            <button
              type="button"
              className="min-h-16 w-full py-3 text-left active:bg-raised"
              onClick={() => navigate(`/history/${w.id}`)}
            >
              <span className="flex justify-between gap-3 text-lg font-bold">
                <span className="truncate">{w.routineName}</span>
                <span className="shrink-0">{formatDate(w.startedAt)}</span>
              </span>
              <span className="text-muted">
                {plural(w.entries.flatMap((e) => e.sets).length, 'set')}, {minutes(w)} min
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Screen>
  )
}

const minutes = (w: { startedAt: number; finishedAt: number }) =>
  Math.max(1, Math.round((w.finishedAt - w.startedAt) / 60_000))

export function WorkoutDetail({ id }: { id: string }) {
  const { workouts, settings } = useData()
  const resolve = useResolve()
  const workout = workouts.find((w) => w.id === id)
  if (!workout) return <NotFound what="workout" />
  return (
    <Screen
      title={workout.routineName}
      actions={
        <Button
          look="danger"
          className="min-h-14 flex-1"
          onClick={async () => {
            const undo = await deleteWorkout(workout)
            back()
            showToast('Workout deleted', undo)
          }}
        >
          Delete
        </Button>
      }
    >
      <p className="-mt-3 pb-3 text-muted">
        {formatDate(workout.startedAt)}, {minutes(workout)} min
      </p>
      <ul className="divide-y divide-line">
        {workout.entries.map((entry, i) => {
          const { name, perSide } = resolve(entry)
          return (
            <li key={i} className="py-3">
              <h2 className="text-lg font-bold">
                {name}
                {perSide && <span className="font-normal text-muted">, each side</span>}
              </h2>
              <p className="text-lg tabular-nums">
                {entry.sets.map((set, j) => (
                  <span key={j} className="mr-4 inline-block">
                    {formatSet(set, entry.type, settings.unit)}
                  </span>
                ))}
              </p>
            </li>
          )
        })}
      </ul>
    </Screen>
  )
}

export function ExerciseHistory({ id }: { id: string }) {
  const { workouts, exercises, settings } = useData()
  const sessions = workouts.flatMap((w) =>
    w.entries.filter((e) => e.exerciseId === id).map((entry) => ({ date: w.startedAt, entry })),
  )
  return (
    <Screen title={exercises.get(id)?.name ?? sessions[0]?.entry.name ?? 'Exercise'}>
      {sessions.length === 0 && <p className="text-muted">Not logged yet.</p>}
      <ul className="divide-y divide-line">
        {sessions.map(({ date, entry }, i) => (
          <li key={i} className="flex justify-between gap-4 py-3 text-lg">
            <span className="shrink-0 text-muted">{formatDate(date)}</span>
            <span className="text-right tabular-nums">
              {entry.sets.map((set, j) => (
                <span key={j} className="block">
                  {formatSet(set, entry.type, settings.unit)}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </Screen>
  )
}
