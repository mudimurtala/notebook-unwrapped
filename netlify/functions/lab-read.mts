import type { Config, Context } from '@netlify/functions'
import { GoogleGenAI } from '@google/genai'
import { AI_MODELS } from '../../src/core/ai-models'
import { checkReading } from '../../src/core/extract/check'
import { READ_PAGE_PROMPT } from '../../src/core/extract/prompt'
import { PageReadingSchema, pageReadingJsonSchema } from '../../src/core/extract/schema'

// POST /api/lab/read with form field "file" (a photo or a WAV voice note) and optional "model".
// Lab only: returns 404 in production so it never spends credits for the public.

const MAX_BYTES = 4_500_000
const LAB_MODELS: string[] = [AI_MODELS.fast, AI_MODELS.main]

const fail = (status: number, error: string, extra: Record<string, unknown> = {}) =>
  Response.json({ error, ...extra }, { status, headers: { 'cache-control': 'no-store' } })

export default async (req: Request, context: Context) => {
  if (context.deploy?.context === 'production') return new Response('Not found', { status: 404 })
  if (req.method !== 'POST') return fail(405, 'Send a POST request with a file.')

  const form = await req.formData()
  const file = form.get('file')
  if (!(file instanceof File)) return fail(400, 'Add a photo or a voice note in the "file" field.')
  if (file.size > MAX_BYTES) return fail(413, 'File is too large. Keep it under 4.5 MB.')

  const isImage = file.type.startsWith('image/')
  const isAudio = file.type.startsWith('audio/')
  if (!isImage && !isAudio) return fail(415, `Unsupported file type: ${file.type || 'unknown'}.`)

  const requested = String(form.get('model') ?? '')
  const model = LAB_MODELS.includes(requested) ? requested : AI_MODELS.main
  const data = Buffer.from(await file.arrayBuffer()).toString('base64')
  const started = Date.now()

  try {
    const ai = new GoogleGenAI({})
    const res = await ai.models.generateContent({
      model,
      contents: [
        {
          role: 'user',
          parts: [
            { text: isAudio ? 'This is a voice note from a trader about their sales.' : 'This is a photo of a notebook page.' },
            { inlineData: { mimeType: file.type, data } },
          ],
        },
      ],
      config: {
        systemInstruction: READ_PAGE_PROMPT,
        responseMimeType: 'application/json',
        responseJsonSchema: pageReadingJsonSchema,
        temperature: 0,
      },
    })

    const ms = Date.now() - started
    const usage = {
      input: res.usageMetadata?.promptTokenCount ?? null,
      output: res.usageMetadata?.candidatesTokenCount ?? null,
      thinking: res.usageMetadata?.thoughtsTokenCount ?? null,
    }

    let json: unknown
    try {
      json = JSON.parse(res.text ?? '')
    } catch {
      return fail(502, 'The model did not return JSON.', { model, ms, usage, raw: (res.text ?? '').slice(0, 2000) })
    }

    const parsed = PageReadingSchema.safeParse(json)
    if (!parsed.success) {
      return fail(502, 'The model reply did not match the schema.', {
        model,
        ms,
        usage,
        issues: parsed.error.issues.slice(0, 5),
        raw: (res.text ?? '').slice(0, 2000),
      })
    }

    return Response.json(
      { model, source: isAudio ? 'voice' : 'photo', ms, usage, ...checkReading(parsed.data) },
      { headers: { 'cache-control': 'no-store' } },
    )
  } catch (err) {
    return fail(502, err instanceof Error ? err.message : String(err), { model, ms: Date.now() - started })
  }
}

export const config: Config = { path: '/api/lab/read' }
