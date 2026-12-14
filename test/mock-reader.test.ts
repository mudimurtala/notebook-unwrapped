import { describe, expect, it } from 'vitest'
import { jpegSize } from './mock-reader'

// The start of a JPEG: SOI, an APP0 block, then the SOF0 frame header with height and width.
function jpegHeader(width: number, height: number): Uint8Array {
  const app0 = [0xff, 0xe0, 0x00, 0x10, ...new Array(14).fill(0)]
  const sof0 = [0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 0xff, width >> 8, width & 0xff, 0x03, ...new Array(9).fill(0)]
  return new Uint8Array([0xff, 0xd8, ...app0, ...sof0])
}

describe('jpegSize (picks the mock fixture)', () => {
  it('reads width and height past other blocks', () => {
    expect(jpegSize(jpegHeader(1200, 1600))).toEqual({ width: 1200, height: 1600 })
    expect(jpegSize(jpegHeader(1600, 1100))).toEqual({ width: 1600, height: 1100 })
  })

  it('gives up on anything that is not a JPEG', () => {
    expect(jpegSize(new TextEncoder().encode('<svg></svg>'))).toBeNull()
  })
})
