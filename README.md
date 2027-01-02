# Undangan pernikahan 3D

Taman bunga 3D yang dijelajahi dengan scroll, dari pagi sampai malam penuh lentera.
Vite, React, React Three Fiber, GSAP, Tailwind CSS, Hono, dan SQLite bawaan Node (perlu Node 22.18+).

    npm install
    npm run dev      # http://localhost:5173, bisa dibuka dari HP di Wi-Fi yang sama
    npm test
    npm run build && npm start   # versi produksi di http://127.0.0.1:9280

## Mengubah isi

Semua nama, tanggal, lokasi, doa, galeri, rekening, foto, dan musik ada di `src/wedding.ts`.
Taruh foto dan musik di `public/`. Jika `music` dikosongkan, situs memainkan aransemen saksofon "Canon in D"
karya Pachelbel (bebas hak cipta) dari `src/music.ts`. Gambar pratinjau WhatsApp: `public/og.jpg` (1200x630).

## Link tamu

    https://alamat-undangan/?to=Bapak%20Ahmad%20%26%20Keluarga

Tanda `&` di dalam nama sebaiknya ditulis `%26`, tetapi `&` biasa juga terbaca. Mode tampilan dipilih otomatis; untuk mencoba manual
tambahkan `&mode=` dengan angka `0` (tanpa 3D, paling ringan), `1` (ringan), `2` (sedang), atau `3` (tinggi).

## Data tamu

    npm run data                          # daftar jawaban dan jumlah hadir
    npm run --silent data -- csv > tamu.csv
    npm run data -- sembunyikan 12        # sembunyikan ucapan nomor 12

Data tersimpan di `data/undangan.db`. Pengaturan server: `UNDANGAN_PORT`, `DB_PATH`, `PUBLIC_URL`.

## Aset 3D

Tanaman, bebatuan, perabot, lentera, tekstur, dan foto langit berasal dari
[Poly Haven](https://polyhaven.com) dengan lisensi CC0 (bebas dipakai, tanpa kewajiban atribusi).
Yang dipakai situs ada di `public/aset/`. Berkas mentahnya ada di `aset-mentah/` dan hanya
diperlukan untuk mengolah ulang dengan `npm run aset`.

## Foto

Foto contoh di `public/foto/` berasal dari Unsplash ([Unsplash License](https://unsplash.com/license)):
mempelai oleh [Bibek Thakuri](https://unsplash.com/@bibekthakuri) dan [Rizky Motion](https://unsplash.com/@rizky_motion); galeri oleh [Jeremy Wong](https://unsplash.com/@jeremywongweddings),
[Vidit Goswami](https://unsplash.com/@viditgoswami), [aranprime](https://unsplash.com/@aranprime), [Volodymyr Lymariev](https://unsplash.com/@vlmrv),
[Duong Ngan](https://unsplash.com/@nganduong93), dan [Vows on the Move](https://unsplash.com/@vowsonthemove).
Kode QRIS-nya hanya contoh dan tidak bisa dipakai membayar.

## Musik

`public/musik/reverie-saxophone.mp3`: [Rêverie](https://commons.wikimedia.org/wiki/Special:Redirect/page/45055647)
karya Claude Debussy, aransemen saksofon sopran dan piano oleh David Hernando Vitores,
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Perubahan: volume dinaikkan 18 dB. Nama pemain wajib dicantumkan,
di situs ini tampil di bagian penutup (`musicCredit`).

Untuk memakai lagu sendiri tanpa memasukkannya ke repo: taruh berkasnya di `public/musik/`,
tambahkan ke `.gitignore`, lalu isi `.env.local` dengan `VITE_MUSIK=/musik/nama-berkas.mp3` sebelum build.
