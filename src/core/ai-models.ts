// One place for every model id we use through Netlify AI Gateway (ADR 0005).
// Use exact ids from the Gateway's model list. Aliases such as "-latest" can fail upstream.

export const AI_MODELS = {
  /** Cheap and fast: health checks, retries, small rewrites. */
  fast: 'gemini-3.5-flash-lite',
  /** Default for reading pages, voice notes, writing stories and tool calling. */
  main: 'gemini-3.5-flash',
} as const

/** Models the health check may test with ?model=, so we can compare them on a free deploy preview. */
export const HEALTH_TEST_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-3-flash-preview',
] as const

export type HealthTestModel = (typeof HEALTH_TEST_MODELS)[number]

export function pickHealthModel(requested: string | null): HealthTestModel {
  const found = HEALTH_TEST_MODELS.find((m) => m === requested)
  return found ?? AI_MODELS.fast
}
