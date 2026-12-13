import type { Config, Context } from '@netlify/functions'
import { handleReadPage } from '../lib/api'
import { liveDeps } from '../lib/deps'

// POST /api/notebooks/:slug/pages reads one photo or voice note into draft lines (counts against the daily cap).
export default (req: Request, context: Context) => handleReadPage(req, liveDeps(), context.params.slug)

export const config: Config = { path: '/api/notebooks/:slug/pages', method: ['POST'] }
