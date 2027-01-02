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

  /** Doa dan ayat. Kosongkan array ini untuk menyembunyikan bagiannya. */
  verses: [
    {
      arabic: 'وَمِنْ ءَايَٰتِهِۦٓ أَنْ خَلَقَ لَكُم مِّنْ أَنفُسِكُمْ أَزْوَٰجࣰا لِّتَسْكُنُوٓا۟ إِلَيْهَا وَجَعَلَ بَيْنَكُم مَّوَدَّةࣰ وَرَحْمَةًۚ إِنَّ فِى ذَٰلِكَ لَءَايَٰتࣲ لِّقَوْمࣲ يَتَفَكَّرُونَ',
      meaning: 'Di antara tanda-tanda kebesaran-Nya, Dia menciptakan pasangan bagimu dari jenismu sendiri agar kamu merasa tenteram bersamanya, dan Dia menjadikan rasa kasih dan sayang di antaramu. Sungguh, pada yang demikian itu ada tanda-tanda bagi kaum yang berpikir.',
      source: 'QS. Ar-Rum: 21',
    },
    {
      arabic: 'بَارَكَ اللَّهُ لَكَ وَبَارَكَ عَلَيْكَ وَجَمَعَ بَيْنَكُمَا فِي خَيْرٍ',
      meaning: 'Semoga Allah memberkahimu dalam suka dan duka, dan menyatukan kalian berdua dalam kebaikan.',
      source: 'Doa untuk pengantin, HR. Abu Dawud dan Tirmidzi',
    },
  ],

  /** Galeri, paling pas enam foto. Kosongkan array ini untuk menyembunyikan bagiannya. */
  gallery: [
    { src: '/foto/galeri-gandengan.webp', alt: 'Bergandengan tangan di taman' },
    { src: '/foto/galeri-melati.webp', alt: 'Ronce melati di atas meja' },
    { src: '/foto/galeri-tangan.webp', alt: 'Dua tangan yang saling menggenggam' },
    { src: '/foto/galeri-meja.webp', alt: 'Meja jamuan di bawah pepohonan' },
    { src: '/foto/galeri-buket.webp', alt: 'Buket bunga putih' },
    { src: '/foto/galeri-senja.webp', alt: 'Berdansa saat matahari terbenam' },
  ],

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
