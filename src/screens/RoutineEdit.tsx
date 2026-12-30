import { useData } from '../data'
import {
  addToRoutine,
  changeItems,
  deleteRoutine,
  moveInRoutine,
  newId,
  removeFromRoutine,
  renameRoutine,
} from '../db/actions'
import { isLinkedToNext, toggleSuperset } from '../logic/routines'
import { back, navigate } from '../router'
import { Button, IconButton, NumberStepper, TextField } from '../ui/controls'
import { DownIcon, RemoveIcon, UpIcon } from '../ui/icons'
import { Screen } from '../ui/Screen'
import { showToast } from '../ui/toast'
import { ExercisePicker } from './ExercisePicker'
import { NotFound } from './NotFound'

export function RoutineEdit({ id }: { id: string }) {
  const { routines, exercises } = useData()
  const routine = routines.find((r) => r.id === id)
  if (!routine) return <NotFound what="routine" />
  const { items } = routine

  return (
    <Screen
      title="Edit routine"
      actions={
        <Button look="go" className="min-h-14 flex-2" onClick={() => navigate(`/routines/${id}/add`)}>
          Add exercise
        </Button>
      }
    >
      <TextField
        aria-label="Routine name"
        required
        value={routine.name}
        onSave={(name) => renameRoutine(id, name)}
      />

      <ol className="mt-4 divide-y divide-line">
        {items.map((item, i) => {
          const name = exercises.get(item.exerciseId)?.name ?? 'Deleted exercise'
          const linked = isLinkedToNext(items, i)
          const linkedAbove = i > 0 && isLinkedToNext(items, i - 1)
          return (
            <li key={`${item.exerciseId}-${i}`} className="space-y-2 py-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  className="min-h-12 min-w-0 flex-1 text-left text-lg leading-tight font-bold break-words"
                  onClick={() => navigate(`/exercises/${item.exerciseId}`)}
                >
                  {name}
                </button>
                {i < items.length - 1 && !linkedAbove && (
                  <Button
                    look={linked ? 'plain' : 'outline'}
                    className="shrink-0 px-3"
                    aria-pressed={linked}
                    onClick={() => changeItems(id, (all) => toggleSuperset(all, i, newId()))}
                  >
                    {linked ? 'Superset ↓' : 'Superset?'}
                  </Button>
                )}
                {linkedAbove && <span className="shrink-0 px-3 text-muted">Superset ↑</span>}
              </div>
              <div className="flex items-center justify-between">
                <NumberStepper
                  label="sets"
                  unit={item.sets === 1 ? 'set' : 'sets'}
                  value={item.sets}
                  step={1}
                  min={1}
                  whole
                  onChange={(sets) =>
                    changeItems(id, (all) =>
                      all.map((it, j) => (j === i ? { ...it, sets: Math.max(1, sets ?? 1) } : it)),
                    )
                  }
                />
                <div className="flex gap-2">
                  <IconButton label={`Move ${name} up`} disabled={i === 0} onClick={() => moveInRoutine(id, i, -1)}>
                    <UpIcon />
                  </IconButton>
                  <IconButton
                    label={`Move ${name} down`}
                    disabled={i === items.length - 1}
                    onClick={() => moveInRoutine(id, i, 1)}
                  >
                    <DownIcon />
                  </IconButton>
                </div>
                <IconButton
                  look="danger"
                  label={`Remove ${name}`}
                  onClick={async () => showToast(`Removed ${name}`, await removeFromRoutine(routine, i))}
                >
                  <RemoveIcon />
                </IconButton>
              </div>
            </li>
          )
        })}
      </ol>
      {items.length === 0 && <p className="text-muted">No exercises yet.</p>}

      <Button
        look="danger"
        className="mt-6 w-full"
        onClick={async () => {
          const undo = await deleteRoutine(routine)
          back()
          showToast(`Deleted ${routine.name}`, undo)
        }}
      >
        Delete routine
      </Button>
    </Screen>
  )
}

export function RoutineAdd({ id }: { id: string }) {
  const { routines } = useData()
  const routine = routines.find((r) => r.id === id)
  if (!routine) return <NotFound what="routine" />
  return (
    <ExercisePicker
      title={`Add to ${routine.name}`}
      alreadyIn={routine.items.map((item) => item.exerciseId)}
      onPick={(exerciseId, name) => {
        void addToRoutine(id, exerciseId)
        showToast(`Added ${name}`)
      }}
    />
  )
}
