import { useData, useResolve } from '../data'
import { changeActive } from '../db/activeWorkout'
import type { ActiveWorkout, HoldTimer, RestTimer } from '../db/types'
import { tick } from '../device/haptics'
import { formatClock } from '../logic/format'
import { adjustRest, isOver, remainingMs, remainingSeconds } from '../logic/timer'
import { findSet, startHold, stopHold } from '../logic/workout'
import { useNow } from '../timers'
import { Button } from '../ui/controls'

/** The rest countdown, on top of the set panel so that Done stays where it is. */
export function RestBar({ rest }: { rest: RestTimer }) {
  const now = useNow()
  const over = isOver(rest.endTime, now)
  const adjust = (by: number) =>
    changeActive((w) => {
      if (w.rest) w.rest = adjustRest(w.rest, by, Date.now())
    })
  const clear = () =>
    changeActive((w) => {
      w.rest = null
    })

  if (over) {
    return (
      <div className="flex items-center gap-2 bg-rest px-4 py-2 text-black">
        <p role="timer" className="min-w-0 flex-1 text-2xl leading-tight font-bold tabular-nums">
          Rest over
          <span className="ml-2 text-lg font-semibold whitespace-nowrap">
            {formatClock((now - rest.endTime) / 1000)} ago
          </span>
        </p>
        <Button className="min-h-14" onClick={() => adjust(30)}>
          +30s
        </Button>
        <Button className="min-h-14" onClick={clear}>
          Clear
        </Button>
      </div>
    )
  }
  return (
    <div>
      <div className="h-1.5 bg-raised">
        <div
          className="h-full bg-rest"
          style={{ width: `${(100 * remainingMs(rest.endTime, now)) / rest.durationMs}%` }}
        />
      </div>
      <div className="flex items-center gap-2 px-4 pt-2">
        <p role="timer" aria-label="Rest" className="flex-1 text-5xl leading-none font-bold text-rest tabular-nums">
          {formatClock(remainingSeconds(rest.endTime, now))}
        </p>
        <Button className="min-h-14 px-3" onClick={() => adjust(-30)}>
          −30s
        </Button>
        <Button className="min-h-14 px-3" onClick={() => adjust(30)}>
          +30s
        </Button>
        <Button className="min-h-14 px-3" onClick={clear}>
          Skip
        </Button>
      </div>
    </div>
  )
}

/** Takes over the panel while a timed hold is running. */
export function HoldPanel({ active, hold }: { active: ActiveWorkout; hold: HoldTimer }) {
  const now = useNow()
  const { settings } = useData()
  const resolve = useResolve()
  const found = findSet(active, hold)
  if (!found) return null
  const { name, perSide } = resolve(found.entry)
  const seconds = hold.endTime ? remainingSeconds(hold.endTime, now) : hold.durationMs / 1000

  return (
    <div className="space-y-2 px-4 pt-3 pb-safe">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="truncate text-xl font-bold">{name}</h2>
        <p className="shrink-0 text-lg font-semibold tabular-nums">
          Set {found.index + 1}
          {perSide ? `, side ${hold.side === 1 && hold.endTime ? 1 : 2} of 2` : ` of ${found.entry.sets.length}`}
        </p>
      </div>
      <p
        role="timer"
        className={`py-3 text-center text-8xl leading-none font-bold tabular-nums ${hold.endTime ? 'text-rest' : 'text-muted'}`}
      >
        {formatClock(seconds)}
      </p>
      <div className="flex gap-3">
        <Button
          look="outline"
          className="min-h-18 flex-1 text-lg"
          onClick={() =>
            changeActive((w) => {
              w.hold = null
            })
          }
        >
          Cancel
        </Button>
        {hold.endTime ? (
          <Button
            className="min-h-18 flex-2 text-xl"
            onClick={() => {
              tick()
              void changeActive((w) => stopHold(w, Date.now(), settings.restSeconds, perSide))
            }}
          >
            Stop early
          </Button>
        ) : (
          <Button
            look="go"
            className="min-h-18 flex-2 text-xl font-bold"
            onClick={() => {
              tick()
              void changeActive((w) => startHold(w, hold, Date.now()))
            }}
          >
            Start side 2
          </Button>
        )}
      </div>
    </div>
  )
}
