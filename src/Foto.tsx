import { useEffect, useRef, useState } from 'react'

type Photo = { src: string; alt: string }
const EVENT = 'buka-foto'
export const openPhoto = (p: Photo) => window.dispatchEvent(new CustomEvent(EVENT, { detail: p }))

/** Foto yang bisa ditekan untuk dilihat satu layar penuh. */
export function Photo({ src, alt, className }: Photo & { className: string }) {
  return (
    <button type="button" onClick={() => openPhoto({ src, alt })} aria-label={`Perbesar: ${alt}`} className={`block cursor-zoom-in overflow-hidden ${className}`}>
      <img src={src} alt={alt} decoding="async" className="size-full object-cover transition-transform duration-500 hover:scale-[1.03]" />
    </button>
  )
}

export function PhotoViewer() {
  const [photo, setPhoto] = useState<Photo | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const show = (e: Event) => setPhoto((e as CustomEvent<Photo>).detail)
    addEventListener(EVENT, show)
    return () => removeEventListener(EVENT, show)
  }, [])

  useEffect(() => {
    if (!photo) return
    dialog.current!.showModal()
    document.documentElement.classList.add('foto-terbuka')
    return () => document.documentElement.classList.remove('foto-terbuka')
  }, [photo])

  if (!photo) return null
  const close = () => dialog.current?.close()
  return (
    <dialog ref={dialog} aria-label={photo.alt} onClose={() => setPhoto(null)} onClick={close} className="foto-penuh">
      <img src={photo.src} alt={photo.alt} />
      <button type="button" onClick={close} aria-label="Tutup foto" className="foto-tutup">
        <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
    </dialog>
  )
}
