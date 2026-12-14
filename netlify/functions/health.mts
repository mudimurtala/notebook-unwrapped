import type { Config, Context } from '@netlify/functions'
import { GoogleGenAI } from '@google/genai'
import { sql } from 'drizzle-orm'
import { db } from '../../db/index'
import { pickHealthModel } from '../../src/core/ai-models'

// GET /api/health checks the database. On a deploy preview, GET /api/health?ai=1 also makes one tiny
// AI Gateway call (add &model=<id> to try another allowed model, see src/core/ai-models.ts).
// Production never makes that call, so nobody outside can spend credits through this endpoint.
export default async (req: Request, context: Context) => {
  const started = Date.now()
  const params = new URL(req.url).searchParams
  const wantsAi = params.get('ai') === '1' && context.deploy?.context !== 'production'
  const result: Record<string, unknown> = {
    app: 'notebook-unwrapped',
    time: new Date().toISOString(),
  }

  try {
    await db.execute(sql`select 1`)
    result.database = 'ok'
  } catch (err) {
    result.database = 'error'
    result.databaseError = err instanceof Error ? err.message : String(err)
  }

  result.aiGatewayConfigured = Boolean(process.env.NETLIFY_AI_GATEWAY_KEY || process.env.GEMINI_API_KEY)

  if (wantsAi) {
    try {
      const model = pickHealthModel(params.get('model'))
      result.model = model
      const ai = new GoogleGenAI({})
      const reply = await ai.models.generateContent({
        model,
        contents: 'Reply with the single word OK.',
      })
      result.ai = 'ok'
      result.aiReply = (reply.text ?? '').trim().slice(0, 20)
    } catch (err) {
      result.ai = 'error'
      result.aiError = err instanceof Error ? err.message : String(err)
    }
  }

  result.ms = Date.now() - started
  const healthy = result.database === 'ok' && (!wantsAi || result.ai === 'ok')
  return Response.json(result, {
    status: healthy ? 200 : 503,
    headers: { 'cache-control': 'no-store' },
  })
}

export const config: Config = { path: '/api/health' }
