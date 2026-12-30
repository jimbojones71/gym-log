import { useEffect, useRef, useState } from 'react'
import { expireActiveTimers } from './db/activeWorkout'
import type { ActiveWorkout } from './db/types'
import { alertTimerOver, unlockAudio } from './device/alert'
import { hasDueTimer } from './logic/workout'

const TICK_MS = 250
/** Later than this and the moment has passed: show the timer as over, don't buzz. */
const TOO_LATE_MS = 1500

/** The current time, refreshed while a countdown is on screen. */
export function useNow(): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const update = () => setNow(Date.now())
    const id = setInterval(update, TICK_MS)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  return now
}

/** Watches the rest and hold timers, and buzzes when one runs out. */
export function useTimerAlerts(active: ActiveWorkout | null, sound: boolean) {
  const latest = useRef(active)
  useEffect(() => {
    latest.current = active
  }, [active])

  // Opening the app or coming back to it: anything that ended while it was away
  // is settled quietly. Never write here unless a timer really has run out. If
  // Android freezes the app partway through a write, Chrome keeps the storage
  // locked, and every later launch is stuck: https://crbug.com/598166729
  useEffect(() => {
    const settle = () => {
      if (document.hidden || !latest.current) return
      if (hasDueTimer(latest.current, Date.now())) void expireActiveTimers()
    }
    settle()
    document.addEventListener('visibilitychange', settle)
    return () => document.removeEventListener('visibilitychange', settle)
  }, [])

  useEffect(() => {
    if (!active?.rest && !active?.hold) return
    const id = setInterval(async () => {
      if (document.hidden || !hasDueTimer(active, Date.now())) return
      const ended = await expireActiveTimers()
      if (ended.some((time) => Date.now() - time < TOO_LATE_MS)) alertTimerOver(sound)
    }, TICK_MS)
    return () => clearInterval(id)
  }, [active, sound])

  useEffect(() => {
    if (!sound) return
    document.addEventListener('click', unlockAudio)
    return () => document.removeEventListener('click', unlockAudio)
  }, [sound])
}
