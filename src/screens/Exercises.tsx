import { useData } from '../data'
import { createExercise, deleteExercise, updateExercise } from '../db/actions'
import { TYPE_LABELS } from '../logic/format'
import { back, navigate } from '../router'
import { Button, Choice, Field, NumberStepper, TextField } from '../ui/controls'
import { Screen } from '../ui/Screen'
import { showToast } from '../ui/toast'
import { NotFound } from './NotFound'

export function Exercises() {
  const { exercises } = useData()
  const sorted = [...exercises.values()].sort((a, b) => a.name.localeCompare(b.name))
  return (
    <Screen
      title="Exercise library"
      actions={
        <Button
          look="go"
          className="min-h-14 flex-2"
          onClick={async () => navigate(`/exercises/${await createExercise('New exercise', 'weight')}`)}
        >
          New exercise
        </Button>
      }
    >
      {sorted.length === 0 && <p className="text-muted">No exercises yet.</p>}
      <ul className="divide-y divide-line">
        {sorted.map((e) => (
          <li key={e.id}>
            <button
              type="button"
              className="min-h-14 w-full py-2 text-left active:bg-raised"
              onClick={() => navigate(`/exercises/${e.id}`)}
            >
              <span className="block text-lg font-semibold">{e.name}</span>
              <span className="text-muted">
                {TYPE_LABELS[e.type]}
                {e.perSide && ', each side'}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Screen>
  )
}

export function ExerciseEdit({ id }: { id: string }) {
  const { exercises, settings } = useData()
  const exercise = exercises.get(id)
  if (!exercise) return <NotFound what="exercise" />
  return (
    <Screen
      title="Edit exercise"
      actions={
        <Button className="min-h-14 flex-1" onClick={() => navigate(`/exercises/${id}/history`)}>
          History
        </Button>
      }
    >
      <div className="space-y-6">
        <Field label="Name">
          <TextField
            aria-label="Name"
            required
            value={exercise.name}
            onSave={(name) => updateExercise(id, { name })}
          />
        </Field>
        <Field label="Type">
          <Choice
            label="Type"
            value={exercise.type}
            options={(['weight', 'bodyweight', 'hold'] as const).map((value) => ({
              value,
              label: TYPE_LABELS[value],
            }))}
            onChange={(type) => updateExercise(id, { type })}
          />
        </Field>
        <Field label="Sides">
          <Choice
            label="Sides"
            value={exercise.perSide ? 1 : 0}
            options={[
              { value: 0, label: 'Both together' },
              { value: 1, label: 'Each side' },
            ]}
            onChange={(perSide) => updateExercise(id, { perSide: perSide === 1 })}
          />
        </Field>
        {exercise.type === 'hold' ? (
          <Field label="Starting target" hint="Used until you have logged this hold once.">
            <NumberStepper
              label="seconds"
              unit="sec"
              value={exercise.holdSeconds}
              step={5}
              min={5}
              whole
              onChange={(value) => value && updateExercise(id, { holdSeconds: value })}
            />
          </Field>
        ) : (
          <Field label="Weight step" hint="How much − and + change the weight by.">
            <NumberStepper
              label="weight step"
              unit={settings.unit}
              value={exercise.weightStep}
              step={0.5}
              min={0.5}
              onChange={(value) => value && updateExercise(id, { weightStep: value })}
            />
          </Field>
        )}
        <Field label="Notes">
          <TextField
            aria-label="Notes"
            multiline
            placeholder="Seat height 4, use wedges"
            value={exercise.notes}
            onSave={(notes) => updateExercise(id, { notes })}
          />
        </Field>
        <Button
          look="danger"
          className="w-full"
          onClick={async () => {
            const undo = await deleteExercise(exercise)
            back()
            showToast(`Deleted ${exercise.name}`, undo)
          }}
        >
          Delete exercise
        </Button>
      </div>
    </Screen>
  )
}
