import { useEffect } from 'react'

/**
 * Keeps the screen on while `on` is true. Android drops the lock whenever the
 * app is hidden, so it is requested again on return. If the phone refuses
 * (battery saver, for example) the app simply carries on without it.
 */
export function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on) return
    let lock: WakeLockSentinel | undefined
    let stopped = false

    const request = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const granted = await navigator.wakeLock.request('screen')
        if (stopped) void granted.release()
        else lock = granted
      } catch {
        // Refused or not supported.
      }
    }

    void request()
    document.addEventListener('visibilitychange', request)
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', request)
      void lock?.release()
    }
  }, [on])
}
