import type { Config, Context } from '@netlify/functions'
import { handleSavePageLines } from '../lib/api'
import { liveDeps } from '../lib/deps'

// PUT /api/notebooks/:slug/pages/:pageId/lines saves the trader's checked lines for that page.
export default (req: Request, context: Context) =>
  handleSavePageLines(req, liveDeps(), context.params.slug, context.params.pageId)

export const config: Config = { path: '/api/notebooks/:slug/pages/:pageId/lines', method: ['PUT'] }
