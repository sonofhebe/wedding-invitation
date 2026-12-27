import { useEffect, useRef, useState } from 'react'
import boxes from './lapisan.json'
import { journey } from './state.ts'
import { wedding } from './wedding.ts'

/**
 * Taman tanpa 3D, bergaya paralaks. Tiap perhentian terdiri dari langit, daratan, dan tanaman depan
 * yang bergeser dengan kecepatan berbeda saat halaman digulir. Tiap benda utuh di satu lapisan. Kelopak, kupu-kupu, kunang-kunang,
 * dan lentera digambar di kanvas 2D.
 */
const scenes = [
  'pembuka', 'mempelai', ...wedding.story.map((_, i) => `cerita-${(i % 3) + 1}`),
  'acara', 'kehadiran', ...(wedding.gifts.length ? ['kado'] : []), 'penutup',
]
const evening = scenes.indexOf('acara')
type Side = 'tegak' | 'lebar'
/** Pergeseran tiap lapisan per perhentian, dalam bagian tinggi layar. Makin dekat makin cepat. */
const depths = { langit: 0.04, darat: 0.15, depan: 0.24 }
type Depth = keyof typeof depths
/** Letak lapisan di dalam potret (atas dan tinggi dalam persen), karena bagian kosongnya sudah dipotong. */
const box = (name: string, side: Side, depth: Depth) =>
  depth === 'langit' ? [0, 100] : (boxes as Record<string, number[] | null>)[`${name}-${side}-${depth}`]

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (v: number, a: number, b: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const shape = (): Side => (innerWidth < innerHeight ? 'tegak' : 'lebar')
const source = (name: string, side: Side, depth: Depth) => `/aset/latar/${name}-${side}-${depth}.webp`

export function Taman2D({ still, onReady }: { still: boolean; onReady: () => void }) {
  const [side, setSide] = useState<Side>(shape)
  const [upTo, setUpTo] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const fit = () => setSide(shape())
    addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [])

  // Taman ditampilkan setelah perhentian pertama siap; sisanya menyusul satu per satu
  useEffect(() => {
    let live = true
    const load = (src: string) => Object.assign(new Image(), { src }).decode().catch(() => {})
    const scene = (name: string) => Promise.all((Object.keys(depths) as Depth[])
      .filter((d) => box(name, shape(), d)).map((d) => load(source(name, shape(), d))))
    void (async () => {
      await Promise.race([
        Promise.all([scene(scenes[0]), load('/aset/latar/gapura.webp')]),
        new Promise((r) => setTimeout(r, 8000)),
      ])
      if (!live) return
      onReady()
      for (let i = 1; i < scenes.length && live; i++) {
        setUpTo(i)
        await scene(scenes[i])
      }
    })()
    return () => { live = false }
  }, [onReady])

  useEffect(() => {
    const layers = [...root.current!.querySelectorAll<HTMLElement>('[data-latar]')].map((el) => ({
      el, parts: [...el.querySelectorAll<HTMLElement>('[data-lapis]')].map((part) => ({ part, rate: depths[part.dataset.lapis as Depth] })),
    }))
    const gate = root.current!.querySelector<HTMLElement>('.latar-gapura')!
    // Foto di halaman ikut bergeser sedikit lebih lambat daripada tulisannya
    const floating = still ? [] : [...document.querySelectorAll<HTMLElement>('[data-laju]')].map((el) => ({ el, home: el.closest('[data-stop]')! }))
    const mist = root.current!.querySelector<HTMLElement>('.latar-kabut')!
    const life = still ? undefined : createLife(canvas.current!)
    const pointer = { x: 0, y: 0 }
    const eased = { x: 0, y: 0 }
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') Object.assign(pointer, { x: e.clientX / innerWidth - 0.5, y: e.clientY / innerHeight - 0.5 })
    }
    addEventListener('pointermove', move, { passive: true })

    let raf = 0
    let last = performance.now()
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const t = now / 1000
      if (still) journey.p = Math.round(journey.target)
      else if (journey.travel) journey.p = journey.target
      else journey.p += (journey.target - journey.p) * (1 - Math.exp(-9 * dt))
      const p = journey.p
      eased.x += (pointer.x - eased.x) * Math.min(1, dt * 3)
      eased.y += (pointer.y - eased.y) * Math.min(1, dt * 3)
      const h = root.current!.clientHeight
      // Di layar tegak foto berada di bawah tulisan, jadi geserannya kecil supaya tidak menindih
      const drift = innerWidth < innerHeight ? 0.05 : 0.14
      const enter = 1 - journey.enter
      layers.forEach(({ el, parts }, i) => {
        const d = p - i
        const seen = d > -0.75 && d < 0.75
        el.style.visibility = seen ? 'visible' : 'hidden'
        if (!seen) return
        el.style.opacity = String(1 - smooth(d, 0.46, 0.54))
        for (const { part, rate } of parts) {
          // Saat undangan dibuka, bunga depan naik dari bawah
          const y = still ? 0 : (-d + (i ? 0 : enter * 0.6) - eased.y * 0.12) * rate * h
          part.style.transform = `translate3d(${still ? 0 : -eased.x * rate * 90}px, ${y}px, 0)`
        }
      })
      // Pergantian perhentian terjadi di balik kabut, jadi dua taman tidak pernah terlihat bertumpuk
      const between = Math.min(p, scenes.length - 1.001) % 1
      const from = Math.floor(p)
      mist.style.opacity = String(still ? 0 : smooth(1 - Math.abs(between - 0.5) / 0.2, 0, 0.7) * (journey.travel ? 0.75 : 1))
      mist.dataset.waktu = from >= evening ? 'malam' : from === evening - 1 ? 'sore' : 'siang'
      for (const { el, home } of floating) {
        const r = home.getBoundingClientRect()
        if (r.bottom > -h * 0.3 && r.top < h * 1.3) el.style.translate = `0 ${(r.top + r.height / 2 - h / 2) * -drift}px`
      }
      const e = journey.enter
      gate.style.visibility = e < 0.98 ? 'visible' : 'hidden'
      gate.style.opacity = String(1 - smooth(e, 0.45, 0.95))
      gate.style.transform = `translate(calc(-50% - ${eased.x * 24}px), ${still ? 0 : Math.sin(t * 0.5) * 3}px) scale(${1 + e * e * 2.6})`
      life?.(t, dt, p)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('pointermove', move)
      floating.forEach(({ el }) => { el.style.translate = '' })
    }
  }, [still])

  return (
    <div ref={root} aria-hidden className="pointer-events-none fixed inset-x-0 top-0 h-lvh overflow-hidden">
      {scenes.map((name, i) => (
        <div key={i} data-latar className={`latar latar-${side}`} style={{ zIndex: scenes.length - i, visibility: i ? 'hidden' : undefined }}>
          {(Object.keys(depths) as Depth[]).map((depth) => {
            const at = box(name, side, depth)
            return (
              <div key={depth} data-lapis={depth} className="latar-lapis">
                {i <= upTo && at && <img src={source(name, side, depth)} alt="" style={{ top: `${at[0]}%`, height: `${at[1]}%` }} />}
              </div>
            )
          })}
        </div>
      ))}
      <div className="latar-kabut" data-waktu="siang" />
      <img src="/aset/latar/gapura.webp" alt="" className="latar-gapura" />
      <canvas ref={canvas} className="absolute inset-0 z-20 size-full" />
    </div>
  )
}

function sprite(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = Object.assign(document.createElement('canvas'), { width: w, height: h })
  draw(el.getContext('2d')!)
  return el
}

function petal(light: string, dark: string) {
  return sprite(40, 48, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 48)
    g.addColorStop(0, light); g.addColorStop(1, dark)
    c.fillStyle = g
    c.beginPath(); c.moveTo(20, 47); c.bezierCurveTo(-6, 30, 2, 4, 15, 3); c.quadraticCurveTo(20, 9, 25, 3); c.bezierCurveTo(38, 4, 46, 30, 20, 47); c.fill()
    c.strokeStyle = 'rgba(255,255,255,.35)'
    c.beginPath(); c.moveTo(20, 44); c.quadraticCurveTo(18, 26, 20, 12); c.stroke()
  })
}

/** Satu sayap kupu-kupu; sayap lainnya adalah cerminannya. */
function wing(a: string, b: string) {
  return sprite(48, 64, (c) => {
    const g = c.createRadialGradient(2, 34, 2, 6, 32, 46)
    g.addColorStop(0, a); g.addColorStop(0.72, b); g.addColorStop(1, '#3a1430')
    c.fillStyle = g
    c.beginPath(); c.moveTo(0, 34); c.bezierCurveTo(4, 6, 30, -4, 45, 6); c.bezierCurveTo(50, 22, 34, 34, 0, 36); c.fill()
    c.beginPath(); c.moveTo(0, 34); c.bezierCurveTo(24, 32, 38, 42, 32, 54); c.bezierCurveTo(24, 66, 6, 58, 0, 36); c.fill()
    c.fillStyle = 'rgba(255,255,255,.75)'
    for (const [x, y] of [[39, 11], [42, 18], [28, 53]]) { c.beginPath(); c.arc(x, y, 1.7, 0, 7); c.fill() }
  })
}

function glow(color: string, size: number) {
  return sprite(size, size, (c) => {
    const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    g.addColorStop(0, `rgba(${color},.9)`); g.addColorStop(0.18, `rgba(${color},.42)`); g.addColorStop(0.5, `rgba(${color},.12)`); g.addColorStop(1, `rgba(${color},0)`)
    c.fillStyle = g
    c.fillRect(0, 0, size, size)
  })
}

const lanternSprite = () => sprite(72, 96, (c) => {
  const g = c.createLinearGradient(0, 4, 0, 92)
  g.addColorStop(0, '#c9481a'); g.addColorStop(0.55, '#f58a35'); g.addColorStop(1, '#ffe9b0')
  c.fillStyle = g
  c.beginPath(); c.moveTo(20, 6); c.quadraticCurveTo(36, 0, 52, 6); c.bezierCurveTo(74, 24, 70, 62, 55, 90); c.quadraticCurveTo(36, 95, 17, 90); c.bezierCurveTo(2, 62, -2, 24, 20, 6); c.fill()
  c.strokeStyle = 'rgba(150,48,10,.28)'
  for (const x of [24, 36, 48]) { c.beginPath(); c.moveTo(36 + (x - 36) * 0.9, 5); c.quadraticCurveTo(36 + (x - 36) * 1.7, 40, 36 + (x - 36) * 1.1, 91); c.stroke() }
  c.fillStyle = 'rgba(255,250,220,.85)'
  c.beginPath(); c.ellipse(36, 82, 13, 7, 0, 0, 7); c.fill()
})

function createLife(el: HTMLCanvasElement) {
  const c = el.getContext('2d')!
  const petals = [petal('#ffffff', '#ffd3df'), petal('#ffc7d8', '#f58fb0'), petal('#ff9fbe', '#d94f83'), petal('#fff1d2', '#ffcf8f')]
  const wings = [wing('#ffd98a', '#f08a2c'), wing('#bfe3ff', '#3d79c9'), wing('#ffe0ec', '#dd5a8d')]
  const [warm, fire, lantern] = [glow('255,150,60', 256), glow('240,255,150', 64), lanternSprite()]
  const r = Math.random
  let [w, h, unit] = [0, 0, 1]
  const fit = () => {
    const k = Math.min(devicePixelRatio, 1.5)
    w = el.clientWidth; h = el.clientHeight
    el.width = w * k; el.height = h * k
    unit = clamp(Math.min(w, h) / 560, 0.75, 1.5)
    c.setTransform(k, 0, 0, k, 0, 0)
  }
  new ResizeObserver(fit).observe(el)
  fit()
  const n = w < 700 ? 1 : 1.7
  const many = <T,>(count: number, make: (i: number) => T) => Array.from({ length: Math.round(count * n) }, (_, i) => make(i))
  const fall = many(12, (i) => ({ x: r(), y: r(), z: 0.45 + r() * r() * 1.1, s: r() * 9, kind: i % 4 }))
  const flies = many(2, (i) => ({ s: r() * 90, z: 0.5 + r() * 0.5, kind: i % 3, x: r(), y: 0.45 + r() * 0.35 }))
  const sparks = many(16, () => ({ x: r(), y: 0.45 + r() * 0.5, s: r() * 50, z: 0.5 + r() }))
  const lamps = many(9, () => ({ x: r(), y: r(), z: 0.25 + r() * r() * 0.85, s: r() * 9 })).sort((a, b) => a.z - b.z)

  const drawLamp = (x: number, y: number, k: number, tilt: number, alpha: number) => {
    c.globalAlpha = alpha * 0.75
    c.globalCompositeOperation = 'lighter'
    c.drawImage(warm, x - 100 * k, y - 100 * k, 200 * k, 200 * k)
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = alpha
    c.save(); c.translate(x, y); c.rotate(tilt)
    c.drawImage(lantern, -27 * k, -36 * k, 54 * k, 72 * k)
    c.restore()
  }

  return (t: number, dt: number, p: number) => {
    c.clearRect(0, 0, w, h)
    const night = smooth(p, evening + 0.25, evening + 0.85)
    const day = 1 - night
    if (night > 0.01) {
      for (const l of lamps) {
        l.y -= (dt * (0.016 + l.z * 0.022))
        if (l.y < -0.12) { l.y = 1.1; l.x = r() }
        // Bagian tengah dibiarkan lebih lapang untuk tulisan
        const x = l.x < 0.5 ? l.x * 0.62 : 1 - (1 - l.x) * 0.62
        drawLamp((x + Math.sin(t * 0.3 + l.s) * 0.018) * w, l.y * h, l.z * unit, Math.sin(t * 0.6 + l.s) * 0.09, night * smooth(1.08 - l.y, 0, 0.18) * (0.55 + l.z * 0.45))
      }
      c.globalCompositeOperation = 'lighter'
      for (const f of sparks) {
        c.globalAlpha = night * clamp(Math.sin(t * 1.3 + f.s) * 1.2)
        const k = 26 * f.z * unit
        c.drawImage(fire, (f.x + Math.sin(t * 0.21 + f.s) * 0.06) * w - k / 2, (f.y + Math.sin(t * 0.33 + f.s * 2) * 0.05) * h - k / 2, k, k)
      }
      c.globalCompositeOperation = 'source-over'
      // Lentera milik tamu yang baru mengirim ucapan
      if (journey.lanternLaunch >= 0) {
        const e = (performance.now() - journey.lanternLaunch) / 1000
        const y = 0.86 - e * 0.055
        drawLamp((0.5 + Math.sin(e * 0.5) * 0.06) * w, y * h, Math.min(1, e) * 1.7 * unit * (1 - e * 0.018), Math.sin(e) * 0.06, 1)
        if (y < -0.2) journey.lanternLaunch = -1
      }
    }
    if (day > 0.01) {
      for (const b of flies) {
        const x = (((b.x + t * 0.012 * (b.kind % 2 ? -1 : 1) + Math.sin(t * 0.37 + b.s) * 0.1) % 1.2) + 1.2) % 1.2 - 0.1
        const y = b.y + Math.sin(t * 0.9 + b.s) * 0.035 + Math.sin(t * 0.31 + b.s) * 0.07
        const flap = 0.25 + 0.75 * Math.abs(Math.sin(t * 7 + b.s))
        const k = 0.34 * b.z * unit
        c.globalAlpha = day * journey.enter
        c.save(); c.translate(x * w, y * h); c.rotate(Math.sin(t * 0.8 + b.s) * 0.5)
        for (const m of [-1, 1]) { c.save(); c.scale(m * flap, 1); c.drawImage(wings[b.kind], 0, -34 * k, 48 * k, 64 * k); c.restore() }
        c.fillStyle = '#2b1024'
        c.beginPath(); c.ellipse(0, 0, 1.8 * k, 13 * k, 0, 0, 7); c.fill()
        c.restore()
      }
    }
    const wind = 0.012 + Math.sin(t * 0.21) * 0.008
    for (const f of fall) {
      f.y += dt * (0.035 + f.z * 0.05)
      f.x += dt * (wind * f.z + Math.sin(t * 0.8 + f.s) * 0.012)
      if (f.y > 1.06) { f.y = -0.06; f.x = r() }
      if (f.x > 1.06) f.x = -0.06
      const k = f.z * unit * 0.5
      c.globalAlpha = 0.92 - night * 0.62
      c.save(); c.translate(f.x * w, f.y * h); c.rotate(t * 0.6 * (f.kind % 2 ? 1 : -1) + f.s); c.scale(1, Math.cos(t * 1.4 + f.s * 3) * 0.8 || 0.1)
      c.drawImage(petals[f.kind], -20 * k, -24 * k, 40 * k, 48 * k)
      c.restore()
    }
    c.globalAlpha = 1
  }
}
