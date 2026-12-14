import type { Config, Context } from '@netlify/functions'
import { handleDeletePage } from '../lib/api'
import { liveDeps } from '../lib/deps'

// DELETE /api/notebooks/:slug/pages/:pageId removes a page and its lines, so a trader can read it again.
export default (req: Request, context: Context) => handleDeletePage(req, liveDeps(), context.params.slug, context.params.pageId)

export const config: Config = { path: '/api/notebooks/:slug/pages/:pageId', method: ['DELETE'] }
