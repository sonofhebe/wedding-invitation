import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { journey } from '../state.ts'

type Wish = { id: number; name: string; message: string; createdAt: string }
type Saved = { token: string; name: string; attendance: string; guests: number; message: string; sent: boolean }

const KEY = 'undangan-rsvp'
const newToken = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')

function load(guest: string): Saved {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null
    if (s?.token) return s
  } catch { /* penyimpanan diblokir atau rusak: mulai baru */ }
  return { token: newToken(), name: guest, attendance: '', guests: 1, message: '', sent: false }
}

const choices = [['hadir', 'Hadir'], ['ragu', 'Belum pasti'], ['tidak', 'Tidak bisa']]
const date = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })

export function Wishes({ guest }: { guest: string }) {
  const [form, setForm] = useState(() => load(guest))
  const [editing, setEditing] = useState(!form.sent)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [wishes, setWishes] = useState<Wish[]>([])
  const [total, setTotal] = useState(0)
  const [listState, setListState] = useState<'load' | 'ok' | 'fail'>('load')
  const thanks = useRef<HTMLDivElement>(null)
  const set = (p: Partial<Saved>) => setForm((f) => ({ ...f, ...p }))

  const fetchWishes = useCallback(async (before?: number) => {
    try {
      const res = await fetch(`/api/wishes${before ? `?before=${before}` : ''}`)
      if (!res.ok) throw new Error()
      const data = (await res.json()) as { wishes: Wish[]; total: number }
      setWishes((w) => (before ? [...w, ...data.wishes] : data.wishes))
      setTotal(data.total)
      setListState('ok')
    } catch {
      setListState('fail')
    }
  }, [])
  useEffect(() => void fetchWishes(), [fetchWishes])

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const website = new FormData(e.currentTarget).get('website')
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/rsvp', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...form, website }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) return setError(data.error ?? 'Belum terkirim karena server bermasalah. Coba lagi sebentar lagi.')
      const saved = { ...form, sent: true }
      setForm(saved)
      try { localStorage.setItem(KEY, JSON.stringify(saved)) } catch { /* tetap terkirim walau tidak tersimpan */ }
      setEditing(false)
      if (form.message.trim()) journey.lanternLaunch = performance.now()
      void fetchWishes()
      requestAnimationFrame(() => thanks.current?.focus())
    } catch {
      setError('Belum terkirim. Periksa koneksi internet Anda, lalu coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section id="kehadiran" data-stop data-nav="kehadiran" tabIndex={-1} aria-labelledby="judul-ucapan" className="flex min-h-svh flex-col items-center px-5 pt-[24svh] pb-28 md:landscape:pt-[13svh] malam">
      <h2 id="judul-ucapan" data-muncul className="text-center font-display text-[clamp(2.25rem,1.6rem+3vw,4rem)] leading-[1.05]">Nyalakan lentera untuk kami</h2>
      <p data-muncul className="mt-3 max-w-lg text-center text-lg leading-relaxed">Beri tahu kami apakah Anda bisa hadir. Setiap ucapan menerbangkan satu lentera ke langit taman.</p>

      <div className="mt-10 grid w-full max-w-md gap-6 md:max-w-5xl md:grid-cols-2 md:items-start">
        <div data-muncul className="kaca-malam rounded-3xl p-5 sm:p-7">
          {editing ? (
            <form onSubmit={submit} className="grid gap-5">
              <label className="grid gap-1.5 font-semibold">
                Nama
                <input className="isian font-normal" name="name" autoComplete="name" required maxLength={80} value={form.name} onChange={(e) => set({ name: e.target.value })} />
              </label>
              <fieldset>
                <legend className="mb-1.5 font-semibold">Apakah Anda bisa hadir?</legend>
                <div className="grid grid-cols-3 gap-2">
                  {choices.map(([v, label]) => (
                    <label key={v} className="grid min-h-12 cursor-pointer place-items-center rounded-xl border-2 border-lentera/35 px-1 py-2 text-center leading-tight has-checked:border-kunyit has-checked:bg-kunyit has-checked:font-semibold has-checked:text-malam has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-white">
                      <input type="radio" name="attendance" value={v} required checked={form.attendance === v} onChange={() => set({ attendance: v })} className="sr-only" />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
              {form.attendance !== 'tidak' && (
                <label className="grid gap-1.5 font-semibold">
                  Jumlah orang, termasuk Anda
                  <select className="isian font-normal" value={form.guests} onChange={(e) => set({ guests: Number(e.target.value) })}>
                    {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} orang</option>)}
                  </select>
                </label>
              )}
              <label className="grid gap-1.5 font-semibold">
                Ucapan (boleh dikosongkan)
                <textarea className="isian resize-y font-normal" rows={4} maxLength={500} value={form.message} onChange={(e) => set({ message: e.target.value })} />
              </label>
              <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px]" />
              {error && <p role="alert" className="rounded-xl bg-[#ffd9df] px-4 py-3 text-[#7d0f35]">{error}</p>}
              <button className="tombol tombol-lentera text-lg" disabled={busy}>{busy ? 'Mengirim…' : 'Kirim jawaban'}</button>
            </form>
          ) : (
            <div ref={thanks} tabIndex={-1} className="py-4 text-center outline-none">
              <h3 className="font-display text-3xl">Jawaban terkirim</h3>
              <p className="mt-3 leading-relaxed">
                Terima kasih, {form.name}.{' '}
                {form.attendance === 'hadir' ? `Kami menunggu kedatangan Anda (${form.guests} orang).` : form.attendance === 'tidak' ? 'Doa Anda tetap sampai kepada kami.' : 'Kabari kami lagi bila sudah pasti.'}
              </p>
              <button type="button" onClick={() => setEditing(true)} className="tombol mt-5 border-2 border-lentera/40 hover:border-lentera">Ubah jawaban</button>
            </div>
          )}
        </div>

        <div data-muncul className="kaca-malam rounded-3xl p-5 sm:p-7">
          <h3 className="font-display text-2xl">{total ? `${total} ucapan` : 'Ucapan'}</h3>
          {listState === 'load' && <p className="mt-3">Memuat ucapan…</p>}
          {listState === 'fail' && (
            <p className="mt-3">Ucapan belum bisa dimuat.{' '}
              <button type="button" className="min-h-11 cursor-pointer font-semibold underline underline-offset-4" onClick={() => void fetchWishes()}>Coba lagi</button>
            </p>
          )}
          {listState === 'ok' && !wishes.length && <p className="mt-3 leading-relaxed">Belum ada lentera di langit. Jadilah yang pertama menulis ucapan.</p>}
          <ul className="mt-2 divide-y divide-lentera/20">
            {wishes.map((w) => (
              <li key={w.id} className="py-4 [overflow-wrap:anywhere]">
                <p className="font-semibold text-white">{w.name}</p>
                <p className="mt-1 leading-relaxed whitespace-pre-line">{w.message}</p>
                <p className="mt-1 text-sm text-lentera/80">{date.format(new Date(w.createdAt))}</p>
              </li>
            ))}
          </ul>
          {listState === 'ok' && wishes.length > 0 && wishes.length < total && (
            <button type="button" className="tombol mt-3 w-full border-2 border-lentera/40 hover:border-lentera" onClick={() => void fetchWishes(wishes.at(-1)!.id)}>Tampilkan ucapan lainnya</button>
          )}
        </div>
      </div>
    </section>
  )
}
