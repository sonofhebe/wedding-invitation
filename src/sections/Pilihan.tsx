import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react'

/** Daftar pilihan dengan tampilan sendiri, karena daftar bawaan peramban tidak bisa digayakan. */
export function Pilihan({ label, options, value, onChange }: { label: string; options: string[]; value: number; onChange: (i: number) => void }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(value)
  const root = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)

  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => { if (!root.current!.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    // Geser halaman secukupnya bila daftarnya tertutup navbar
    const over = list.current!.getBoundingClientRect().bottom + 96 - innerHeight
    if (over > 0) window.scrollBy({ top: over, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  const show = () => { setActive(value); setOpen(true) }
  const choose = (i: number) => { onChange(i); setOpen(false) }
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Tab') return setOpen(false)
    const move: Record<string, number> = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: options.length - 1 }
    if (e.key in move) {
      e.preventDefault()
      if (!open) return show()
      setActive(Math.min(options.length - 1, Math.max(0, move[e.key])))
    } else if (open && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      choose(active)
    } else if (open && e.key === 'Escape') setOpen(false)
  }

  return (
    <div ref={root} className="relative grid gap-1.5">
      <span id={`${id}-l`} className="font-semibold">{label}</span>
      <button
        type="button" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-d`} aria-labelledby={`${id}-l ${id}-v`}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={keys}
        className={`isian flex cursor-pointer items-center justify-between text-left ${open ? 'border-kunyit' : ''}`}
      >
        <span id={`${id}-v`}>{options[value]}</span>
        <svg viewBox="0 0 24 24" className={`size-5 text-kunyit transition-transform duration-300 ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m6 9.5 6 6 6-6" /></svg>
      </button>
      {open && (
        <ul ref={list} id={`${id}-d`} role="listbox" aria-labelledby={`${id}-l`} className="pilihan-daftar">
          {options.map((o, i) => (
            <li
              key={o} id={`${id}-${i}`} role="option" aria-selected={i === value}
              onClick={() => choose(i)} onPointerMove={() => setActive(i)}
              className={`flex min-h-12 cursor-pointer items-center justify-between rounded-xl px-4 ${i === value ? 'bg-kunyit font-semibold text-malam' : i === active ? 'bg-white/15 text-white' : 'text-white'} ${i === active && i === value ? 'ring-2 ring-white/80 ring-inset' : ''}`}
            >
              {o}
              {i === value && <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
