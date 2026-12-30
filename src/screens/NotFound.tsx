import { Screen } from '../ui/Screen'

export function NotFound({ what }: { what: string }) {
  return (
    <Screen title="Not here">
      <p className="text-muted">This {what} has been deleted.</p>
    </Screen>
  )
}
