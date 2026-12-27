import type { Ref } from 'react'
import { wedding } from './wedding.ts'

/** Amplop tanpa 3D. Tutup, segel, dan suratnya digerakkan GSAP dari App.tsx. */
export function Amplop({ guest, ref }: { guest: string; ref: Ref<HTMLDivElement> }) {
  const size = guest.length <= 12 ? 9.5 : guest.length <= 18 ? 8 : guest.length <= 36 ? 7 : 5.4
  return (
    <div ref={ref} className="amplop">
      <div className="amplop-belakang" />
      <div data-surat className="amplop-surat" aria-hidden>
        <span className="font-swash text-[11cqw] leading-none text-kamboja">{wedding.couple.short.join(' & ')}</span>
        <span className="mt-[2.5cqw] text-[4cqw] font-medium">{wedding.dateLabel}</span>
      </div>
      <svg viewBox="0 0 300 210" className="amplop-depan" aria-hidden>
        <defs>
          <linearGradient id="kantong" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#cb3c76" /><stop offset="1" stopColor="#ae2960" /></linearGradient>
          <linearGradient id="sisi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b52a63" /><stop offset="1" stopColor="#9d1f54" /></linearGradient>
        </defs>
        <path d="M0 0 162 107 0 210zM300 0 138 107l162 103z" fill="url(#sisi)" />
        <path d="M0 210 135 95q15-11 30 0l135 115z" fill="url(#kantong)" />
      </svg>
      <p className="amplop-nama">
        <span className="text-[3.8cqw] font-medium">Kepada</span>
        <span className="font-display leading-[1.08] text-balance break-words" style={{ fontSize: `${size}cqw` }}>{guest}</span>
      </p>
      <div data-tutup className="amplop-tutup" aria-hidden>
        <svg viewBox="0 0 300 116"><path d="M0 0h300L162 107q-12 9-24 0z" fill="#c03871" /><path d="M0 0h300L162 107q-12 9-24 0z" fill="none" stroke="#fff" strokeOpacity=".16" /></svg>
        <span data-segel className="amplop-segel font-display">{wedding.couple.initials}</span>
      </div>
    </div>
  )
}
