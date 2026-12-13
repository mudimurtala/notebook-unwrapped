import type { Config, Context } from '@netlify/functions'
import { handleNotebook } from '../lib/api'
import { liveDeps } from '../lib/deps'

// GET /api/notebooks/:slug shows the owner's notebook. DELETE removes it with everything in it.
export default (req: Request, context: Context) => handleNotebook(req, liveDeps(), context.params.slug)

export const config: Config = { path: '/api/notebooks/:slug', method: ['GET', 'DELETE'] }
