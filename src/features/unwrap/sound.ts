// The unwrap's sound, made on the phone with the Web Audio API: no audio files to download.
// A soft highlife-style loop (warm bass on one and the "and" of two, a kalimba-like line, a light shaker)
// whose chord moves with each slide, plus small sounds for the moments: the ribbon, the scratch, the
// reveal, the quiz. Everything is quiet by design and starts only after the trader taps.

const BPM = 100
const EIGHTH = 60 / BPM / 2
const MUTE_KEY = 'nu-sound-muted'

// I, vi, IV, V in C major. Each slide moves to the next chord.
const CHORDS = [
  { root: 48, notes: [60, 64, 67] },
  { root: 45, notes: [57, 60, 64] },
  { root: 41, notes: [57, 60, 65] },
  { root: 43, notes: [59, 62, 67] },
]
// Kalimba line positions in an eight-step bar (syncopated, highlife feel) and which chord tone they use
const PLUCKS: Array<[step: number, tone: number, octave: number]> = [[0, 0, 12], [3, 1, 12], [4, 2, 12], [6, 1, 12], [7, 2, 24]]
const BASS: Array<[step: number, offset: number]> = [[0, 0], [3, 7], [4, 0]]

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)

export function soundMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1'
  } catch {
    return false
  }
}

type Ctx = AudioContext | OfflineAudioContext

export class StorySound {
  private ctx: Ctx | null = null
  private master: GainNode | null = null
  private music: GainNode | null = null
  private noise: AudioBuffer | null = null
  private timer: number | null = null
  private nextTime = 0
  private step = 0
  private chord = 0
  private padVoices: Array<{ osc: OscillatorNode; gain: GainNode }> = []
  private lastScratch = 0
  muted = soundMuted()

  /** For tests and the demo file: renders into an offline context instead of the speakers. */
  static forOffline(ctx: OfflineAudioContext) {
    const s = new StorySound()
    s.muted = false
    s.attach(ctx)
    return s
  }

  private attach(ctx: Ctx) {
    this.ctx = ctx
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -18
    comp.ratio.value = 3
    this.master = ctx.createGain()
    this.master.gain.value = this.muted ? 0 : 1.3
    this.master.connect(comp).connect(ctx.destination)
    this.music = ctx.createGain()
    this.music.gain.value = 0
    this.music.connect(this.master)
    const len = Math.floor(ctx.sampleRate * 0.5)
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = this.noise.getChannelData(0)
    let seed = 7
    for (let i = 0; i < len; i++) {
      seed = (seed * 16807) % 2147483647
      data[i] = (seed / 2147483647) * 2 - 1
    }
  }

  /** Must be called from a tap: phones only allow sound after the person touches the screen. */
  start() {
    if (this.ctx) return
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    const ctx = new AC()
    this.attach(ctx)
    void ctx.resume()
    this.unwrap()
    this.startMusic(ctx.currentTime + 1.1)
    document.addEventListener('visibilitychange', this.onVisibility)
  }

  /** Schedules the loop. Live: a timer keeps a short window filled. Offline: fills the whole length. */
  startMusic(at: number, until?: number) {
    const ctx = this.ctx!
    this.nextTime = at
    this.music!.gain.setValueAtTime(0, at)
    this.music!.gain.linearRampToValueAtTime(1, at + 2.5)
    this.setPad(0, at)
    if (until !== undefined) {
      while (this.nextTime < until) this.scheduleStep()
      return
    }
    this.timer = window.setInterval(() => {
      while (this.nextTime < ctx.currentTime + 0.25) this.scheduleStep()
    }, 60)
  }

  private onVisibility = () => {
    const ctx = this.ctx as unknown as AudioContext | null
    if (!ctx || !('suspend' in ctx)) return
    if (document.hidden) void ctx.suspend()
    else void ctx.resume()
  }

  stop() {
    if (this.timer !== null) window.clearInterval(this.timer)
    this.timer = null
    document.removeEventListener('visibilitychange', this.onVisibility)
    const ctx = this.ctx as unknown as AudioContext | null
    if (ctx && 'close' in ctx) {
      const t = ctx.currentTime
      this.master?.gain.setTargetAtTime(0, t, 0.15)
      window.setTimeout(() => void ctx.close(), 600)
    }
    this.ctx = null
  }

  setMuted(muted: boolean) {
    this.muted = muted
    try {
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0')
    } catch {
      // Storage off: the choice lasts for this visit only.
    }
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(muted ? 0 : 1.3, this.ctx.currentTime, 0.08)
  }

  /** Moves the music to the chord for this slide, with a soft two-note kalimba cue. */
  slide(index: number, at?: number) {
    if (!this.ctx) return
    const t = at ?? this.ctx.currentTime
    this.chord = ((index % CHORDS.length) + CHORDS.length) % CHORDS.length
    this.setPad(this.chord, t)
    const c = CHORDS[this.chord]
    this.pluck(hz(c.notes[0] + 12), t, 0.09)
    this.pluck(hz(c.notes[2] + 12), t + 0.09, 0.07)
  }

  private setPad(chord: number, t: number) {
    const ctx = this.ctx!
    for (const v of this.padVoices) {
      v.gain.gain.cancelScheduledValues(t)
      v.gain.gain.setTargetAtTime(0, t, 0.6)
      v.osc.stop(t + 4)
    }
    this.padVoices = CHORDS[chord].notes.map((n, i) => {
      const osc = ctx.createOscillator()
      osc.type = 'triangle'
      osc.frequency.value = hz(n)
      osc.detune.value = (i - 1) * 6
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = 900
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(0.028, t + 1.4)
      osc.connect(filter).connect(gain).connect(this.music!)
      osc.start(t)
      return { osc, gain }
    })
  }

  private scheduleStep() {
    const t = this.nextTime
    const s = this.step % 8
    const c = CHORDS[this.chord]
    for (const [step, tone, oct] of PLUCKS) if (step === s) this.pluck(hz(c.notes[tone] + oct), t, s === 0 ? 0.07 : 0.05, this.music!)
    for (const [step, off] of BASS) if (step === s) this.bass(hz(c.root + off), t)
    this.shaker(t, s % 2 === 0 ? 0.03 : 0.016)
    this.nextTime += EIGHTH
    this.step++
  }

  private pluck(freq: number, t: number, vol: number, to: AudioNode = this.master!) {
    const ctx = this.ctx!
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(vol, t + 0.005)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9)
    for (const [mult, level] of [[1, 1], [3.01, 0.18], [5.4, 0.06]] as const) {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = freq * mult
      const g = ctx.createGain()
      g.gain.value = level
      osc.connect(g).connect(gain)
      osc.start(t)
      osc.stop(t + 1)
    }
    gain.connect(to)
  }

  private bass(freq: number, t: number) {
    const ctx = this.ctx!
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = freq
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(0.16, t + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + EIGHTH * 1.8)
    osc.connect(gain).connect(this.music!)
    osc.start(t)
    osc.stop(t + EIGHTH * 2)
  }

  private noiseBurst(t: number, vol: number, length: number, type: BiquadFilterType, freq: number, to: AudioNode = this.master!, sweepTo?: number) {
    const ctx = this.ctx!
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const filter = ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.setValueAtTime(freq, t)
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t + length)
    filter.Q.value = 1.2
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(vol, t + Math.min(0.01, length / 3))
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
    src.connect(filter).connect(gain).connect(to)
    src.start(t, Math.random() * 0.3)
    src.stop(t + length + 0.02)
  }

  private shaker(t: number, vol: number) {
    this.noiseBurst(t, vol, 0.06, 'bandpass', 7000, this.music!)
  }

  /** The ribbon slides off: a soft whoosh, then a bright chord. */
  unwrap(at?: number) {
    if (!this.ctx) return
    const t = at ?? this.ctx.currentTime
    this.noiseBurst(t, 0.12, 0.7, 'bandpass', 400, this.master!, 5000)
    ;[60, 64, 67, 72, 76].forEach((n, i) => this.pluck(hz(n + 12), t + 0.55 + i * 0.07, 0.08))
  }

  /** A short scratchy tick, at most every 45 ms while a finger scratches. */
  scratch() {
    if (!this.ctx) return
    const now = this.ctx.currentTime
    if (now - this.lastScratch < 0.045) return
    this.lastScratch = now
    this.noiseBurst(now, 0.05, 0.05, 'highpass', 3000)
  }

  /** The total shows: a rising arpeggio. */
  reveal(at?: number) {
    if (!this.ctx) return
    const t = at ?? this.ctx.currentTime
    ;[72, 76, 79, 84, 88].forEach((n, i) => this.pluck(hz(n), t + i * 0.08, 0.09))
  }

  answer(right: boolean, at?: number) {
    if (!this.ctx) return
    const t = at ?? this.ctx.currentTime
    const notes = right ? [79, 84, 88] : [64, 60]
    notes.forEach((n, i) => this.pluck(hz(n), t + i * 0.12, right ? 0.09 : 0.06))
  }
}
