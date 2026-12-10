import type { Config } from '@netlify/functions'
import { GoogleGenAI } from '@google/genai'
import { sql } from 'drizzle-orm'
import { db } from '../../db/index'

// GET /api/health checks the database. GET /api/health?ai=1 also makes one tiny AI Gateway call.
export default async (req: Request) => {
  const started = Date.now()
  const wantsAi = new URL(req.url).searchParams.get('ai') === '1'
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
      const ai = new GoogleGenAI({})
      const reply = await ai.models.generateContent({
        model: 'gemini-flash-lite-latest',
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
