import { GoogleGenAI, ThinkingLevel, type GenerateContentConfig } from '@google/genai'
import { estimateCredits, type TokenUsage } from '../../src/core/ai-models'
import type { Facts } from '../../src/core/unwrap/facts'
import { STORY_PROMPT, storyRequest, WrittenStorySchema, writtenStoryJsonSchema, type Language, type WrittenStory } from '../../src/core/unwrap/story'

// The model writes words for the unwrap slides. It gets the plan and the formatted numbers, never the raw lines.

export type WriteResult =
  | { ok: true; written: WrittenStory; model: string; estCredits: number | null }
  | { ok: false; error: string; model: string; estCredits: number | null }

export type StoryWriter = (input: { facts: Facts; language: Language; model: string }) => Promise<WriteResult>

/** Pure: checks the model's text against the schema. */
export function parseStoryText(text: string, model: string, estCredits: number | null): WriteResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'The model did not return JSON.', model, estCredits }
  }
  const parsed = WrittenStorySchema.safeParse(raw)
  if (!parsed.success) return { ok: false, error: 'The model reply did not match the schema.', model, estCredits }
  return { ok: true, written: parsed.data, model, estCredits }
}

export const geminiWriter: StoryWriter = async ({ facts, language, model }) => {
  const ai = new GoogleGenAI({})
  const base: GenerateContentConfig = {
    systemInstruction: STORY_PROMPT,
    responseMimeType: 'application/json',
    responseJsonSchema: writtenStoryJsonSchema,
    temperature: 0.8,
  }
  const request = (config: GenerateContentConfig) =>
    ai.models.generateContent({ model, contents: [{ role: 'user', parts: [{ text: JSON.stringify(storyRequest(facts, language)) }] }], config })
  try {
    let res
    try {
      res = await request({ ...base, thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } })
    } catch (err) {
      if (!/thinking/i.test(err instanceof Error ? err.message : String(err))) throw err
      res = await request(base)
    }
    const usage: TokenUsage = {
      input: res.usageMetadata?.promptTokenCount ?? null,
      output: res.usageMetadata?.candidatesTokenCount ?? null,
      thinking: res.usageMetadata?.thoughtsTokenCount ?? null,
    }
    return parseStoryText(res.text ?? '', model, estimateCredits(model, usage))
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err), model, estCredits: null }
  }
}
