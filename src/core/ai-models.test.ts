import { describe, expect, it } from 'vitest'
import { AI_MODELS, pickHealthModel } from './ai-models'

describe('pickHealthModel', () => {
  it('accepts a model on the allow list', () => {
    expect(pickHealthModel('gemini-3.5-flash')).toBe('gemini-3.5-flash')
  })

  it('falls back to the fast model for anything else', () => {
    expect(pickHealthModel(null)).toBe(AI_MODELS.fast)
    expect(pickHealthModel('gpt-anything')).toBe(AI_MODELS.fast)
  })
})
