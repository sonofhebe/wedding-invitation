import { Component, lazy, type ReactNode, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { journey } from './state.ts'
import { guestName, wedding } from './wedding.ts'
import { Amplop } from './Amplop.tsx'
import { Taman2D } from './Taman2D.tsx'
import { Nav } from './Nav.tsx'
import { PhotoViewer } from './Foto.tsx'
import { Loader } from './Loader.tsx'
import * as music from './music.ts'
import { Closing, Couple, Event, Gifts, Hero, Verses } from './sections/Sections.tsx'
import { Galeri } from './sections/Galeri.tsx'
import { Wishes } from './sections/Wishes.tsx'

gsap.registerPlugin(ScrollTrigger)
ScrollTrigger.config({ ignoreMobileResize: true })
// ScrollTrigger mengembalikan setelan ini ke 'auto' bila tidak diberi tahu, lalu peramban melompat ke posisi lama
ScrollTrigger.clearScrollMemory('manual')
const Scene = lazy(() => import('./scene/Scene.tsx'))

const hasWebGL = () => {
  if (new URLSearchParams(location.search).get('mode') === '0') return false
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}

class Guard extends Component<{ onFail: () => void; children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFail() }
  render() { return this.state.failed ? null : this.props.children }
}

/** Ubah posisi scroll menjadi posisi perhentian, berapa pun tinggi tiap bagian. */
function readScroll() {
  const vh = window.innerHeight
  const mid = vh / 2
  const els = document.querySelectorAll<HTMLElement>('[data-stop]')
  let prevEnd = 0
  for (let i = 0; i < els.length; i++) {
    const r = els[i].getBoundingClientRect()
    // Kamera diam selama bagian ini mengisi layar
    const start = i === 0 ? -Infinity : r.top + Math.min(vh * 0.42, r.height / 2)
    const end = r.bottom - Math.min(vh * 0.42, r.height / 2)
    if (mid < start) return i - 1 + (mid - prevEnd) / (start - prevEnd)
    if (mid <= end) return i
    prevEnd = end
  }
  return els.length - 1
}

export function App() {
  const guest = useMemo(() => guestName(location.search), [])
  const still = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const [webgl, setWebgl] = useState(hasWebGL)
  const [fonts, setFonts] = useState(false)
  const [ready, setReady] = useState(false)
  const [progress, setProgress] = useState(0)
  const [asked, setAsked] = useState(false)
  const [opened, setOpened] = useState(false)
  const [covered, setCovered] = useState(true)
  const [playing, setPlaying] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const main = useRef<HTMLElement>(null)
  const cover = useRef<HTMLDivElement>(null)
  const envelope = useRef<HTMLDivElement>(null)
  const heroTitle = useRef<HTMLHeadingElement>(null)

  // Amplop menggambar nama tamu ke tekstur, jadi font harus siap dulu
  useEffect(() => {
    const load = Promise.all(['400 40px Elsie', '400 40px "Elsie Swash Caps"', '500 40px "Albert Sans Variable"'].map((f) => document.fonts.load(f)))
    const limit = new Promise((r) => setTimeout(r, 2500))
    void Promise.race([load, limit]).catch(() => {}).then(() => setFonts(true))
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  useEffect(() => {
    document.body.classList.toggle('terkunci', covered)
    document.documentElement.classList.toggle('tanpa-3d', !webgl)
  }, [covered, webgl])

  useEffect(() => {
    const update = () => { if (!journey.travel) journey.target = readScroll() }
    update()
    addEventListener('scroll', update, { passive: true })
    addEventListener('resize', update)
    const ro = new ResizeObserver(() => { update(); ScrollTrigger.refresh() })
    ro.observe(main.current!)
    return () => { removeEventListener('scroll', update); removeEventListener('resize', update); ro.disconnect() }
  }, [])

  useEffect(() => {
    if (!playing) return
    const vis = () => (document.hidden ? music.pause() : void music.play())
    document.addEventListener('visibilitychange', vis)
    return () => document.removeEventListener('visibilitychange', vis)
  }, [playing])

  const open = () => {
    if (asked) return
    setAsked(true)
    setPlaying(true)
    void music.play().then((ok) => setBlocked(!ok))
  }

  // Tanpa 3D tidak ada unduhan besar lain, jadi lagu bisa diambil sejak awal
  useEffect(() => { if (ready || !webgl) music.prepare() }, [ready, webgl])

  // Roda tetikus belum dianggap izin memutar suara oleh peramban, jadi musik menyusul di klik pertama
  useEffect(() => {
    if (!blocked || !playing) return
    const events = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const
    const retry = (e: Event) => {
      if ((e.target as Element).closest?.('.navbar-musik')) return // tombol musik mengurus dirinya sendiri
      void music.play().then((ok) => ok && setBlocked(false))
    }
    events.forEach((n) => addEventListener(n, retry))
    return () => events.forEach((n) => removeEventListener(n, retry))
  }, [blocked, playing])

  // Menggulir, menggeser ke atas, atau menekan panah bawah juga membuka amplop
  const canOpen = covered && !asked && ready
  useEffect(() => {
    if (!canOpen) return
    let y = 0
    const wheel = (e: WheelEvent) => { if (!e.ctrlKey && e.deltaY > 0) open() }
    const start = (e: TouchEvent) => { y = e.touches[0].clientY }
    // Dibuka saat jari diangkat, bukan saat bergerak: hanya itu yang dianggap izin memutar lagu
    const end = (e: TouchEvent) => { if (!e.touches.length && y - e.changedTouches[0].clientY > 24) open() }
    const key = (e: KeyboardEvent) => { if (['ArrowDown', 'PageDown', 'End'].includes(e.key)) open() }
    addEventListener('wheel', wheel, { passive: true })
    addEventListener('touchstart', start, { passive: true })
    addEventListener('touchend', end, { passive: true })
    addEventListener('keydown', key)
    return () => {
      removeEventListener('wheel', wheel)
      removeEventListener('touchstart', start)
      removeEventListener('touchend', end)
      removeEventListener('keydown', key)
    }
  }, [canOpen])

  // Amplop baru dibuka setelah semua isi taman siap
  useEffect(() => {
    if (!asked || opened) return
    if (ready) reveal()
  }, [asked, opened, ready, webgl])

  const reveal = () => {
    window.scrollTo(0, 0)
    setOpened(true)
    const done = () => {
      setCovered(false)
      requestAnimationFrame(() => heroTitle.current?.focus({ preventScroll: true }))
    }
    if (still) {
      Object.assign(journey, { seal: 1, flap: 1, letter: 1, away: 1, bloom: 1, enter: 1 })
      return done()
    }
    if (!webgl) {
      Object.assign(journey, { seal: 1, flap: 1, letter: 1, away: 1, bloom: 1 })
      const part = gsap.utils.selector(envelope)
      gsap.timeline({ onComplete: done })
        .to('[data-sampul]', { autoAlpha: 0, duration: 0.35 }, 0)
        .to(part('[data-segel]'), { scale: 0, duration: 0.35, ease: 'back.in(2)' }, 0)
        .to(part('[data-tutup]'), { rotateX: 180, duration: 0.65, ease: 'power2.inOut' }, 0.3)
        .set(part('[data-tutup]'), { zIndex: 0 }, 0.65)
        .to(part('[data-surat]'), { yPercent: -62, duration: 0.8, ease: 'power3.out' }, 0.85)
        .to(envelope.current, { y: () => innerHeight * 0.75, rotate: -4, autoAlpha: 0, duration: 0.9, ease: 'power2.in' }, 1.9)
        .to(journey, { enter: 1, duration: 2, ease: 'power2.inOut' }, 1.9)
        .from('[data-hero]', { autoAlpha: 0, y: 28, duration: 0.9, stagger: 0.14, ease: 'power3.out' }, 2.9)
      return
    }
    gsap.timeline({ onComplete: done })
      .to(cover.current, { autoAlpha: 0, duration: 0.4 }, 0)
      .to(journey, { seal: 1, duration: 0.45, ease: 'back.in(2)' }, 0)
      .to(journey, { flap: 1, duration: 0.8, ease: 'power2.inOut' }, 0.4)
      .to(journey, { letter: 1, duration: 0.9, ease: 'power3.out' }, 1)
      .to(journey, { away: 1, duration: 1.1, ease: 'power2.in' }, 2.1)
      .to(journey, { enter: 1, duration: 2.6, ease: 'power2.inOut' }, 2.1)
      .to(journey, { bloom: 1, duration: 3, ease: 'power1.inOut' }, 2.1)
      .from('[data-hero]', { autoAlpha: 0, y: 28, duration: 1, stagger: 0.16, ease: 'power3.out' }, 3.2)
  }

  // Isi tiap bagian muncul lembut saat pertama terlihat
  useEffect(() => {
    if (still || covered) return
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('[data-muncul]').forEach((el) =>
        gsap.from(el, { autoAlpha: 0, y: 36, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } }))
    }, main)
    return () => ctx.revert()
  }, [covered, still])

  const toggleMusic = () => {
    if (playing && !blocked) {
      music.pause()
      return setPlaying(false)
    }
    setPlaying(true)
    void music.play().then((ok) => setBlocked(!ok))
  }

  const onReady = useCallback(() => setReady(true), [])
  const onProgress = useCallback((v: number) => setProgress((p) => Math.max(p, v)), [])
  const onFail = useCallback(() => setWebgl(false), [])
  const to = guest || 'Tamu undangan'
  const names = wedding.couple.short.join(' & ')

  return (
    <>
      {!webgl && <Taman2D still={still} onReady={onReady} />}
      {webgl && fonts && (
        <div aria-hidden className={`pointer-events-none fixed inset-x-0 top-0 h-lvh transition-opacity duration-1000 ${ready ? 'opacity-100' : 'opacity-0'}`}>
          <Guard onFail={onFail}>
            <Suspense fallback={null}>
              <Scene guest={to} still={still} onReady={onReady} onProgress={onProgress} />
            </Suspense>
          </Guard>
        </div>
      )}

      <Loader progress={fonts ? Math.max(progress, 0.05) : 0.02} done={ready} onSkip={onFail} />

      {covered && (
        <div ref={cover} inert={!ready} className="sampul fixed inset-0 z-20 flex flex-col items-center justify-between overflow-y-auto px-6 pt-[max(2rem,7svh)] pb-[max(1.75rem,7svh)] text-center">
          <p data-sampul className="font-display text-[clamp(1.3rem,min(1rem+2vw,5.6svh),2.25rem)] leading-tight">
            Undangan pernikahan
            <br />
            {names}
          </p>
          {webgl ? <p className="sr-only">Kepada {to}</p> : <Amplop ref={envelope} guest={to} />}
          <div data-sampul className="flex shrink-0 flex-col items-center gap-3">
            <button type="button" className="ajakan" onClick={open} disabled={asked}>
              Buka undangan
              <span className="ajakan-panah"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 19V5m-6 6 6-6 6 6" /></svg></span>
            </button>
            <p className="ajakan-petunjuk">
              <span className="hidden pointer-coarse:inline">atau geser ke atas</span>
              <span className="pointer-coarse:hidden">atau gulir ke bawah</span>
            </p>
          </div>
        </div>
      )}

      <main ref={main} inert={covered} className={`relative transition-opacity duration-500 ${opened ? '' : 'opacity-0'}`}>
        <Hero titleRef={heroTitle} />
        <Couple />
        {wedding.verses.length > 0 && <Verses />}
        {wedding.gallery.length > 0 && <Galeri />}
        <Event />
        <Wishes guest={guest} />
        {wedding.gifts.length > 0 && <Gifts />}
        <Closing />
      </main>

      {!covered && <Nav still={still} playing={playing && !blocked} waiting={playing && blocked} onMusic={toggleMusic} />}
      <PhotoViewer />
    </>
  )
}
