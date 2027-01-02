/**
 * SEMUA ISI UNDANGAN ADA DI SINI. Ini masih data contoh, silakan diganti.
 * Foto dan musik: taruh berkasnya di folder public/, lalu tulis alamatnya,
 * misalnya '/foto/pertemuan.jpg'. Jika kosong, dipakai foto langit / musik bawaan.
 */
export const wedding = {
  couple: {
    short: ['Rizky', 'May'],
    initials: 'R&M',
    people: [
      { name: 'Rizky', role: 'Putra dari', parents: 'Bapak Slamet Nugraha & Ibu Dewi Lestari', photo: '/foto/rizky.webp' },
      { name: 'May', role: 'Putri dari', parents: 'Bapak Hendra Wijaya & Ibu Ratna Sari', photo: '/foto/may.webp' },
    ],
  },

  invitation:
    'Dengan penuh syukur, kami mengundang Anda untuk hadir dan mendoakan kami di hari pernikahan kami.',

  dateLabel: 'Sabtu, 12 Juni 2027',
  /** Dipakai untuk hitung mundur. +07:00 = WIB. */
  startsAt: '2027-06-12T09:00:00+07:00',

  events: [
    { name: 'Akad nikah', time: '09.00 – 10.30 WIB', start: '2027-06-12T09:00:00+07:00', end: '2027-06-12T10:30:00+07:00' },
    { name: 'Resepsi', time: '18.30 – 21.00 WIB', start: '2027-06-12T18:30:00+07:00', end: '2027-06-12T21:00:00+07:00' },
  ],

  venue: {
    name: 'Pendopo Taman Melati',
    address: 'Jl. Contoh No. 12, Sleman, Yogyakarta',
    mapUrl: 'https://www.google.com/maps/search/?api=1&query=Sleman%2C+Yogyakarta',
  },

  story: [
    { when: '2021', title: 'Kopi yang keburu dingin', text: 'Dikenalkan seorang teman, kami mengobrol sampai kedainya tutup.', photo: '/foto/cerita-kopi.webp' },
    { when: '2024', title: 'Matahari terbit di Merbabu', text: 'Di puncak, kami sadar ingin terus berjalan ke arah yang sama.', photo: '/foto/cerita-merbabu.webp' },
    { when: '2026', title: 'Satu pertanyaan, satu jawaban', text: 'Rizky bertanya di teras rumah. May menjawab sebelum kalimatnya selesai.', photo: '/foto/cerita-cincin.webp' },
  ],

  /** Bingkai kosong di ujung cerita. Kosongkan `title` untuk menyembunyikan. */
  storyEnd: { title: 'Foto berikutnya', text: 'Bingkai ini kami kosongkan untuk foto hari pernikahan kami, bersama Anda.' },

  /** Kosongkan array ini untuk menyembunyikan bagian tanda kasih. */
  gifts: [
    { bank: 'Bank Contoh', number: '1111 1111 11', holder: 'Rizky' },
    { bank: 'Bank Contoh', number: '0000 0000 00', holder: 'May' },
  ],

  /** QRIS: taruh gambarnya di public/foto/, tulis alamat dan nama penerimanya. Kosongkan `image` untuk menyembunyikan. */
  qris: { image: '/foto/qris-contoh.png', holder: 'Rizky & May' },

  closing: 'Kehadiran dan doa Anda adalah hadiah terindah bagi kami. Sampai bertemu di taman.',

  music: '/musik/reverie-saxophone.mp3',
  /** Lisensi lagu ini mewajibkan nama pemain dicantumkan. Kosongkan `text` jika memakai lagu sendiri. */
  musicCredit: {
    text: 'Musik: Rêverie (Debussy) oleh David Hernando Vitores, CC BY-SA 4.0',
    url: 'https://commons.wikimedia.org/wiki/Special:Redirect/page/45055647',
  },
}

/** Foto cerita, atau foto langit bawaan bila kosong. */
export const storyPhoto = (i: number) => wedding.story[i].photo || `/aset/foto-${(i % 3) + 1}.webp`

/** Nama tamu dari alamat. Tanda & yang tidak ditulis %26 tetap dianggap bagian dari nama. */
export function guestName(search: string) {
  const parts = search.replace(/^\?/, '').split('&')
  const at = parts.findIndex((p) => p.startsWith('to='))
  if (at < 0) return ''
  let end = at + 1
  while (end < parts.length && !parts[end].includes('=')) end++
  let name = parts.slice(at, end).join('&').slice(3).replace(/\+/g, ' ')
  try { name = decodeURIComponent(name) } catch { /* alamat rusak, pakai apa adanya */ }
  return name.replace(/\s+/g, ' ').replace(/[\s&]+$/, '').trim().slice(0, 60)
}
