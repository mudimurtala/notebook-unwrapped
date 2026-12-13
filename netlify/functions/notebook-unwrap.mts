import type { Config, Context } from '@netlify/functions'
import { handleUnwrap } from '../lib/api'
import { liveDeps } from '../lib/deps'

// POST /api/notebooks/:slug/unwrap builds the year in review: SQL facts plus words from the model.
export default (req: Request, context: Context) => handleUnwrap(req, liveDeps(), context.params.slug)

export const config: Config = { path: '/api/notebooks/:slug/unwrap', method: ['POST'] }
