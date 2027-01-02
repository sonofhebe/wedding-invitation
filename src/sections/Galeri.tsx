import { Photo } from '../Foto.tsx'
import { wedding } from '../wedding.ts'

export function Galeri() {
  return (
    <section id="galeri" data-stop data-nav="galeri" tabIndex={-1} aria-labelledby="judul-galeri" className="flex min-h-[112svh] flex-col items-center justify-center gap-6 px-5 pt-16 pb-20 landscape:px-[5vw]">
      <h2 id="judul-galeri" data-muncul className="nama-pagi font-swash text-[clamp(2.3rem,min(1.7rem+2.6vw,7svh),3.8rem)] leading-[1.05] text-kamboja">Galeri kami</h2>
      <ul className="galeri">
        {wedding.gallery.map((p, i) => (
          <li key={p.src} data-muncul><Photo {...p} album={wedding.gallery} at={i} className="galeri-foto" /></li>
        ))}
      </ul>
    </section>
  )
}
