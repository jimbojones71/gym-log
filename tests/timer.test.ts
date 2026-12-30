import { expect, test } from 'vitest'
import { formatClock } from '../src/logic/format'
import { adjustRest, isOver, remainingMs, remainingSeconds, startRest } from '../src/logic/timer'

const NOW = 1_800_000_000_000

test('remaining time comes from the end time, however late we look', () => {
  const rest = startRest('set', 90, NOW)
  expect(remainingMs(rest.endTime, NOW)).toBe(90_000)
  expect(remainingMs(rest.endTime, NOW + 30_500)).toBe(59_500)
  expect(remainingMs(rest.endTime, NOW + 90_000)).toBe(0)
  expect(remainingMs(rest.endTime, NOW + 3_600_000)).toBe(0)
})

test('the clock starts at the full time and only shows 0:00 once it is over', () => {
  const { endTime } = startRest('set', 90, NOW)
  const clock = (after: number) => formatClock(remainingSeconds(endTime, NOW + after))
  expect(clock(0)).toBe('1:30')
  expect(clock(1)).toBe('1:30')
  expect(clock(1000)).toBe('1:29')
  expect(clock(89_999)).toBe('0:01')
  expect(isOver(endTime, NOW + 89_999)).toBe(false)
  expect(clock(90_000)).toBe('0:00')
  expect(isOver(endTime, NOW + 90_000)).toBe(true)
})

test('+30s and −30s', () => {
  const rest = startRest('set', 90, NOW)
  expect(adjustRest(rest, 30, NOW + 10_000)!.endTime).toBe(NOW + 120_000)
  expect(adjustRest(rest, -30, NOW + 10_000)!.endTime).toBe(NOW + 60_000)
  // Less than 30s left: −30s ends the rest.
  expect(adjustRest(rest, -30, NOW + 70_000)).toBeNull()
})

test('+30s after the rest is over counts from now and can alert again', () => {
  const over = { ...startRest('set', 90, NOW), alerted: true }
  expect(adjustRest(over, 30, NOW + 100_000)).toMatchObject({
    endTime: NOW + 130_000,
    alerted: false,
  })
})
