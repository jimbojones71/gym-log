import { useEffect, useRef, useState } from 'react'
import { useData, useResolve } from '../data'
import { updateExercise } from '../db/actions'
import {
  addExerciseToActive,
  changeActive,
  discardWorkout,
  finishWorkout,
} from '../db/activeWorkout'
import type { ActiveEntry, ActiveSet, ActiveWorkout, ExerciseType, SetPointer } from '../db/types'
import { tick } from '../device/haptics'
import { formatDate, formatSet, plural } from '../logic/format'
import {
  addSet,
  completeSet,
  countSets,
  editSet,
  findSet,
  removeEntry,
  removeSet,
  reopenSet,
  startHold,
  whatNext,
} from '../logic/workout'
import { back, goHome, navigate } from '../router'
import { Button, NumberStepper, TextField } from '../ui/controls'
import { Screen } from '../ui/Screen'
import { showToast, ToastHost } from '../ui/toast'
import { ExercisePicker } from './ExercisePicker'
import { HoldPanel, RestBar } from './TimerPanels'

export function WorkoutScreen() {
  const { active } = useData()
  // Also shown for an instant while a workout is being saved, hence the delay.
  if (!active) {
    return (
      <div className="appear-late">
        <Screen title="No workout in progress">{null}</Screen>
      </div>
    )
  }
  return <ActiveWorkoutScreen active={active} />
}

const select = (at: SetPointer | null) =>
  changeActive((w) => {
    w.current = at
  })

async function finish() {
  goHome()
  const result = await finishWorkout()
  if (!result) return
  showToast(result.saved ? 'Workout saved' : 'No sets done, so nothing was saved', async () => {
    await result.undo()
    navigate('/workout')
  })
}

async function discard() {
  goHome()
  const undo = await discardWorkout()
  showToast('Workout discarded', async () => {
    await undo()
    navigate('/workout')
  })
}

/**
 * The main screen. The list shows the whole workout; everything for the current
 * set is in the panel at the bottom, where the Done button never moves.
 */
function ActiveWorkoutScreen({ active }: { active: ActiveWorkout }) {
  const { done, total } = countSets(active)
  return (
    <div className="flex h-dvh flex-col pt-safe">
      <header className="flex items-baseline justify-between gap-4 px-4 py-2 text-muted">
        <h1 className="truncate font-bold">{active.routineName}</h1>
        <p className="shrink-0 tabular-nums">
          {done} of {plural(total, 'set')}
        </p>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-2 pb-4 motion-safe:scroll-smooth">
        {active.entries.map((entry, i) => (
          <EntryCard
            key={entry.id}
            entry={entry}
            current={active.current}
            startsSuperset={!!entry.supersetId && active.entries[i - 1]?.supersetId !== entry.supersetId}
          />
        ))}
        <div className="space-y-3 px-2 pt-6">
          <Button look="outline" className="min-h-14 w-full" onClick={() => navigate('/workout/add')}>
            Add exercise
          </Button>
          {done < total && (
            <Button className="min-h-14 w-full" onClick={finish}>
              Finish workout
            </Button>
          )}
          <Button look="danger" className="min-h-14 w-full" onClick={discard}>
            Discard workout
          </Button>
        </div>
      </main>
      <div className="relative border-t border-line bg-black">
        <ToastHost />
        {active.rest && <RestBar rest={active.rest} />}
        {active.hold ? <HoldPanel active={active} hold={active.hold} /> : <SetPanel active={active} />}
      </div>
    </div>
  )
}

// --- The list ---------------------------------------------------------------

function EntryCard({
  entry,
  current,
  startsSuperset,
}: {
  entry: ActiveEntry
  current: SetPointer | null
  startsSuperset: boolean
}) {
  const { exercises } = useData()
  const { name, type, perSide } = useResolve()(entry)
  const notes = exercises.get(entry.exerciseId)?.notes ?? ''
  const isCurrent = current?.entryId === entry.id
  const [editingNotes, setEditingNotes] = useState(false)
  const card = useRef<HTMLElement>(null)

  useEffect(() => {
    if (isCurrent) card.current?.scrollIntoView({ block: 'center' })
  }, [isCurrent])

  const removeCurrentSet = async () => {
    const undo = await changeActive((w) => w.current && removeSet(w, w.current))
    if (undo) showToast('Set removed', () => changeActive(undo))
  }
  const removeExercise = async () => {
    const undo = await changeActive((w) => removeEntry(w, entry.id))
    if (undo) showToast(`Removed ${name}`, () => changeActive(undo))
  }

  return (
    <section ref={card} className={`rounded-xl px-2 py-3 ${isCurrent ? 'bg-surface' : ''}`}>
      {startsSuperset && <p className="font-semibold text-muted">Superset with the next exercise</p>}
      <h2 className="text-lg leading-snug font-bold break-words">
        {name}
        {perSide && <span className="font-normal text-muted">, each side</span>}
      </h2>
      {notes && !editingNotes && <p className="whitespace-pre-line text-muted">{notes}</p>}

      <div className="mt-2 grid grid-cols-4 gap-2">
        {entry.sets.map((set, i) => (
          <SetChip
            key={set.id}
            set={set}
            type={type}
            number={i + 1}
            selected={set.id === current?.setId}
            onClick={() => select({ entryId: entry.id, setId: set.id })}
          />
        ))}
        {(isCurrent || entry.sets.length === 0) && (
          <Button
            look="outline"
            className="min-h-14 border-dashed px-1"
            aria-label={`Add a set of ${name}`}
            onClick={() => changeActive((w) => addSet(w, entry.id))}
          >
            + Set
          </Button>
        )}
      </div>

      {isCurrent && (
        <>
          <div className="mt-2 grid grid-cols-4 gap-2 text-base">
            <Button className="px-1" aria-label="Remove the selected set" onClick={removeCurrentSet}>
              − Set
            </Button>
            <Button className="px-1" aria-pressed={editingNotes} onClick={() => setEditingNotes(!editingNotes)}>
              Notes
            </Button>
            <Button className="px-1" onClick={() => navigate(`/exercises/${entry.exerciseId}/history`)}>
              History
            </Button>
            <Button className="px-1" aria-label={`Remove ${name}`} onClick={removeExercise}>
              Remove
            </Button>
          </div>
          {editingNotes && (
            <div className="mt-2">
              <TextField
                aria-label={`Notes for ${name}`}
                multiline
                placeholder="Kept for next time: seat height 4"
                value={notes}
                onSave={(text) => updateExercise(entry.exerciseId, { notes: text })}
              />
            </div>
          )}
        </>
      )}
    </section>
  )
}

function SetChip({
  set,
  type,
  number,
  selected,
  onClick,
}: {
  set: ActiveSet
  type: ExerciseType
  number: number
  selected: boolean
  onClick: () => void
}) {
  // "60 × 8" on two lines, so 102.5 kg still fits in a quarter of the screen.
  const [top, bottom] = formatSet(set, type).split(' × ')
  const look = set.done ? 'bg-raised text-white' : 'text-muted'
  return (
    <button
      type="button"
      aria-label={`Set ${number}, ${formatSet(set, type)}${set.done ? ', done' : ''}`}
      aria-pressed={selected}
      onClick={onClick}
      className={`relative min-h-14 rounded-xl border-2 text-lg leading-tight font-bold tabular-nums ${look} ${selected ? 'border-go text-white' : set.done ? 'border-raised' : 'border-line'}`}
    >
      {set.done && (
        <svg viewBox="0 0 24 24" className="absolute top-1 right-1 size-4 text-go" fill="none" stroke="currentColor" strokeWidth="4">
          <path d="m4 12 6 6L20 6" />
        </svg>
      )}
      <span className="block">{top}</span>
      {bottom && <span className="block">× {bottom}</span>}
    </button>
  )
}

// --- The panel --------------------------------------------------------------

function SetPanel({ active }: { active: ActiveWorkout }) {
  const { settings, exercises } = useData()
  const resolve = useResolve()
  const lastTap = useRef(0)
  const found = findSet(active, active.current)

  if (!found) {
    return (
      <div className="px-4 pt-3 pb-safe">
        <Button look="go" big onClick={finish}>
          Finish workout
        </Button>
      </div>
    )
  }

  const { entry, set, index } = found
  const at: SetPointer = { entryId: entry.id, setId: set.id }
  const { name, type, perSide } = resolve(entry)
  const lastSet = entry.last?.sets[index]
  const edit = (values: Partial<ActiveSet>) => changeActive((w) => editSet(w, at, values))
  const next = set.done ? whatNext(active, at).next : null

  const done = () => {
    // The panel moves on to the next set at once, so a bouncing thumb could
    // log two sets. Ignore a second tap that comes too fast to be meant.
    if (Date.now() - lastTap.current < 400) return
    lastTap.current = Date.now()
    tick()
    void changeActive((w) => completeSet(w, at, Date.now(), settings.restSeconds))
  }

  return (
    <div className="space-y-2 px-4 pt-3 pb-safe">
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="truncate text-xl font-bold">{name}</h2>
          <p className="shrink-0 text-lg font-semibold tabular-nums">
            Set {index + 1} of {entry.sets.length}
          </p>
        </div>
        <p className="truncate text-muted">
          {lastSet && entry.last
            ? `Last time ${formatSet(lastSet, type, settings.unit)} (${formatDate(entry.last.date)})`
            : entry.last
              ? 'Extra set, not done last time'
              : 'First time'}
          {perSide && ', each side'}
        </p>
      </div>

      {type === 'hold' ? (
        <NumberStepper
          key={set.id}
          big
          whole
          label="seconds"
          unit="sec"
          step={5}
          value={set.seconds}
          onChange={(seconds) => edit({ seconds })}
        />
      ) : (
        <>
          <NumberStepper
            key={`${set.id}-weight`}
            big
            label="weight"
            unit={type === 'bodyweight' ? `${settings.unit} added` : settings.unit}
            step={exercises.get(entry.exerciseId)?.weightStep ?? 2.5}
            value={type === 'bodyweight' ? set.weight || null : set.weight}
            onChange={(weight) => edit({ weight })}
          />
          <NumberStepper
            key={`${set.id}-reps`}
            big
            whole
            label="reps"
            unit="reps"
            step={1}
            value={set.reps}
            onChange={(reps) => edit({ reps })}
          />
        </>
      )}

      {set.done ? (
        <div className="flex gap-3">
          <Button
            look="outline"
            className="min-h-18 flex-1 text-lg"
            onClick={() => changeActive((w) => reopenSet(w, at))}
          >
            Not done
          </Button>
          <Button look="go" className="min-h-18 flex-2 text-xl font-bold" onClick={() => (next ? select(next) : finish())}>
            {next ? 'Next set' : 'Finish workout'}
          </Button>
        </div>
      ) : type === 'hold' ? (
        <div className="flex gap-3">
          <Button look="outline" className="min-h-18 flex-1 text-lg" onClick={done}>
            Done
          </Button>
          <Button
            look="go"
            className="min-h-18 flex-2 text-2xl font-bold"
            disabled={!set.seconds}
            onClick={() => {
              tick()
              void changeActive((w) => startHold(w, at, Date.now()))
            }}
          >
            Start {set.seconds}s
          </Button>
        </div>
      ) : (
        <Button look="go" big onClick={done}>
          Done
        </Button>
      )}
    </div>
  )
}

// --- Adding an exercise mid-workout -----------------------------------------

export function WorkoutAdd() {
  const { active } = useData()
  return (
    <ExercisePicker
      title="Add to this workout"
      alreadyIn={active?.entries.map((e) => e.exerciseId) ?? []}
      onPick={async (id) => {
        await addExerciseToActive(id)
        back()
      }}
    />
  )
}
