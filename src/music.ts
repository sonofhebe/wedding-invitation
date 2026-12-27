import { wedding } from './wedding.ts'

/**
 * Musik latar: berkas dari wedding.ts, atau aransemen bawaan "Canon in D" karya Pachelbel
 * (bebas hak cipta) untuk saksofon, piano, dan string, yang dimainkan langsung oleh peramban.
 */
/** Lagu sendiri dari .env.local (VITE_MUSIK), supaya berkasnya tidak perlu masuk repo. */
export const ownMusic: string = import.meta.env.VITE_MUSIK ?? ''
const file = ownMusic || wedding.music

let audio: HTMLAudioElement | undefined
let ctx: AudioContext | undefined
let band: Band | undefined
let timer: number | undefined

const BEAT = 60 / 66
const SHIFT = -4 // diturunkan ke Bes mayor, wilayah alto sax yang hangat
const midi = (n: number) => 440 * 2 ** ((n + SHIFT - 69) / 12)

// D A Bm F#m G D G A, dua ketuk per akor
const chords = [[50, 57, 62, 66], [45, 57, 61, 64], [47, 54, 59, 62], [42, 54, 57, 61], [43, 55, 59, 62], [50, 54, 57, 62], [43, 55, 59, 62], [45, 57, 61, 64]]

type Note = [pitch: number, beats: number]
const even = (beats: number, ...p: number[]): Note[] => p.map((n) => [n, beats])
/** Pola terkenal: satu nada panjang dan dua pendek dua kali, lalu delapan nada berlari. */
const run = (...p: number[]): Note[] => p.map((n, i) => [n, i === 0 || i === 3 ? 0.5 : 0.25])
const verses: Note[][] = [
  [],
  even(2, 78, 76, 74, 73, 71, 69, 71, 73),
  even(1, 74, 78, 81, 79, 78, 74, 78, 76, 74, 71, 74, 81, 79, 71, 69, 67),
  [
    ...run(81, 78, 79, 81, 78, 79, 81, 69, 71, 73, 74, 76, 78, 79),
    ...run(78, 74, 76, 78, 66, 67, 69, 71, 69, 67, 69, 66, 67, 69),
    ...run(67, 71, 69, 67, 66, 64, 66, 64, 62, 64, 66, 67, 69, 71),
    ...run(67, 71, 69, 71, 73, 74, 69, 71, 73, 74, 76, 78, 79, 81),
  ],
  even(2, 78, 76, 74, 73, 71, 69, 71, 76),
  [[74, 4]],
]

type Cue = { beat: number; play: (at: number) => void }
type Band = { cues: Cue[]; length: number; start: number; next: number }

function room(c: BaseAudioContext) {
  const len = Math.floor(c.sampleRate * 2.4)
  const b = c.createBuffer(2, len, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch)
    let low = 0
    for (let i = 0; i < len; i++) {
      low += (Math.random() * 2 - 1 - low) * 0.35
      d[i] = low * (1 - i / len) ** 3.2
    }
  }
  return Object.assign(c.createConvolver(), { buffer: b })
}

function gain(c: BaseAudioContext, value: number) {
  const g = c.createGain()
  g.gain.value = value
  return g
}

function wave(c: BaseAudioContext, partials: number[]) {
  const im = new Float32Array([0, ...partials])
  return c.createPeriodicWave(new Float32Array(im.length), im)
}

/** Satu saksofon: satu sumber suara yang terus berbunyi, dibentuk oleh napas dan jari. */
function saxophone(c: BaseAudioContext, out: AudioNode) {
  const reed = c.createOscillator()
  reed.setPeriodicWave(wave(c, [1, 0.86, 0.62, 0.55, 0.36, 0.3, 0.2, 0.17, 0.12, 0.1, 0.07, 0.06, 0.045, 0.035, 0.025, 0.02]))
  const lip = c.createOscillator()
  const vibrato = gain(c, 0)
  const swell = gain(c, 0)
  lip.frequency.value = 5.1
  lip.connect(vibrato).connect(reed.detune)
  const tone = c.createBiquadFilter()
  tone.type = 'lowpass'
  tone.Q.value = 0.6
  tone.frequency.value = 900
  const horn = Object.assign(c.createBiquadFilter(), { type: 'peaking' as const })
  horn.frequency.value = 1150
  horn.Q.value = 1.1
  horn.gain.value = 5
  const breath = gain(c, 0)
  lip.connect(swell).connect(breath.gain)

  const air = c.createBufferSource()
  const hiss = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
  hiss.getChannelData(0).forEach((_, i, d) => (d[i] = Math.random() * 2 - 1))
  air.buffer = hiss
  air.loop = true
  const airTone = Object.assign(c.createBiquadFilter(), { type: 'bandpass' as const })
  airTone.frequency.value = 2300
  airTone.Q.value = 0.7
  air.connect(airTone).connect(gain(c, 0.028)).connect(breath)
  reed.connect(tone).connect(horn).connect(gain(c, 0.5)).connect(breath)
  breath.connect(out)
  for (const o of [reed, lip, air]) o.start()

  return (n: number, at: number, len: number, first: boolean, last: boolean) => {
    const f = midi(n)
    const long = len > 0.8
    const loud = (long ? 0.4 : 0.36) * (0.94 + Math.random() * 0.12)
    // Awal frasa sedikit meluncur dari bawah, sambungan antarnada legato
    if (first) reed.frequency.setValueAtTime(f * 0.955, at)
    reed.frequency.setTargetAtTime(f, at, first ? 0.045 : 0.012)
    breath.gain.cancelScheduledValues(at)
    if (!first) breath.gain.setTargetAtTime(loud * 0.6, at - 0.02, 0.01)
    breath.gain.setTargetAtTime(loud, at + 0.012, first ? 0.06 : 0.025)
    tone.frequency.setTargetAtTime(Math.min(5200, f * 3.6 + 500), at, 0.05)
    vibrato.gain.setTargetAtTime(0, at, 0.03)
    swell.gain.setTargetAtTime(0, at, 0.03)
    if (long) {
      vibrato.gain.setTargetAtTime(15, at + 0.4, 0.3)
      swell.gain.setTargetAtTime(0.025, at + 0.4, 0.3)
      breath.gain.setTargetAtTime(loud * 0.8, at + len * 0.55, len * 0.3)
      tone.frequency.setTargetAtTime(f * 2.6 + 400, at + len * 0.55, len * 0.3)
    }
    if (last) {
      swell.gain.setTargetAtTime(0, at + len - 0.3, 0.05)
      breath.gain.setTargetAtTime(0, at + len - 0.22, 0.09)
    }
  }
}

function assemble(c: BaseAudioContext): Band {
  const out = gain(c, 1.3)
  const limit = c.createDynamicsCompressor()
  limit.threshold.value = -14
  limit.ratio.value = 3
  out.connect(limit).connect(c.destination)
  const hall = room(c)
  hall.connect(gain(c, 0.5)).connect(out)
  const bus = (level: number, wet: number) => {
    const g = gain(c, level)
    g.connect(out)
    g.connect(gain(c, wet)).connect(hall)
    return g
  }
  const saxBus = bus(0.62, 0.4)
  const pianoBus = bus(0.8, 0.35)
  const stringBus = bus(0.5, 0.6)
  const pianoWave = wave(c, [1, 0.42, 0.2, 0.12, 0.05, 0.04, 0.02])
  const stringWave = wave(c, [1, 0.5, 0.33, 0.22, 0.15, 0.1, 0.07])

  const piano = (n: number, at: number, vel: number) => {
    const o = c.createOscillator()
    const g = c.createGain()
    const t = Object.assign(c.createBiquadFilter(), { type: 'lowpass' as const })
    const len = 3.2 - (n - 42) * 0.03
    o.setPeriodicWave(pianoWave)
    o.frequency.value = midi(n)
    t.frequency.setValueAtTime(2600, at)
    t.frequency.exponentialRampToValueAtTime(500, at + len * 0.6)
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(vel, at + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, at + len)
    o.connect(t).connect(g).connect(pianoBus)
    o.start(at)
    o.stop(at + len)
  }
  const strings = (n: number, at: number, len: number) => {
    const g = c.createGain()
    const t = Object.assign(c.createBiquadFilter(), { type: 'lowpass' as const })
    t.frequency.value = 1100
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(0.045, at + 0.7)
    g.gain.setValueAtTime(0.045, at + len)
    g.gain.linearRampToValueAtTime(0, at + len + 0.8)
    t.connect(g).connect(stringBus)
    for (const cents of [-7, 6]) {
      const o = c.createOscillator()
      o.setPeriodicWave(stringWave)
      o.frequency.value = midi(n)
      o.detune.value = cents
      o.connect(t)
      o.start(at)
      o.stop(at + len + 0.9)
    }
  }

  const sax = saxophone(c, saxBus)
  const cues: Cue[] = []
  verses.forEach((notes, v) => {
    const from = v * 16
    chords.forEach((ch, i) => {
      const beat = from + i * 2
      ;[ch[0], ch[1], ch[2], ch[3]].forEach((n, k) => cues.push({ beat: beat + k * 0.5, play: (at) => piano(n, at + Math.random() * 0.012, k ? 0.11 : 0.17) }))
      if (v > 0) cues.push({ beat, play: (at) => ch.slice(1).forEach((n) => strings(n, at, BEAT * 2)) })
    })
    let beat = from
    notes.forEach(([n, b], i) => {
      const first = i === 0
      const last = i === notes.length - 1
      cues.push({ beat, play: (at) => sax(n, at, b * BEAT, first, last) })
      beat += b
    })
  })
  cues.sort((a, b) => a.beat - b.beat)
  return { cues, length: verses.length * 16 * BEAT, start: c.currentTime + 0.15, next: 0 }
}

/** Jadwalkan semua yang berbunyi sebelum waktu tertentu, berulang tanpa putus. */
function perform(b: Band, until: number) {
  for (;;) {
    const cue = b.cues[b.next % b.cues.length]
    const at = b.start + Math.floor(b.next / b.cues.length) * b.length + cue.beat * BEAT
    if (at > until) return
    cue.play(at)
    b.next++
  }
}

/** Rekam ke memori, untuk memeriksa hasilnya tanpa memutar suara. */
export async function render(seconds: number) {
  const c = new OfflineAudioContext(2, seconds * 44100, 44100)
  perform(assemble(c), seconds)
  return c.startRendering()
}

/** Unduh lagunya lebih awal, supaya langsung berbunyi saat undangan dibuka. */
export function prepare() {
  if (!file || audio) return
  audio = Object.assign(new Audio(), { loop: true, volume: 0.7, preload: 'auto', src: file })
  audio.load()
}

export function play() {
  prepare()
  if (audio) {
    return audio.play().then(() => true, () => false)
  }
  ctx ??= new AudioContext()
  band ??= assemble(ctx)
  const [c, b] = [ctx, band]
  const tick = () => perform(b, c.currentTime + 1.5)
  tick()
  clearInterval(timer)
  timer = window.setInterval(tick, 300)
  void c.resume()
  return Promise.resolve(c.state === 'running')
}

export function pause() {
  audio?.pause()
  clearInterval(timer)
  void ctx?.suspend()
}
