import { type TouchEvent, useEffect, useRef, useState } from 'react'

type Photo = { src: string; alt: string }
type View = { album: Photo[]; at: number }
const EVENT = 'buka-foto'

/** Foto yang bisa ditekan untuk dilihat satu layar penuh. Dengan `album`, foto lain bisa dilihat bergantian. */
export function Photo({ src, alt, className, album = [{ src, alt }], at = 0 }: Photo & { className: string } & Partial<View>) {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new CustomEvent<View>(EVENT, { detail: { album, at } }))} aria-label={`Perbesar: ${alt}`} className={`block cursor-zoom-in overflow-hidden ${className}`}>
      <img src={src} alt={alt} decoding="async" loading={album.length > 1 ? 'lazy' : undefined} className="size-full object-cover transition-transform duration-500 hover:scale-[1.03]" />
    </button>
  )
}

export function PhotoViewer() {
  const [view, setView] = useState<View | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const from = useRef({ x: 0, y: 0 })
  const open = !!view

  useEffect(() => {
    const show = (e: Event) => setView((e as CustomEvent<View>).detail)
    addEventListener(EVENT, show)
    return () => removeEventListener(EVENT, show)
  }, [])

  useEffect(() => {
    if (!open) return
    dialog.current!.showModal()
    document.documentElement.classList.add('foto-terbuka')
    return () => document.documentElement.classList.remove('foto-terbuka')
  }, [open])

  if (!view) return null
  const { album, at } = view
  const photo = album[at]
  const many = album.length > 1
  const close = () => dialog.current?.close()
  const move = (step: number) => many && setView({ album, at: (at + step + album.length) % album.length })
  const swiped = (e: TouchEvent) => {
    const dx = e.changedTouches[0].clientX - from.current.x
    const dy = e.changedTouches[0].clientY - from.current.y
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) move(-Math.sign(dx))
  }
  return (
    <dialog
      ref={dialog} aria-label={photo.alt} onClose={() => setView(null)} onClick={close} className="foto-penuh"
      onKeyDown={(e) => { if (e.key === 'ArrowRight') move(1); if (e.key === 'ArrowLeft') move(-1) }}
      onTouchStart={(e) => { from.current = { x: e.touches[0].clientX, y: e.touches[0].clientY } }} onTouchEnd={swiped}
    >
      <img key={photo.src} src={photo.src} alt={photo.alt} />
      {many && ([[-1, 'Foto sebelumnya', 'left-3', 'M14.5 5.5 8 12l6.5 6.5'], [1, 'Foto berikutnya', 'right-3', 'M9.5 5.5 16 12l-6.5 6.5']] as const).map(([step, label, side, d]) => (
        <button key={label} type="button" aria-label={label} onClick={(e) => { e.stopPropagation(); move(step) }} className={`foto-pindah ${side}`}>
          <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
        </button>
      ))}
      <button type="button" onClick={close} aria-label="Tutup foto" className="foto-tutup">
        <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
    </dialog>
  )
}
