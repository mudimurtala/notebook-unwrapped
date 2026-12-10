// One place for every model id we use through Netlify AI Gateway (ADR 0005, ADR 0007).
// Use exact ids from the Gateway's model list. Aliases such as "-latest" can fail upstream.

export const AI_MODELS = {
  /** Cheapest: health checks and tiny jobs. */
  fast: 'gemini-3.1-flash-lite',
  /** Default for reading pages and voice notes, writing stories and tool calling. Run with minimal thinking. */
  main: 'gemini-3.5-flash-lite',
  /** Only to re-read a page the main model was unsure about. About 6x the cost of main. */
  strong: 'gemini-3.5-flash',
} as const

/** Netlify AI Gateway prices in USD per million tokens (checked 2026-12-10). Thinking tokens bill as output. */
export const PRICES_PER_MILLION: Record<string, { input: number; output: number }> = {
  'gemini-3.5-flash': { input: 1.5, output: 9 },
  'gemini-3.5-flash-lite': { input: 0.3, output: 2.5 },
  'gemini-3.1-flash-lite': { input: 0.25, output: 1.5 },
  'gemini-3-flash-preview': { input: 0.5, output: 3 },
}

/** Netlify bills 180 credits per USD of AI usage. */
export const CREDITS_PER_USD = 180

export type TokenUsage = { input: number | null; output: number | null; thinking: number | null }

/** Estimated Netlify credits for one call, or null if the model has no known price. */
export function estimateCredits(model: string, usage: TokenUsage): number | null {
  const price = PRICES_PER_MILLION[model]
  if (!price) return null
  const usd =
    ((usage.input ?? 0) * price.input + ((usage.output ?? 0) + (usage.thinking ?? 0)) * price.output) / 1_000_000
  return Math.round(usd * CREDITS_PER_USD * 1000) / 1000
}

/** Models the health check may test with ?model=, so we can compare them on a free deploy preview. */
export const HEALTH_TEST_MODELS = [
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3-flash-preview',
] as const

export type HealthTestModel = (typeof HEALTH_TEST_MODELS)[number]

export function pickHealthModel(requested: string | null): HealthTestModel {
  const found = HEALTH_TEST_MODELS.find((m) => m === requested)
  return found ?? AI_MODELS.fast
}
