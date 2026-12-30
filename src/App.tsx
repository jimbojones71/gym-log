import { DataProvider, useData } from './data'
import { useWakeLock } from './device/wakeLock'
import { usePath } from './router'
import { ExerciseEdit, Exercises } from './screens/Exercises'
import { ExerciseHistory, History, WorkoutDetail } from './screens/History'
import { Home } from './screens/Home'
import { RoutineAdd, RoutineEdit } from './screens/RoutineEdit'
import { Routines } from './screens/Routines'
import { Settings } from './screens/Settings'
import { WorkoutAdd, WorkoutScreen } from './screens/Workout'
import { useTimerAlerts } from './timers'

function CurrentScreen() {
  const path = usePath()
  const [, section, id = '', sub] = path.split('/')
  switch (section) {
    case 'workout':
      return id === 'add' ? <WorkoutAdd key={path} /> : <WorkoutScreen key={path} />
    case 'routines':
      if (sub === 'add') return <RoutineAdd key={path} id={id} />
      return id ? <RoutineEdit key={path} id={id} /> : <Routines key={path} />
    case 'exercises':
      if (sub === 'history') return <ExerciseHistory key={path} id={id} />
      return id ? <ExerciseEdit key={path} id={id} /> : <Exercises key={path} />
    case 'history':
      return id ? <WorkoutDetail key={path} id={id} /> : <History key={path} />
    case 'settings':
      return <Settings key={path} />
    default:
      return <Home key={path} />
  }
}

/** Things that keep running whichever screen is open. */
function Background() {
  const { active, settings } = useData()
  useWakeLock(active !== null)
  useTimerAlerts(active, settings.sound)
  return null
}

export function App() {
  return (
    <DataProvider>
      <Background />
      <CurrentScreen />
    </DataProvider>
  )
}
