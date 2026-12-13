// Browser helpers that make uploads small before they leave the phone (saves data and credits).

/** Resize a photo so its longest side is at most maxSide, as JPEG. */
export async function compressImage(file: File, maxSide = 1600, quality = 0.82): Promise<File> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This phone cannot prepare the photo.')
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
  if (!blob) throw new Error('This phone cannot prepare the photo.')
  return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' })
}

/**
 * Turn any audio the browser can play (a WhatsApp .opus or .ogg, m4a, mp3, or a fresh recording)
 * into 16 kHz mono WAV, a format the model always accepts.
 */
export async function toWav16k(blob: Blob, maxSeconds = 90): Promise<File> {
  const ctx = new AudioContext()
  try {
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer())
    const seconds = Math.min(decoded.duration, maxSeconds)
    const rate = 16_000
    const offline = new OfflineAudioContext(1, Math.ceil(seconds * rate), rate)
    const source = offline.createBufferSource()
    source.buffer = decoded
    source.connect(offline.destination)
    source.start()
    const rendered = await offline.startRendering()
    return new File([encodeWav(rendered.getChannelData(0), rate)], 'voice-note.wav', { type: 'audio/wav' })
  } finally {
    void ctx.close()
  }
}

function encodeWav(samples: Float32Array, rate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(buffer)
  const write = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i))
  }
  write(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  write(8, 'WAVE')
  write(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  write(36, 'data')
  view.setUint32(40, samples.length * 2, true)
  let offset = 44
  for (const sample of samples) {
    const s = Math.max(-1, Math.min(1, sample))
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true)
    offset += 2
  }
  return new Blob([buffer], { type: 'audio/wav' })
}

/** Turns a photo by quarter turns (1 = 90° clockwise, -1 = 90° anticlockwise). What the trader sees is what gets read. */
export async function rotateImage(file: File, quarterTurns: number, quality = 0.88): Promise<File> {
  const turns = ((quarterTurns % 4) + 4) % 4
  if (turns === 0) return file
  const bitmap = await createImageBitmap(file)
  const sideways = turns % 2 === 1
  const canvas = document.createElement('canvas')
  canvas.width = sideways ? bitmap.height : bitmap.width
  canvas.height = sideways ? bitmap.width : bitmap.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This phone cannot turn the photo.')
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.rotate((turns * Math.PI) / 2)
  ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2)
  bitmap.close()
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
  if (!blob) throw new Error('This phone cannot turn the photo.')
  return new File([blob], file.name, { type: 'image/jpeg' })
}
