import { describe, expect, it } from 'vitest'
import { AI_MODELS, estimateCredits, pickHealthModel } from './ai-models'

describe('pickHealthModel', () => {
  it('accepts a model on the allow list', () => {
    expect(pickHealthModel('gemini-3.5-flash')).toBe('gemini-3.5-flash')
  })

  it('falls back to the fast model for anything else', () => {
    expect(pickHealthModel(null)).toBe(AI_MODELS.fast)
    expect(pickHealthModel('gpt-anything')).toBe(AI_MODELS.fast)
  })
})

describe('estimateCredits', () => {
  it('matches the real Hausa voice note bill on Flash (about 1.77 credits)', () => {
    expect(estimateCredits('gemini-3.5-flash', { input: 2041, output: 196, thinking: 557 })).toBeCloseTo(1.771, 2)
  })

  it('is about ten times cheaper on Flash Lite without thinking', () => {
    const lite = estimateCredits('gemini-3.5-flash-lite', { input: 2041, output: 196, thinking: 0 }) ?? 0
    expect(lite).toBeLessThan(0.25)
  })

  it('returns null for an unknown model', () => {
    expect(estimateCredits('mystery-model', { input: 1, output: 1, thinking: 0 })).toBeNull()
  })
})
