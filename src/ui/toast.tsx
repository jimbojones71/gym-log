import { useSyncExternalStore } from 'react'

interface Toast {
  message: string
  undo?: () => unknown
}

const SHOW_MS = 6000

let current: Toast | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function set(toast: Toast | null) {
  current = toast
  clearTimeout(timer)
  if (toast) timer = setTimeout(() => set(null), SHOW_MS)
  listeners.forEach((listener) => listener())
}

export const showToast = (message: string, undo?: Toast['undo']) => set({ message, undo })
export const dismissToast = () => set(null)

/** Rendered by Screen, just above whatever is anchored at the bottom. */
export function ToastHost() {
  const toast = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
  )
  return (
    <div role="status" className="pointer-events-none absolute inset-x-3 bottom-full z-10 pb-3">
      {toast && (
        <div className="pointer-events-auto flex min-h-14 items-center justify-between gap-3 rounded-xl bg-white pl-4 text-black">
          <span className="py-2">{toast.message}</span>
          {toast.undo && (
            <button
              type="button"
              className="min-h-14 shrink-0 px-5 text-lg font-bold underline underline-offset-4"
              onClick={() => {
                const undo = toast.undo
                dismissToast()
                void undo?.()
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  )
}
