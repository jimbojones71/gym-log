import { useState } from 'react'
import { useData } from '../data'
import { createExercise } from '../db/actions'
import type { ExerciseType } from '../db/types'
import { TYPE_LABELS } from '../logic/format'
import { back } from '../router'
import { Button } from '../ui/controls'
import { ToastHost } from '../ui/toast'

const TYPES: ExerciseType[] = ['weight', 'bodyweight', 'hold']

/** Pick from the library, or type a new name and choose its type to create it. */
export function ExercisePicker({
  title,
  alreadyIn,
  onPick,
}: {
  title: string
  alreadyIn: string[]
  onPick: (exerciseId: string, name: string) => void
}) {
  const { exercises } = useData()
  const [search, setSearch] = useState('')
  const name = search.trim()
  const all = [...exercises.values()].sort((a, b) => a.name.localeCompare(b.name))
  const matches = all.filter((e) => e.name.toLowerCase().includes(name.toLowerCase()))
  const isNew = name !== '' && !all.some((e) => e.name.toLowerCase() === name.toLowerCase())

  return (
    <div className="flex h-dvh flex-col pt-safe">
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-4 pb-4">
        <h1 className="pt-6 pb-4 text-3xl font-bold break-words">{title}</h1>
        <ul className="divide-y divide-line">
          {matches.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                className="flex min-h-14 w-full items-center justify-between gap-3 py-2 text-left text-lg active:bg-raised"
                onClick={() => onPick(e.id, e.name)}
              >
                {e.name}
                {alreadyIn.includes(e.id) && <span className="shrink-0 text-base text-muted">Added</span>}
              </button>
            </li>
          ))}
        </ul>
        {matches.length === 0 && <p className="text-muted">Nothing in the library matches.</p>}
      </main>
      <div className="relative space-y-3 border-t border-line px-4 pt-3 pb-safe">
        <ToastHost />
        {isNew && (
          <div className="space-y-2">
            <p>
              Create <b>{name}</b> as:
            </p>
            <div className="flex gap-2">
              {TYPES.map((type) => (
                <Button
                  key={type}
                  look="go"
                  className="flex-1 px-2 leading-tight"
                  onClick={async () => {
                    const id = await createExercise(name, type)
                    setSearch('')
                    onPick(id, name)
                  }}
                >
                  {TYPE_LABELS[type]}
                </Button>
              ))}
            </div>
          </div>
        )}
        <div className="flex gap-3">
          <Button look="outline" className="min-h-14" onClick={back}>
            Back
          </Button>
          <input
            type="text"
            aria-label="Search or type a new name"
            placeholder="Search or type a new name"
            autoComplete="off"
            className="min-h-14 min-w-0 flex-1 rounded-xl border-2 border-line bg-surface px-4 text-lg outline-none placeholder:text-muted focus:border-white"
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
          />
        </div>
      </div>
    </div>
  )
}
