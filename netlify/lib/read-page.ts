import { GoogleGenAI, ThinkingLevel, type GenerateContentConfig } from '@google/genai'
import { estimateCredits, type TokenUsage } from '../../src/core/ai-models'
import { checkReading, type CheckedReading } from '../../src/core/extract/check'
import { READ_PAGE_PROMPT } from '../../src/core/extract/prompt'
import { fromWire, WirePageSchema, wirePageJsonSchema } from '../../src/core/extract/schema'

// The one place that sends a page or voice note to the model. Used by the lab and the real app.

export type ReadInput = { data: Uint8Array; mimeType: string; model: string }

type ReadMeta = { model: string; ms: number; usage: TokenUsage; estCredits: number | null }

export type ReadResult =
  | (ReadMeta & { ok: true; checked: CheckedReading })
  | (ReadMeta & { ok: false; error: string; raw?: string; issues?: unknown })

export type PageReader = (input: ReadInput) => Promise<ReadResult>

/** Turns raw model text into a checked reading, or a clear failure. Pure, so it is unit tested. */
export function parseModelText(text: string, meta: ReadMeta): ReadResult {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return { ...meta, ok: false, error: 'The model did not return JSON.', raw: text.slice(0, 2000) }
  }
  const parsed = WirePageSchema.safeParse(json)
  if (!parsed.success) {
    return { ...meta, ok: false, error: 'The model reply did not match the schema.', issues: parsed.error.issues.slice(0, 5), raw: text.slice(0, 2000) }
  }
  return { ...meta, ok: true, checked: checkReading(fromWire(parsed.data)) }
}

export const geminiReader: PageReader = async ({ data, mimeType, model }) => {
  const started = Date.now()
  const isAudio = mimeType.startsWith('audio/')
  const ai = new GoogleGenAI({})
  const baseConfig: GenerateContentConfig = {
    systemInstruction: READ_PAGE_PROMPT,
    responseMimeType: 'application/json',
    responseJsonSchema: wirePageJsonSchema,
    temperature: 0,
  }
  const request = (config: GenerateContentConfig) =>
    ai.models.generateContent({
      model,
      contents: [
        {
          role: 'user',
          parts: [
            { text: isAudio ? 'This is a voice note from a trader about their sales.' : 'This is a photo of a notebook page.' },
            { inlineData: { mimeType, data: Buffer.from(data).toString('base64') } },
          ],
        },
      ],
      config,
    })

  try {
    // Thinking tokens bill as output and were over half the cost of a read, so keep them minimal (ADR 0007).
    let res
    try {
      res = await request({ ...baseConfig, thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } })
    } catch (err) {
      if (!/thinking/i.test(err instanceof Error ? err.message : String(err))) throw err
      res = await request(baseConfig)
    }
    const usage: TokenUsage = {
      input: res.usageMetadata?.promptTokenCount ?? null,
      output: res.usageMetadata?.candidatesTokenCount ?? null,
      thinking: res.usageMetadata?.thoughtsTokenCount ?? null,
    }
    return parseModelText(res.text ?? '', { model, ms: Date.now() - started, usage, estCredits: estimateCredits(model, usage) })
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
      model,
      ms: Date.now() - started,
      usage: { input: null, output: null, thinking: null },
      estCredits: null,
    }
  }
}
