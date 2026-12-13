import HomeScreen from './features/home/HomeScreen'
import LabPage from './features/lab/LabPage'
import NotebookScreen from './features/notebook/NotebookScreen'
import { usePath } from './lib/router'

export default function App() {
  const path = usePath()
  if (path.startsWith('/lab')) return <LabPage />
  const notebook = path.match(/^\/n\/([a-z0-9-]+)(?:\/p\/([0-9a-f-]{36}))?\/?$/)
  // Same component for the notebook and its pages, so opening a page needs no second download.
  if (notebook) return <NotebookScreen slug={notebook[1]} pageId={notebook[2]} />
  return <HomeScreen />
}
