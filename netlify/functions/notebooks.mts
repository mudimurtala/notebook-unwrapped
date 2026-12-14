import type { Config } from '@netlify/functions'
import { handleCreateNotebook } from '../lib/api'
import { liveDeps } from '../lib/deps'

// POST /api/notebooks creates a notebook and returns its owner key once.
export default (req: Request) => handleCreateNotebook(req, liveDeps())

export const config: Config = { path: '/api/notebooks', method: ['POST'] }
