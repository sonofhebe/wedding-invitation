import { Color, MathUtils } from 'three'
import { wedding } from '../wedding.ts'

/**
 * Perjalanan kamera. Satu "perhentian" untuk tiap bagian halaman yang punya
 * atribut data-stop, urutannya sama.
 */
export type StopKind = 'hero' | 'couple' | 'story' | 'event' | 'wishes' | 'gifts' | 'closing'
export const stops: StopKind[] = [
  'hero',
  'couple',
  ...wedding.story.map(() => 'story' as const),
  'event',
  'wishes',
  ...(wedding.gifts.length ? (['gifts'] as const) : []),
  'closing',
]

export { journey } from '../state.ts'

export const SPACING = 15
export const stopZ = (i: number) => -i * SPACING
export const pathX = (z: number) => Math.sin(z * 0.07) * 2.4

const zOf = (k: StopKind) => stopZ(stops.indexOf(k))
/** Kolam: satu dilewati jembatan di bagian mempelai, satu lagi di penutup. */
export const ponds = [
  { z: zOf('couple') + 0.5, hz: 6.2, hx: 17 },
  { z: stopZ(stops.length - 1) - 6, hz: 9, hx: 24 },
]
export const WATER_Y = -0.28
/** 1 di tengah kolam, 0 di daratan, dengan tepi yang tidak rata. */
export function pondAt(x: number, z: number) {
  let m = 0
  for (const p of ponds) {
    if (((z - p.z) / p.hz) ** 2 > 1.2) continue // pasti di darat, tidak perlu dihitung
    const wob = 0.12 * Math.sin(x * 0.9 + z * 0.4) + 0.08 * Math.sin(x * 2.1 - z * 1.3)
    const e = 1 - ((z - p.z) / p.hz) ** 2 - ((x - pathX(p.z)) / p.hx) ** 2 + wob
    m = Math.max(m, MathUtils.smoothstep(e, 0, 0.5))
  }
  return m
}
export const groundY = (x: number, z: number) => {
  const off = Math.max(0, Math.abs(x - pathX(z)) - 1.8)
  const hill = Math.min(off * 0.075, 1.1) * (1 + 0.45 * Math.sin(x * 0.45 + z * 0.21)) - 0.02
  return MathUtils.lerp(hill, -1.1, pondAt(x, z))
}

/** Tempat yang dipakai benda lain, jadi tidak ditanami. */
export function blocked(x: number, z: number, margin = 0) {
  const dx = x - pathX(z)
  if (Math.abs(dx) < 1.25 + margin || pondAt(x, z) > 0.02) return true
  const e = z - zOf('event')
  if (e > 0.6 && e < 5.6 && Math.abs(dx) < 4.6) return true // kursi tamu
  if (Math.hypot(x - pendopo.x, z - pendopo.z) < 6.6) return true
  return props.some((p) => Math.hypot(x - p.x, z - p.z) < p.r)
}
export const pendopo = { x: pathX(zOf('event') - 10) - 9.5, z: zOf('event') - 10, yaw: 0.55 }
/** Letak gapura foto: berselang-seling di kanan dan kiri jalan. */
export const storySide = (i: number) => (i % 2 ? -1 : 1)
export const storyX = (i: number) => pathX(stopZ(stops.indexOf('story') + i)) + storySide(i) * 1.95
const props = wedding.story.map((_, i) => ({ x: storyX(i) + storySide(i) * 1.2, z: stopZ(stops.indexOf('story') + i) + 0.6, r: 2.1 }))

// Waktu hari di tiap perhentian: 0 pagi, 1 siang, 2 sore, 3 malam
const timeOf: Record<StopKind, number> = { hero: 0, couple: 0.35, story: 1, event: 2, wishes: 3, gifts: 3, closing: 3 }
const stopTime = stops.map((k, i) => {
  if (k !== 'story') return timeOf[k]
  const n = i - stops.indexOf('story')
  return 0.7 + (0.85 * n) / Math.max(1, wedding.story.length - 1)
})

export function timeAt(p: number) {
  const i = Math.min(Math.floor(p), stops.length - 2)
  return MathUtils.lerp(stopTime[i], stopTime[i + 1], MathUtils.smoothstep(p - i, 0.05, stops[i] === 'event' ? 0.5 : 0.8))
}

const c = (h: string) => new Color(h)
const palettes = [
  { top: c('#3f8fc0'), horizon: c('#ffdccb'), sun: c('#ffe2b8'), cloud: c('#fff1ea'), sunI: 3.4, env: 0.95, night: 0, sunY: 0.36 },
  { top: c('#1f78bd'), horizon: c('#cfe6ee'), sun: c('#fff3dc'), cloud: c('#ffffff'), sunI: 3.8, env: 0.9, night: 0, sunY: 0.66 },
  { top: c('#3d4486'), horizon: c('#ff9a5c'), sun: c('#ff9440'), cloud: c('#ff9f86'), sunI: 3.6, env: 0.95, night: 0, sunY: 0.17 },
  { top: c('#070c26'), horizon: c('#2b2f66'), sun: c('#a9bcff'), cloud: c('#3a3f78'), sunI: 0.95, env: 1.5, night: 1, sunY: 0.5 },
]
export const light = {
  top: new Color(), horizon: new Color(), sun: new Color(), cloud: new Color(), sunI: 0, env: 0, night: 0, sunY: 0.4, t: 0,
}
export function updateLight(t: number) {
  const i = Math.min(Math.floor(t), palettes.length - 2)
  const f = t - i
  const a = palettes[i]
  const b = palettes[i + 1]
  for (const k of ['top', 'horizon', 'sun', 'cloud'] as const) light[k].lerpColors(a[k], b[k], f)
  for (const k of ['sunI', 'env', 'night'] as const) light[k] = MathUtils.lerp(a[k], b[k], f)
  // Matahari tenggelam dulu, baru bulan naik
  light.sunY = i < 2 ? MathUtils.lerp(a.sunY, b.sunY, f) : f < 0.35 ? 0.17 - f * 0.9 : MathUtils.lerp(-0.12, 0.5, (f - 0.35) / 0.65)
  light.t = t
}

/** Acak yang selalu sama, supaya tata letak taman tidak berubah tiap dibuka. */
export function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type Quality = {
  plants: number; grass: number; petals: number; lanterns: number; dpr: number; antialias: boolean; detail: 0 | 1 | 2; shadow: number
}
/** Grafis bawaan laptop (Intel UHD, Iris, Radeon Graphics) belum kuat untuk kualitas tinggi. */
function integratedGpu() {
  const gl = document.createElement('canvas').getContext('webgl2')
  const info = gl?.getExtension('WEBGL_debug_renderer_info')
  const name = String(gl?.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '')
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return /Intel(?!.*Arc)|Radeon(\(TM\))? (Vega \d+ )?Graphics|SwiftShader|llvmpipe/i.test(name)
}

/** ?kualitas=1 ringan, 2 sedang, 3 tinggi. Nilai 0 (tanpa 3D) ditangani di App.tsx. */
export function pickQuality(): Quality {
  const forced = new URLSearchParams(location.search).get('kualitas')
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
  const small = Math.min(screen.width, screen.height) < 700
  const weak = (nav.deviceMemory ?? 8) <= 3 || (nav.hardwareConcurrency ?? 8) <= 4 || !!nav.connection?.saveData
  const level = /^[123]$/.test(forced ?? '') ? Number(forced) - 1 : weak ? 0 : small || integratedGpu() ? 1 : 2
  return ([
    { plants: 60, grass: 500, petals: 30, lanterns: 26, dpr: 1.2, antialias: false, detail: 0, shadow: 0 },
    { plants: 110, grass: 1300, petals: 60, lanterns: 40, dpr: small ? 1.6 : 1.1, antialias: true, detail: 1, shadow: 1024 },
    { plants: 190, grass: 2800, petals: 110, lanterns: 70, dpr: 1.75, antialias: true, detail: 2, shadow: 2048 },
  ] as const)[level]
}
