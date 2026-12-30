import { DataProvider } from './data'
import { usePath } from './router'
import { ExerciseEdit, Exercises } from './screens/Exercises'
import { RoutineAdd, RoutineEdit } from './screens/RoutineEdit'
import { Routines } from './screens/Routines'

function CurrentScreen() {
  const path = usePath()
  const [, section, id = '', sub] = path.split('/')
  switch (section) {
    case 'exercises':
      return id ? <ExerciseEdit key={path} id={id} /> : <Exercises key={path} />
    case 'routines':
      if (sub === 'add') return <RoutineAdd key={path} id={id} />
      return id ? <RoutineEdit key={path} id={id} /> : <Routines key={path} />
    default:
      return <Routines key={path} />
  }
}

export function App() {
  return (
    <DataProvider>
      <CurrentScreen />
    </DataProvider>
  )
}
