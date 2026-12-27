# Undangan pernikahan 3D

Taman bunga 3D yang dijelajahi dengan scroll, dari pagi sampai malam penuh lentera.
Vite, React, React Three Fiber, GSAP, Tailwind CSS, Hono, dan SQLite bawaan Node (perlu Node 22.18+).

    npm install
    npm run dev      # http://localhost:5173, bisa dibuka dari HP di Wi-Fi yang sama
    npm test
    npm run build && npm start   # versi produksi di http://127.0.0.1:9280

## Mengubah isi

Semua nama, tanggal, lokasi, cerita, rekening, foto, dan musik ada di `src/wedding.ts`.
Taruh foto dan musik di `public/`. Jika `music` dikosongkan, situs memainkan aransemen saksofon "Canon in D"
karya Pachelbel (bebas hak cipta) dari `src/music.ts`. Gambar pratinjau WhatsApp: `public/og.jpg` (1200x630).

## Link tamu

    https://alamat-undangan/?to=Bapak%20Ahmad%20%26%20Keluarga

Tanda `&` di dalam nama harus ditulis `%26`. Kualitas 3D dipilih otomatis; untuk mencoba manual
tambahkan `&kualitas=ringan`, `sedang`, `tinggi`, atau `tanpa3d`.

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

## Musik

`public/musik/sax-and-piano.mp3`: ["Sax and Piano"](https://freemusicarchive.org/music/maarten-schellekens/public-domain-1/sax-and-piano-free-track)
karya Maarten Schellekens, lisensi CC0 1.0 (bebas dipakai tanpa kredit).
