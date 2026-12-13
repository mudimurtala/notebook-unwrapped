import HomeScreen from './features/home/HomeScreen'
import LabPage from './features/lab/LabPage'
import NotebookScreen from './features/notebook/NotebookScreen'
import { usePath } from './lib/router'

export default function App() {
  const path = usePath()
  if (path.startsWith('/lab')) return <LabPage />
  const notebook = path.match(/^\/n\/([a-z0-9-]+)\/?$/)
  if (notebook) return <NotebookScreen slug={notebook[1]} />
  return <HomeScreen />
}
