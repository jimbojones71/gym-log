import { useData } from '../data'
import { createRoutine, moveRoutine } from '../db/actions'
import { plural } from '../logic/format'
import { navigate } from '../router'
import { Button, IconButton } from '../ui/controls'
import { DownIcon, UpIcon } from '../ui/icons'
import { Screen } from '../ui/Screen'

export function Routines() {
  const { routines, exercises } = useData()
  return (
    <Screen
      title="Routines"
      tabs
      actions={
        <div className="flex gap-3">
          <Button look="outline" className="min-h-14 flex-1" onClick={() => navigate('/exercises')}>
            Exercise library
          </Button>
          <Button
            look="go"
            className="min-h-14 flex-1"
            onClick={async () => navigate(`/routines/${await createRoutine()}`)}
          >
            New routine
          </Button>
        </div>
      }
    >
      {routines.length === 0 && <p className="text-muted">No routines yet.</p>}
      <ul className="space-y-3">
        {routines.map((routine, i) => (
          <li key={routine.id} className="flex items-stretch gap-2">
            <button
              type="button"
              className="min-h-16 min-w-0 flex-1 rounded-xl bg-surface px-4 py-3 text-left active:bg-raised"
              onClick={() => navigate(`/routines/${routine.id}`)}
            >
              <span className="block text-xl font-bold break-words">{routine.name}</span>
              <span className="line-clamp-2 text-muted">
                {plural(routine.items.length, 'exercise')}
                {routine.items.length > 0 && ': '}
                {routine.items.map((item) => exercises.get(item.exerciseId)?.name).join(', ')}
              </span>
            </button>
            <div className="flex flex-col gap-2">
              <IconButton
                label={`Move ${routine.name} up`}
                disabled={i === 0}
                onClick={() => moveRoutine(routine.id, -1)}
              >
                <UpIcon />
              </IconButton>
              <IconButton
                label={`Move ${routine.name} down`}
                disabled={i === routines.length - 1}
                onClick={() => moveRoutine(routine.id, 1)}
              >
                <DownIcon />
              </IconButton>
            </div>
          </li>
        ))}
      </ul>
    </Screen>
  )
}
