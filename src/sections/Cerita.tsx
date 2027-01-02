import { type CSSProperties, type TouchEvent, useEffect, useRef } from 'react'
import { Photo } from '../Foto.tsx'
import { storyPhoto, wedding } from '../wedding.ts'

/**
 * Cerita sebagai foto yang dijepit di seutas tali lampu. Halaman tetap digulir ke bawah, tetapi
 * panggungnya diam dan talinya yang bergeser, satu foto setiap kali. Bingkai terakhir kosong:
 * untuk foto hari pernikahan bersama para tamu.
 */
const day = wedding.dateLabel.split(', ').at(-1)!
const prints = [
  ...wedding.story.map((s, i) => ({ ...s, src: storyPhoto(i) })),
  ...(wedding.storyEnd.title ? [{ when: day.split(' ').at(-1)!, ...wedding.storyEnd, src: '' }] : []),
]
const last = prints.length - 1

// Tali dihitung dalam satuan jarak antarfoto, dengan lebihan di kedua ujung sampai keluar layar
const SPARE = 3
const half = last / 2 + SPARE
/** Kendurnya tali: 1 di tengah, 0 di ujung. */
const sag = (x: number) => 1 - ((x - last / 2) / half) ** 2
// Tidak ada lampu di tempat foto dijepit
const bulbs = Array.from({ length: half * 8 + 1 }, (_, i) => i / 4 - SPARE).filter((x) => x % 1 || x < 0 || x > last)

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
/** Tiap foto berhenti sejenak di tengah sebelum bergeser ke foto berikutnya. */
const settle = (v: number) => {
  const i = Math.floor(v)
  const f = clamp((v - i - 0.18) / 0.64, 0, 1)
  return i + f * f * (3 - 2 * f)
}

export function Cerita({ still }: { still: boolean }) {
  const root = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const touch = useRef({ x: 0, y: 0 })

  const room = () => root.current!.offsetHeight - stage.current!.offsetHeight
  const raw = () => clamp(-root.current!.getBoundingClientRect().top / Math.max(1, room()), 0, 1) * last
  const show = (i: number) => {
    const top = scrollY + root.current!.getBoundingClientRect().top + (room() * clamp(i, 0, last)) / Math.max(1, last)
    window.scrollTo({ top, behavior: still ? 'instant' : 'smooth' })
  }

  useEffect(() => {
    const el = stage.current!
    const cards = [...el.querySelectorAll<HTMLElement>('[data-ayun]')].map((card) => ({ card, angle: 0, speed: 0 }))
    let [raf, prev, pos] = [0, 0, settle(raw())]
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - prev) / 1000)
      prev = now
      const before = pos
      const to = settle(raw())
      pos = still ? to : pos + (to - pos) * (1 - Math.exp(-11 * dt))
      el.style.setProperty('--pos', pos.toFixed(4))
      if (still) return
      // Foto tertinggal sedikit saat tali bergerak, lalu berayun sampai tenang
      const pull = clamp(dt ? ((pos - before) / dt) * 5 : 0, -9, 9)
      cards.forEach((c, i) => {
        c.speed += ((pull - c.angle) * 46 - c.speed * 4.2) * dt
        c.angle += c.speed * dt
        c.card.style.rotate = `${(c.angle + Math.sin(now / 1500 + i * 2.1) * 0.7).toFixed(3)}deg`
      })
    }
    // Hanya bekerja selama bagian ini terlihat
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf)
      if (!e.isIntersecting) return
      prev = performance.now()
      raf = requestAnimationFrame(frame)
    })
    io.observe(root.current!)
    return () => { io.disconnect(); cancelAnimationFrame(raf) }
  }, [still])

  // Menggeser foto ke samping juga berpindah foto
  const end = (e: TouchEvent) => {
    const dx = e.changedTouches[0].clientX - touch.current.x
    const dy = e.changedTouches[0].clientY - touch.current.y
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) show(Math.round(raw()) - Math.sign(dx))
  }

  return (
    <section
      ref={root} id="cerita" data-stop data-nav="cerita" tabIndex={-1} aria-labelledby="judul-cerita"
      style={{ height: `calc(100svh + ${last * 80}svh)` }}
    >
      <div
        ref={stage} className="jemuran"
        onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY } }}
        onTouchEnd={end}
      >
        <h2 id="judul-cerita" data-muncul className="jemuran-judul nama-pagi">Cerita kami</h2>
        <div className="jemuran-tali">
          <svg aria-hidden viewBox={`0 0 ${half * 2} 1`} preserveAspectRatio="none" style={{ left: `calc(var(--langkah) * ${-SPARE})`, width: `calc(var(--langkah) * ${half * 2})` }}>
            <path d={`M0 0 Q${half} 2 ${half * 2} 0`} />
          </svg>
          {bulbs.map((x) => <i key={x} aria-hidden className="jemuran-lampu" style={place(x)} />)}
          <ol>
            {prints.map((p, i) => (
              <li key={p.title} className="jemuran-foto" style={place(i)}>
                <div data-ayun className="jemuran-ayun">
                  <Peg />
                  <article className="jemuran-kertas" style={{ rotate: `${[-1.4, 1.1, -0.7, 1.5][i % 4]}deg` }}>
                    {p.src ? (
                      <div onFocus={(e) => { if ((e.target as Element).matches(':focus-visible')) show(i) }}>
                        <Photo src={p.src} alt={p.title} className="size-full" />
                      </div>
                    ) : (
                      <div className="jemuran-kosong"><span>{day}</span></div>
                    )}
                    <div className="jemuran-tulisan">
                      <p className="font-semibold">{p.when}</p>
                      <h3>{p.title}</h3>
                      <p>{p.text}</p>
                    </div>
                  </article>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}

const place = (x: number): CSSProperties => ({ left: `calc(var(--langkah) * ${x})`, top: `calc(var(--kendur) * ${sag(x).toFixed(4)})` })

/** Jepit jemuran kayu. */
const Peg = () => (
  <svg aria-hidden viewBox="0 0 16 44" className="jemuran-jepit">
    <path d="M2 2h5.4v40H4.2L2 30z" fill="#d9ab72" /><path d="M8.6 2H14v28l-2.2 12H8.6z" fill="#c08f55" />
    <path d="M1 16.5h14v3.4H1z" fill="#8b8f96" /><path d="M1 16.5h14v1.2H1z" fill="#c9cdd3" />
  </svg>
)
