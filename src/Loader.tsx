import { useEffect, useState } from 'react'

/** Layar pemuat: dua cincin tergambar mengikuti kemajuan unduhan, lalu memudar ke amplop. */
export function Loader({ progress, done, onSkip }: { progress: number; done: boolean; onSkip: () => void }) {
  const [gone, setGone] = useState(false)
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (!done) return
    const id = setTimeout(() => setGone(true), 900)
    return () => clearTimeout(id)
  }, [done])
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 25_000)
    return () => clearTimeout(id)
  }, [])
  if (gone) return null
  const p = done ? 1 : progress
  return (
    <div className={`pemuat ${done ? 'pemuat-selesai' : ''}`}>
      <Rings progress={p} />
      <div role="progressbar" aria-label="Menyiapkan taman" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)} className="text-center">
        <p className="font-display text-2xl">Menyiapkan taman</p>
        <p className="mt-1 text-base tabular-nums text-tinta/75">{Math.round(p * 100)}%</p>
      </div>
      {slow && !done && (
        <div className="absolute inset-x-0 bottom-[max(2rem,8svh)] px-6 text-center">
          <p>Koneksi sedang lambat.</p>
          <button type="button" className="tombol tombol-garis mt-3" onClick={onSkip}>Buka tanpa 3D</button>
        </div>
      )}
    </div>
  )
}

function Rings({ progress }: { progress: number }) {
  const draw = (from: number, to: number) => 1 - Math.min(1, Math.max(0, (progress - from) / (to - from)))
  return (
    <svg viewBox="0 0 120 80" className="pemuat-cincin" fill="none" strokeWidth="3.5" strokeLinecap="round" aria-hidden>
      <g stroke="#b3205c" opacity="0.16"><circle cx="46" cy="46" r="25" /><circle cx="74" cy="46" r="25" /></g>
      <g className="pemuat-garis" stroke="#c98518">
        <circle cx="46" cy="46" r="25" pathLength="1" strokeDasharray="1" strokeDashoffset={draw(0, 0.55)} opacity={progress > 0 ? 1 : 0} transform="rotate(-90 46 46)" />
        <circle cx="74" cy="46" r="25" pathLength="1" strokeDasharray="1" strokeDashoffset={draw(0.45, 0.95)} opacity={progress > 0.45 ? 1 : 0} transform="rotate(-90 74 46)" />
      </g>
      <path d="M68 13l3-5h6l3 5-6 7z" fill="#fff" stroke="#c98518" strokeWidth="1.6" strokeLinejoin="round" opacity={progress >= 0.95 ? 1 : 0} className="pemuat-garis" />
    </svg>
  )
}
