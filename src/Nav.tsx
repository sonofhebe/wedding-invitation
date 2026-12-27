import { type MouseEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { wedding } from './wedding.ts'

const items = [
  { id: 'mempelai', label: 'Mempelai', icon: <path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.4 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" /> },
  { id: 'cerita', label: 'Cerita', icon: <><path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5z" /><path d="M12 6.5v13" /></> },
  { id: 'acara', label: 'Acara', icon: <><rect x="4" y="5.5" width="16" height="14.5" rx="3" /><path d="M4 10.5h16M8.5 3.5v4M15.5 3.5v4" /></> },
  { id: 'kehadiran', label: 'Hadir', icon: <><path d="M8 4h8l2 9.5a6 6 0 0 1-12 0z" /><path d="M12 20v1.5M12 10c1.5 1.6 1.5 4 0 4.5-1.5-.5-1.5-2.9 0-4.5z" /></> },
  { id: 'kado', label: 'Kado', icon: <><rect x="4.5" y="11" width="15" height="9" rx="1.5" /><path d="M3.5 7.5h17V11h-17zM12 7.5V20M12 7.5C10 3 6 4 8 7.5M12 7.5C14 3 18 4 16 7.5" /></> },
].filter((i) => i.id !== 'kado' || wedding.gifts.length > 0)

const sectionOf = (id: string) => document.querySelector<HTMLElement>(`[data-nav="${id}"]`)

function currentSection() {
  const mid = innerHeight / 2
  for (const el of document.querySelectorAll<HTMLElement>('[data-stop]')) {
    const r = el.getBoundingClientRect()
    if (r.top <= mid && r.bottom > mid) return { id: el.dataset.nav ?? '', night: el.classList.contains('malam') }
  }
  return { id: '', night: false }
}

export function Nav({ still, playing, onMusic }: { still: boolean; playing: boolean; onMusic: () => void }) {
  const [at, setAt] = useState({ id: '', night: false })
  const list = useRef<HTMLUListElement>(null)
  const marker = useRef<HTMLLIElement>(null)
  const travel = useRef<gsap.core.Tween>(null)

  useEffect(() => {
    const update = () => {
      const next = currentSection()
      setAt((v) => (v.id === next.id && v.night === next.night ? v : next))
    }
    const stop = () => void travel.current?.kill()
    update()
    addEventListener('scroll', update, { passive: true })
    // Begitu pengunjung menggulir sendiri, perjalanan otomatis berhenti
    const manual = ['wheel', 'touchstart', 'keydown'] as const
    manual.forEach((e) => addEventListener(e, stop, { passive: true }))
    return () => {
      stop()
      removeEventListener('scroll', update)
      manual.forEach((e) => removeEventListener(e, stop))
    }
  }, [])

  // Penanda bergeser ke menu yang aktif
  useEffect(() => {
    const place = () => {
      const a = at.id ? list.current!.querySelector<HTMLElement>(`[href="#${at.id}"]`) : null
      const m = marker.current!
      m.style.opacity = a ? '1' : '0'
      if (!a) return
      m.style.width = `${a.offsetWidth}px`
      m.style.transform = `translateX(${a.offsetLeft}px)`
    }
    place()
    const ro = new ResizeObserver(place)
    ro.observe(list.current!)
    return () => ro.disconnect()
  }, [at.id])

  const go = (e: MouseEvent, id: string) => {
    const el = sectionOf(id)
    if (!el) return
    e.preventDefault()
    const r = el.getBoundingClientRect()
    const short = r.height <= innerHeight * 1.25
    const to = Math.max(0, scrollY + r.top + (short ? (r.height - innerHeight) / 2 + 28 : 0))
    const arrive = () => el.focus({ preventScroll: true })
    travel.current?.kill()
    if (still) {
      window.scrollTo(0, to)
      return arrive()
    }
    // Berjalan menyusuri taman, bukan melompat: makin jauh makin lama
    const pos = { y: scrollY }
    const screens = Math.abs(to - scrollY) / innerHeight
    travel.current = gsap.to(pos, {
      y: to, duration: Math.min(4, 0.9 + screens * 0.4), ease: 'sine.inOut',
      onUpdate: () => window.scrollTo({ top: pos.y, behavior: 'instant' }), onComplete: arrive,
    })
  }

  return (
    <nav aria-label="Bagian undangan" className={`navbar ${at.night ? 'kaca-malam text-lentera' : 'kaca text-tinta'}`}>
      <ul ref={list} className="relative flex flex-1">
        <li ref={marker} aria-hidden className={`navbar-penanda ${at.night ? 'bg-kunyit' : 'bg-kamboja'}`} />
        {items.map((i) => (
          <li key={i.id} className="flex flex-1">
            <a
              href={`#${i.id}`}
              onClick={(e) => go(e, i.id)}
              aria-current={at.id === i.id ? 'location' : undefined}
              className={`navbar-menu ${at.id === i.id ? (at.night ? 'text-malam' : 'text-white') : ''}`}
            >
              <Icon>{i.icon}</Icon>
              {i.label}
            </a>
          </li>
        ))}
      </ul>
      <button type="button" onClick={onMusic} aria-pressed={playing} aria-label="Musik" title={playing ? 'Matikan musik' : 'Putar musik'} className="navbar-musik">
        <Icon>
          <path d="M9 18V6l10-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="16.5" cy="16" r="2.5" />
          {!playing && <path d="M3 3l18 18" />}
        </Icon>
      </button>
    </nav>
  )
}

const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
)
