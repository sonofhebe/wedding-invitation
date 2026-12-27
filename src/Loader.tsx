import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

/** Cincin di index.html tampil sebelum JavaScript siap; komponen ini hanya mendekatkannya mengikuti kemajuan. */
const el = document.getElementById('pemuat')

export function Loader({ progress, done, onSkip }: { progress: number; done: boolean; onSkip: () => void }) {
  const [slow, setSlow] = useState(false)
  const p = done ? 1 : progress
  useEffect(() => {
    el?.style.setProperty('--p', String(p))
    el?.setAttribute('aria-valuenow', String(Math.round(p * 100)))
  }, [p])
  useEffect(() => {
    if (!done) return
    el?.classList.add('pemuat-selesai')
    const id = setTimeout(() => el?.remove(), 600)
    return () => clearTimeout(id)
  }, [done])
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 20_000)
    return () => clearTimeout(id)
  }, [])
  if (!el || !slow || done) return null
  return createPortal(
    <div className="absolute inset-x-0 bottom-[max(2rem,8svh)] px-6 text-center">
      <p>Koneksi sedang lambat.</p>
      <button type="button" className="tombol tombol-garis mt-3" onClick={onSkip}>Buka tanpa 3D</button>
    </div>, el)
}
