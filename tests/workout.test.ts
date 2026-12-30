import { expect, test } from 'vitest'
import type { ActiveWorkout, Exercise, Routine, RoutineItem, Workout } from '../src/db/types'
import { lastTimeFor } from '../src/logic/lastTime'
import {
  addSet,
  buildWorkout,
  completeSet,
  countSets,
  DEFAULT_REPS,
  editSet,
  expireTimers,
  findSet,
  removeEntry,
  removeSet,
  reopenSet,
  startHold,
  stopHold,
  toHistory,
} from '../src/logic/workout'

const NOW = 1_800_000_000_000

const exercise = (id: string, extra: Partial<Exercise> = {}): Exercise => ({
  id,
  name: id,
  type: 'weight',
  perSide: false,
  weightStep: 2.5,
  holdSeconds: 30,
  notes: '',
  ...extra,
})
const library = new Map(
  [
    exercise('squat'),
    exercise('press'),
    exercise('curl'),
    exercise('triceps'),
    exercise('pull-up', { type: 'bodyweight' }),
    exercise('plank', { type: 'hold' }),
    exercise('copenhagen', { type: 'hold', perSide: true }),
  ].map((e) => [e.id, e]),
)

function start(ids: string[], { sets = 2, superset = [] as string[], history = [] as Workout[] } = {}) {
  const items: RoutineItem[] = ids.map((exerciseId) => ({
    exerciseId,
    sets,
    supersetId: superset.includes(exerciseId) ? 'ss' : null,
  }))
  const routine: Routine = { id: 'r', name: 'Day A', order: 0, items }
  return buildWorkout(routine, library, history, NOW)
}

const past = (startedAt: number, exerciseId: string, sets: [number | null, number][]): Workout => ({
  id: `w${startedAt}`,
  routineId: 'other',
  routineName: 'Other',
  startedAt,
  finishedAt: startedAt + 1,
  entries: [
    {
      exerciseId,
      name: exerciseId,
      type: 'weight',
      perSide: false,
      sets: sets.map(([weight, reps]) => ({ weight, reps, seconds: null })),
    },
  ],
})

/** Where the workout is, as "exercise set-number". */
function at(workout: ActiveWorkout) {
  const found = findSet(workout, workout.current)
  return found && `${found.entry.exerciseId} ${found.index + 1}`
}
const done = (workout: ActiveWorkout, now = NOW) => completeSet(workout, workout.current!, now, 90)

test('last time: newest workout with that exercise, whatever the routine or order', () => {
  const history = [
    past(100, 'squat', [[50, 5]]),
    past(300, 'squat', [
      [60, 5],
      [62.5, 4],
    ]),
    past(200, 'squat', [[55, 5]]),
    past(400, 'press', [[30, 8]]),
  ]
  expect(lastTimeFor('squat', history)).toEqual({
    date: 300,
    sets: [
      { weight: 60, reps: 5, seconds: null },
      { weight: 62.5, reps: 4, seconds: null },
    ],
  })
  expect(lastTimeFor('curl', history)).toBeNull()
})

test('sets are pre-filled from last time, and extra sets copy the last one', () => {
  const history = [
    past(100, 'squat', [
      [60, 5],
      [62.5, 4],
    ]),
  ]
  const [entry] = start(['squat'], { sets: 3, history }).entries
  expect(entry!.sets.map((s) => [s.weight, s.reps])).toEqual([
    [60, 5],
    [62.5, 4],
    [62.5, 4],
  ])
})

test('with no history: weight is blank, and later sets follow the first one', () => {
  const w = start(['squat'], { sets: 3 })
  const [first, second, third] = w.entries[0]!.sets
  expect([first!.weight, first!.reps]).toEqual([null, DEFAULT_REPS])

  editSet(w, { entryId: w.entries[0]!.id, setId: third!.id }, { reps: 3 })
  editSet(w, w.current!, { weight: 40, reps: 8 })
  done(w)
  expect([second!.weight, second!.reps]).toEqual([40, 8])
  expect([third!.weight, third!.reps]).toEqual([null, 3]) // changed by hand, so left alone
})

test('done moves through the exercise, then on, then back to skipped ones', () => {
  const w = start(['squat', 'press'])
  w.current = { entryId: w.entries[1]!.id, setId: w.entries[1]!.sets[0]!.id }
  const order = [at(w)]
  while (w.current) {
    done(w)
    order.push(at(w))
  }
  expect(order).toEqual(['press 1', 'press 2', 'squat 1', 'squat 2', null])
  expect(w.rest).toBeNull() // nothing left to rest for
  expect(countSets(w)).toEqual({ done: 4, total: 4 })
})

test('a superset alternates, and only rests after both exercises', () => {
  const w = start(['curl', 'triceps', 'squat'], { superset: ['curl', 'triceps'] })
  const log: string[] = []
  for (let i = 0; i < 4; i++) {
    done(w)
    log.push(`${at(w)}${w.rest ? ' after rest' : ''}`)
  }
  expect(log).toEqual(['triceps 1', 'curl 2 after rest', 'triceps 2', 'squat 1 after rest'])
})

test('done starts the rest timer, and tapping it twice changes nothing', () => {
  const w = start(['squat'])
  const first = w.current!
  done(w)
  expect(w.rest).toMatchObject({ endTime: NOW + 90_000, alerted: false })
  completeSet(w, first, NOW + 300, 90)
  expect(w.rest!.endTime).toBe(NOW + 90_000)
  expect(countSets(w).done).toBe(1)

  reopenSet(w, first)
  expect(w.rest).toBeNull()
  expect(w.current).toEqual(first)
})

test('adding and removing sets and exercises, with undo', () => {
  const w = start(['squat', 'press'])
  editSet(w, w.current!, { weight: 80 })
  addSet(w, w.entries[0]!.id)
  expect(at(w)).toBe('squat 3')

  const before = structuredClone(w)
  removeSet(w, { entryId: w.entries[0]!.id, setId: w.entries[0]!.sets[2]!.id })!(w)
  expect(w).toEqual(before)
  removeEntry(w, w.entries[0]!.id)!(w)
  expect(w).toEqual(before)

  removeEntry(w, w.entries[0]!.id)
  expect(at(w)).toBe('press 1')
})

test('a hold logs itself when it runs out, and the rest counts from that moment', () => {
  const w = start(['plank'])
  startHold(w, w.current!, NOW)
  expect(expireTimers(w, NOW + 29_999, 90)).toEqual([])
  // The phone was locked and only woke up 10 seconds late.
  expect(expireTimers(w, NOW + 40_000, 90)).toEqual([NOW + 30_000])
  expect(w.entries[0]!.sets[0]).toMatchObject({ done: true, seconds: 30 })
  expect(w.hold).toBeNull()
  expect(w.rest!.endTime).toBe(NOW + 120_000)

  expect(expireTimers(w, NOW + 120_000, 90)).toEqual([NOW + 120_000])
  expect(w.rest!.alerted).toBe(true)
  expect(expireTimers(w, NOW + 130_000, 90)).toEqual([]) // alerts once
})

test('a per-side hold runs once for each side before it is logged', () => {
  const w = start(['copenhagen'])
  startHold(w, w.current!, NOW)
  expireTimers(w, NOW + 30_000, 90)
  expect(w.hold).toMatchObject({ side: 1, endTime: null })
  expect(countSets(w).done).toBe(0)

  startHold(w, w.current!, NOW + 45_000)
  expect(w.hold).toMatchObject({ side: 2, endTime: NOW + 75_000 })
  expireTimers(w, NOW + 75_000, 90)
  expect(countSets(w).done).toBe(1)
})

test('stopping a hold early logs the seconds held', () => {
  const w = start(['plank'])
  startHold(w, w.current!, NOW)
  stopHold(w, NOW + 21_000, 90, false)
  expect(w.entries[0]!.sets[0]).toMatchObject({ done: true, seconds: 21 })
})

test('stopping the first side early makes the second side match it', () => {
  const w = start(['copenhagen'])
  startHold(w, w.current!, NOW)
  stopHold(w, NOW + 21_000, 90, true)
  expect(countSets(w).done).toBe(0)
  startHold(w, w.current!, NOW + 30_000)
  expect(w.hold).toMatchObject({ side: 2, endTime: NOW + 51_000 })
  expireTimers(w, NOW + 51_000, 90)
  expect(w.entries[0]!.sets[0]).toMatchObject({ done: true, seconds: 21 })
})

test('finishing keeps only the sets that were done', () => {
  const w = start(['squat', 'pull-up', 'plank'])
  editSet(w, w.current!, { weight: 60, reps: 5 })
  done(w)
  w.current = { entryId: w.entries[1]!.id, setId: w.entries[1]!.sets[0]!.id }
  editSet(w, w.current, { weight: 0, reps: 8 })
  done(w)

  const saved = toHistory(w, library, NOW + 1000)!
  expect(saved).toMatchObject({ id: w.workoutId, routineId: 'r', routineName: 'Day A' })
  expect(saved.entries.map((e) => [e.exerciseId, e.sets])).toEqual([
    ['squat', [{ weight: 60, reps: 5, seconds: null }]],
    ['pull-up', [{ weight: null, reps: 8, seconds: null }]],
  ])
  expect(toHistory(start(['squat']), library, NOW)).toBeNull()
})
