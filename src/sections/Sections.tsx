import { type Ref, useEffect, useState } from 'react'
import { ownMusic } from '../music.ts'
import { wedding } from '../wedding.ts'

export function Hero({ titleRef }: { titleRef: Ref<HTMLHeadingElement> }) {
  const [a, b] = wedding.couple.short
  return (
    <section data-stop className="relative flex min-h-svh flex-col items-center px-5 pt-[max(2.5rem,9svh)] text-center">
      <h1 ref={titleRef} tabIndex={-1} data-hero className="nama-pagi font-swash text-[clamp(3.6rem,min(17vw,21svh),11rem)] leading-[0.92] outline-none">
        <span className="block sm:inline">{a}</span>{' '}
        <span className="text-kamboja">&amp;</span>{' '}
        <span className="block sm:inline">{b}</span>
      </h1>
      <p data-hero className="mt-5 text-lg font-medium sm:text-xl">{wedding.dateLabel}</p>
    </section>
  )
}

export function Couple() {
  return (
    <section id="mempelai" data-stop data-nav="mempelai" tabIndex={-1} aria-label="Mempelai" className="flex min-h-svh flex-col items-center justify-center gap-8 px-5 py-28 md:gap-10">
      <p data-muncul className="kaca max-w-xl rounded-3xl px-6 py-4 text-center text-lg leading-relaxed sm:text-xl">{wedding.invitation}</p>
      <div className="grid w-full max-w-md gap-8 md:max-w-3xl md:grid-cols-2">
        {wedding.couple.people.map((p) => (
          <article key={p.name} className="gapura-wadah">
            <div data-muncul className={`gapura kaca flex h-full flex-col items-center pb-9 text-center ${p.photo ? 'px-[0.6rem] pt-[0.6rem]' : 'px-6'}`}>
              {p.photo ? (
                <img src={p.photo} alt={p.name} loading="lazy" className="gapura-foto" />
              ) : (
                <span aria-hidden className="mt-10 font-swash text-[7.5rem] leading-[0.95] text-kamboja">{p.name[0]}</span>
              )}
              <h2 className="mt-6 font-display text-[clamp(2rem,1.6rem+1.6vw,2.75rem)] leading-[1.08]">{p.name}</h2>
              <p className="mt-4 leading-relaxed">{p.role}<br />{p.parents}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

export function Story({ flat }: { flat: boolean }) {
  return (
    <section aria-label="Cerita kami">
      {wedding.story.map((s, i) => (
        <article
          key={s.title}
          id={i === 0 ? 'cerita' : undefined}
          data-stop
          data-nav="cerita"
          tabIndex={-1}
          className={`flex min-h-[115svh] items-end justify-center px-5 pb-[19svh] landscape:items-center landscape:px-[6vw] landscape:pb-0 ${i % 2 ? 'landscape:justify-end' : 'landscape:justify-start'}`}
        >
          <div data-muncul className="w-full max-w-md kaca rounded-3xl p-6 sm:p-8 landscape:w-[42vw]">
            {flat && <StoryImage index={i} src={s.photo} alt={s.title} />}
            <p className="font-semibold text-kamboja">{s.when}</p>
            <h2 className="mt-1 font-display text-[clamp(1.75rem,1.4rem+1.6vw,2.75rem)] leading-[1.1]">{s.title}</h2>
            <p className="mt-3 text-base leading-relaxed sm:text-lg">{s.text}</p>
          </div>
        </article>
      ))}
    </section>
  )
}

function StoryImage({ index, src, alt }: { index: number; src: string; alt: string }) {
  return <img src={src || `/aset/foto-${(index % 3) + 1}.webp`} alt={alt} className="mb-5 max-h-[45svh] w-full rounded-2xl object-cover" />
}

const calendarUrl = (e: (typeof wedding.events)[number]) => {
  const t = (s: string) => new Date(s).toISOString().replace(/[-:]|\.\d{3}/g, '')
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: 'TEMPLATE',
    text: `${e.name} ${wedding.couple.short.join(' & ')}`,
    dates: `${t(e.start)}/${t(e.end)}`,
    location: `${wedding.venue.name}, ${wedding.venue.address}`,
  })}`
}

export function Event() {
  const [weekday, ...rest] = wedding.dateLabel.split(', ')
  return (
    <section id="acara" data-stop data-nav="acara" tabIndex={-1} aria-label="Acara" className="flex min-h-[120svh] items-center justify-center px-5 py-24">
      <div className="gapura-wadah w-full max-w-[25rem]">
        <div data-muncul className="gapura kaca flex flex-col items-center px-6 pt-20 pb-8 text-center sm:px-8">
          <h2 className="font-display leading-[1.05]">
            <span className="block text-2xl">{weekday}</span>
            <span className="block text-[2.35rem] text-kamboja">{rest.join(', ')}</span>
          </h2>
          <Countdown />
          <dl className="mt-6 grid w-full grid-cols-2 gap-x-3">
            {wedding.events.map((e) => (
              <div key={e.name} className="flex flex-col items-center">
                <dt className="font-display text-[min(1.5rem,6.6cqw)] leading-8">{e.name}</dt>
                <dd className="mt-1 text-[0.95rem]">{e.time}</dd>
                <dd>
                  <a href={calendarUrl(e)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-[0.95rem] font-semibold text-kamboja underline underline-offset-4">
                    Simpan tanggal
                  </a>
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 leading-relaxed">
            <strong className="font-semibold">{wedding.venue.name}</strong>
            <br />
            {wedding.venue.address}
          </p>
          <a href={wedding.venue.mapUrl} target="_blank" rel="noreferrer" className="tombol tombol-utama mt-5 w-full">Buka peta lokasi</a>
        </div>
      </div>
    </section>
  )
}

function Countdown() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const left = Math.floor((Date.parse(wedding.startsAt) - now) / 1000)
  if (left <= 0) {
    const over = now > Date.parse(wedding.events.at(-1)!.end)
    return <p className="mt-5 font-display text-2xl">{over ? 'Terima kasih sudah hadir' : 'Hari ini harinya!'}</p>
  }
  const parts: [number, string][] = [
    [Math.floor(left / 86400), 'hari'], [Math.floor(left / 3600) % 24, 'jam'], [Math.floor(left / 60) % 60, 'menit'], [left % 60, 'detik'],
  ]
  return (
    <div role="timer" aria-label={`${parts[0][0]} hari lagi`} className="mt-5 grid w-full grid-cols-4 rounded-2xl border border-white/50 bg-white/35 py-3">
      {parts.map(([n, label]) => (
        <span key={label} aria-hidden>
          <span className="block font-display text-3xl leading-none tabular-nums">{n}</span>
          <span className="mt-1 block text-sm">{label}</span>
        </span>
      ))}
    </div>
  )
}

export function Gifts() {
  return (
    <section id="kado" data-stop data-nav="kado" tabIndex={-1} aria-labelledby="judul-kado" className="flex min-h-svh flex-col items-center justify-center px-5 py-24 text-center malam md:landscape:pt-14">
      <h2 id="judul-kado" data-muncul className="font-display text-[clamp(2.25rem,1.6rem+3vw,4rem)] leading-tight">Tanda kasih</h2>
      <p data-muncul className="mt-3 max-w-md text-lg leading-relaxed">Doa Anda sudah lebih dari cukup. Bila ingin mengirim hadiah, Anda bisa lewat {wedding.qris.image ? 'QRIS atau rekening' : 'rekening'} berikut.</p>
      <ul className="mt-8 grid w-full max-w-md gap-4 md:max-w-3xl md:grid-cols-2">
        {wedding.qris.image && <QrisCard />}
        {wedding.gifts.map((g) => <GiftCard key={g.number} {...g} />)}
      </ul>
    </section>
  )
}

function QrisCard() {
  const { image, holder } = wedding.qris
  return (
    <li data-muncul className="kaca-malam flex flex-col items-center rounded-3xl p-6 md:row-span-2">
      <h3 className="text-xl font-bold tracking-[0.12em]">QRIS</h3>
      <img src={image} alt={`Kode QRIS ${holder}`} loading="lazy" width="800" height="800" className="mt-3 w-full max-w-60 rounded-2xl bg-white md:landscape:max-w-52" />
      <p className="mt-3 font-semibold">{holder}</p>
      <p className="mt-1 mb-4 leading-relaxed">Pindai dari aplikasi bank atau dompet digital, atau simpan gambarnya lalu unggah di sana.</p>
      <a href={image} download className="tombol tombol-lentera mt-auto w-full">Simpan gambar QRIS</a>
    </li>
  )
}

function GiftCard({ bank, number, holder }: (typeof wedding.gifts)[number]) {
  const [state, setState] = useState<'idle' | 'ok' | 'fail'>('idle')
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(number.replace(/\s/g, ''))
      setState('ok')
    } catch {
      setState('fail')
    }
    setTimeout(() => setState('idle'), 3000)
  }
  return (
    <li data-muncul className="kaca-malam rounded-3xl p-6">
      <p>{bank}</p>
      <p className="mt-1 font-display text-3xl tabular-nums select-all">{number}</p>
      <p className="mt-1">{holder}</p>
      <button type="button" onClick={copy} className="tombol tombol-lentera mt-4 w-full" aria-label={`Salin nomor rekening ${holder}`}>
        <span aria-live="polite">{state === 'ok' ? 'Nomor tersalin' : state === 'fail' ? 'Tekan lama nomor untuk menyalin' : 'Salin nomor'}</span>
      </button>
    </li>
  )
}

export function Closing() {
  return (
    <section data-stop aria-label="Penutup" className="flex min-h-svh flex-col items-center justify-center px-5 pt-[41svh] pb-[18svh] [@media(max-height:500px)]:pt-[52svh] [@media(max-height:500px)]:pb-[5svh] text-center malam">
      <p data-muncul className="max-w-lg text-lg leading-relaxed sm:text-xl">{wedding.closing}</p>
      <p data-muncul className="mt-6 font-swash text-[clamp(2.75rem,1.6rem+6vw,6rem)] leading-none text-white">{wedding.couple.short.join(' & ')}</p>
      {!ownMusic && wedding.musicCredit.text && (
        <a href={wedding.musicCredit.url} target="_blank" rel="noreferrer" className="relative mt-8 max-w-xs py-2 text-xs leading-relaxed text-lentera/80 underline-offset-4 hover:underline">{wedding.musicCredit.text}</a>
      )}
    </section>
  )
}
