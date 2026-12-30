import { DataProvider, useData } from './data'
import { useWakeLock } from './device/wakeLock'
import { usePath } from './router'
import { ExerciseEdit, Exercises } from './screens/Exercises'
import { Home } from './screens/Home'
import { RoutineAdd, RoutineEdit } from './screens/RoutineEdit'
import { Routines } from './screens/Routines'
import { WorkoutAdd, WorkoutScreen } from './screens/Workout'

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
      return id ? <ExerciseEdit key={path} id={id} /> : <Exercises key={path} />
    default:
      return <Home key={path} />
  }
}

/** Things that keep running whichever screen is open. */
function Background() {
  const { active } = useData()
  useWakeLock(active !== null)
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
