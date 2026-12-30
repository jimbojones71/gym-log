import { expect, test } from 'vitest'
import type { Routine, RoutineItem, Workout } from '../src/db/types'
import { leastRecentFirst, moveItem, tidySupersets, toggleSuperset } from '../src/logic/routines'

const items = (spec: string): RoutineItem[] =>
  // "a b* c*" is three exercises, with b and c as a superset.
  spec.split(' ').map((s) => ({
    exerciseId: s.replace('*', ''),
    sets: 3,
    supersetId: s.includes('*') ? 'ss' : null,
  }))
const show = (list: RoutineItem[]) =>
  list.map((i) => i.exerciseId + (i.supersetId ? '*' : '')).join(' ')

test('moving an exercise', () => {
  expect(show(moveItem(items('a b c'), 0, 1))).toBe('b a c')
  expect(show(moveItem(items('a b c'), 2, -1))).toBe('a c b')
  expect(show(moveItem(items('a b c'), 0, -1))).toBe('a b c')
  expect(show(moveItem(items('a b c'), 2, 1))).toBe('a b c')
})

test('moving never splits a superset', () => {
  expect(show(moveItem(items('a b* c*'), 0, 1))).toBe('b* c* a')
  expect(show(moveItem(items('a b* c*'), 1, -1))).toBe('b* c* a')
  expect(show(moveItem(items('a b* c*'), 1, 1))).toBe('a c* b*')
  expect(show(moveItem(items('b* c* a'), 1, 1))).toBe('a b* c*')
})

test('linking, unlinking and orphaned supersets', () => {
  expect(show(toggleSuperset(items('a b c'), 0, 'new'))).toBe('a* b* c')
  expect(show(toggleSuperset(items('a* b* c'), 0, 'new'))).toBe('a b c')
  expect(show(toggleSuperset(items('a* b* c'), 1, 'new'))).toBe('a b* c*')
  expect(show(tidySupersets(items('a* b')))).toBe('a b')
})

test('the least recently done routine comes first', () => {
  const routine = (id: string, order: number): Routine => ({ id, name: id, order, items: [] })
  const workout = (routineId: string, startedAt: number) => ({ routineId, startedAt }) as Workout
  const [a, b, c] = [routine('a', 0), routine('b', 1), routine('c', 2)]
  const order = (workouts: Workout[]) => leastRecentFirst([a, b, c], workouts).map((r) => r.id)

  expect(order([])).toEqual(['a', 'b', 'c'])
  expect(order([workout('a', 100)])).toEqual(['b', 'c', 'a'])
  expect(order([workout('a', 300), workout('c', 200), workout('b', 100), workout('a', 50)])).toEqual(
    ['b', 'c', 'a'],
  )
})
