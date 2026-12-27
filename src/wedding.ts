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
      { name: 'Rizky', role: 'Putra dari', parents: 'Bapak Slamet Nugraha & Ibu Dewi Lestari', photo: '' },
      { name: 'May', role: 'Putri dari', parents: 'Bapak Hendra Wijaya & Ibu Ratna Sari', photo: '' },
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
    { when: '2021', title: 'Kopi yang keburu dingin', text: 'Dikenalkan seorang teman, kami mengobrol sampai kedainya tutup.', photo: '' },
    { when: '2024', title: 'Matahari terbit di Merbabu', text: 'Di puncak, kami sadar ingin terus berjalan ke arah yang sama.', photo: '' },
    { when: '2026', title: 'Satu pertanyaan, satu jawaban', text: 'Rizky bertanya di teras rumah. May menjawab sebelum kalimatnya selesai.', photo: '' },
  ],

  /** Kosongkan array ini untuk menyembunyikan bagian tanda kasih. */
  gifts: [
    { bank: 'Bank Contoh', number: '1111 1111 11', holder: 'Rizky' },
    { bank: 'Bank Contoh', number: '0000 0000 00', holder: 'May' },
  ],

  closing: 'Kehadiran dan doa Anda adalah hadiah terindah bagi kami. Sampai bertemu di taman.',

  music: '/musik/reverie-saxophone.mp3',
  /** Lisensi lagu ini mewajibkan nama pemain dicantumkan. Kosongkan `text` jika memakai lagu sendiri. */
  musicCredit: {
    text: 'Musik: Rêverie (Debussy) oleh David Hernando Vitores, CC BY-SA 4.0',
    url: 'https://commons.wikimedia.org/wiki/Special:Redirect/page/45055647',
  },
}
