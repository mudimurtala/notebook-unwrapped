import HomeScreen from './features/home/HomeScreen'
import LabPage from './features/lab/LabPage'
import NotebookScreen from './features/notebook/NotebookScreen'
import AskScreen from './features/ask/AskScreen'
import UnwrapScreen from './features/unwrap/UnwrapScreen'
import { usePath } from './lib/router'

export default function App() {
  const path = usePath()
  if (path.startsWith('/lab')) return <LabPage />
  if (/^\/sample\/?$/.test(path)) return <UnwrapScreen sample />
  if (/^\/sample\/ask\/?$/.test(path)) return <AskScreen sample />
  const ask = path.match(/^\/n\/([a-z0-9-]+)\/ask\/?$/)
  if (ask) return <AskScreen slug={ask[1]} />
  const unwrap = path.match(/^\/n\/([a-z0-9-]+)\/unwrap\/?$/)
  if (unwrap) return <UnwrapScreen slug={unwrap[1]} />
  const notebook = path.match(/^\/n\/([a-z0-9-]+)(?:\/p\/([0-9a-f-]{36}))?\/?$/)
  // Same component for the notebook and its pages, so opening a page needs no second download.
  if (notebook) return <NotebookScreen key={notebook[1]} slug={notebook[1]} pageId={notebook[2]} />
  return <HomeScreen />
}
