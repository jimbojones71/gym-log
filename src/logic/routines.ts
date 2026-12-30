import type { Routine, RoutineItem, Workout } from '../db/types'

/** Splits items into blocks that move together: a superset pair, or one exercise. */
function toBlocks(items: RoutineItem[]): RoutineItem[][] {
  const blocks: RoutineItem[][] = []
  for (const item of items) {
    const previous = blocks.at(-1)
    if (item.supersetId && previous?.[0]?.supersetId === item.supersetId) previous.push(item)
    else blocks.push([item])
  }
  return blocks
}

function swap<T>(list: T[], a: number, b: number) {
  const first = list[a]
  const second = list[b]
  if (first === undefined || second === undefined) return
  list[a] = second
  list[b] = first
}

/**
 * Moves an exercise up or down. Inside a superset the two swap places; at its
 * edge the whole pair moves, so reordering never splits one.
 */
export function moveItem(items: RoutineItem[], index: number, by: -1 | 1): RoutineItem[] {
  const blocks = toBlocks(items)
  let start = 0
  for (let b = 0; b < blocks.length; b++) {
    const block = blocks[b]!
    if (index < start + block.length) {
      const inside = index - start
      if (block[inside + by]) swap(block, inside, inside + by)
      else swap(blocks, b, b + by)
      break
    }
    start += block.length
  }
  return blocks.flat()
}

/** Drops superset ids that no longer have a partner next to them. */
export function tidySupersets(items: RoutineItem[]): RoutineItem[] {
  return toBlocks(items).flatMap((block) =>
    block.length === 1 ? [{ ...block[0]!, supersetId: null }] : block,
  )
}

export function isLinkedToNext(items: RoutineItem[], index: number): boolean {
  const id = items[index]?.supersetId
  return !!id && items[index + 1]?.supersetId === id
}

/** Links an exercise with the one after it, or unlinks them if they already are. */
export function toggleSuperset(items: RoutineItem[], index: number, newId: string): RoutineItem[] {
  const supersetId = isLinkedToNext(items, index) ? null : newId
  return tidySupersets(
    items.map((item, i) => (i === index || i === index + 1 ? { ...item, supersetId } : item)),
  )
}

export function lastDone(routineId: string, workouts: Workout[]): number | null {
  const dates = workouts.filter((w) => w.routineId === routineId).map((w) => w.startedAt)
  return dates.length ? Math.max(...dates) : null
}

/** Least recently done first; never done counts as longest ago. */
export function leastRecentFirst(routines: Routine[], workouts: Workout[]): Routine[] {
  return routines
    .map((routine) => ({ routine, last: lastDone(routine.id, workouts) ?? -Infinity }))
    .sort((a, b) => (a.last === b.last ? a.routine.order - b.routine.order : a.last - b.last))
    .map(({ routine }) => routine)
}
