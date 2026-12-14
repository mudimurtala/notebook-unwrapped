import type { Config, Context } from '@netlify/functions'
import { handleAsk } from '../lib/api'
import { liveDeps } from '../lib/deps'

// POST /api/notebooks/:slug/ask answers a question from fixed SQL queries ("Ask your notebook").
export default (req: Request, context: Context) => handleAsk(req, liveDeps(), context.params.slug)

export const config: Config = { path: '/api/notebooks/:slug/ask', method: ['POST'] }
