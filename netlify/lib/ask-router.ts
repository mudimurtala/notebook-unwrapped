import { GoogleGenAI, ThinkingLevel, type GenerateContentConfig } from '@google/genai'
import { AskCallSchema, askCallJsonSchema, type AskCall } from '../../src/core/ask/calls'
import { estimateCredits } from '../../src/core/ai-models'

// When our own rules do not understand a question, the model may pick ONE call from a fixed menu.
// It never sees the trader's lines or numbers, only the question, today's date and the item names.

export type RouteResult = { ok: true; call: AskCall; estCredits: number | null } | { ok: false; error: string; estCredits: number | null }
export type AskRouter = (input: { question: string; items: string[]; today: string; model: string }) => Promise<RouteResult>

export const ASK_PROMPT = `You turn a Nigerian trader's question about their sales notebook (Pidgin, English, or a mix) into exactly one call from this menu. Return JSON {"call": ...}.
- total: money for one kind ("sale" or "expense"), optionally one item and a date range.
- top_items: the items with the most money for one kind, limit 1 to 5.
- item: everything about one item.
- best_day: the day with the most money for one kind.
- days: money per day for one kind in a date range.
- profit: sales minus expenses in a date range.
- unknown: anything else (advice, other shops, questions not about this notebook).
Dates are YYYY-MM-DD; use null for no limit. Today is given. Item names must be copied from the list given, or null.
"sell", "enter", "sales" mean kind "sale"; "spend", "buy", "pay", "expense", "chop money" mean kind "expense".`

/** Pure: checks the model's text, and keeps an item only if it is one of the trader's own items. */
export function parseRoute(text: string, items: string[], estCredits: number | null): RouteResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'The model did not return JSON.', estCredits }
  }
  const parsed = AskCallSchema.safeParse((raw as { call?: unknown })?.call)
  if (!parsed.success) return { ok: false, error: 'The model reply did not match the menu.', estCredits }
  const call = parsed.data
  const known = (name: string | null) => (name ? (items.find((i) => i.toLowerCase().trim() === name.toLowerCase().trim()) ?? null) : null)
  if (call.tool === 'item') {
    const item = known(call.item)
    return item ? { ok: true, call: { ...call, item }, estCredits } : { ok: true, call: { tool: 'unknown' }, estCredits }
  }
  if (call.tool === 'total') return { ok: true, call: { ...call, item: known(call.item) }, estCredits }
  return { ok: true, call, estCredits }
}

export const geminiRouter: AskRouter = async ({ question, items, today, model }) => {
  const ai = new GoogleGenAI({})
  const base: GenerateContentConfig = { systemInstruction: ASK_PROMPT, responseMimeType: 'application/json', responseJsonSchema: askCallJsonSchema, temperature: 0 }
  const contents = [{ role: 'user', parts: [{ text: JSON.stringify({ today, items: items.slice(0, 150), question }) }] }]
  try {
    let res
    try {
      res = await ai.models.generateContent({ model, contents, config: { ...base, thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } } })
    } catch (err) {
      if (!/thinking/i.test(err instanceof Error ? err.message : String(err))) throw err
      res = await ai.models.generateContent({ model, contents, config: base })
    }
    const est = estimateCredits(model, {
      input: res.usageMetadata?.promptTokenCount ?? null,
      output: res.usageMetadata?.candidatesTokenCount ?? null,
      thinking: res.usageMetadata?.thoughtsTokenCount ?? null,
    })
    return parseRoute(res.text ?? '', items, est)
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err), estCredits: null }
  }
}
