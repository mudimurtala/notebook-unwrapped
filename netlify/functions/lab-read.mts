import type { Config, Context } from '@netlify/functions'
import { AI_MODELS } from '../../src/core/ai-models'
import { fail, json, readUpload } from '../lib/http'
import { geminiReader } from '../lib/read-page'

// POST /api/lab/read with form field "file" (a photo or a WAV voice note) and optional "model".
// Lab only: returns 404 in production so it never spends credits for the public.

const LAB_MODELS: string[] = [AI_MODELS.main, AI_MODELS.strong]

export default async (req: Request, context: Context) => {
  if (context.deploy?.context === 'production') return new Response('Not found', { status: 404 })
  if (req.method !== 'POST') return fail(405, 'Send a POST request with a file.')

  const form = await req.clone().formData().catch(() => null)
  const requested = String(form?.get('model') ?? '')
  const upload = await readUpload(req)
  if ('error' in upload) return upload.error

  const model = LAB_MODELS.includes(requested) ? requested : AI_MODELS.main
  const result = await geminiReader({ data: new Uint8Array(await upload.file.arrayBuffer()), mimeType: upload.file.type, model })
  const source = upload.file.type.startsWith('audio/') ? 'voice' : 'photo'
  if (!result.ok) {
    const { ok: _ok, error, ...rest } = result
    return fail(502, error, rest)
  }
  const { ok: _ok, checked, ...rest } = result
  return json({ ...rest, source, ...checked })
}

export const config: Config = { path: '/api/lab/read' }
