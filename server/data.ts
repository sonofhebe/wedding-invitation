// npm run data                     ringkasan dan daftar
// npm run --silent data -- csv     ekspor CSV ke layar
// npm run data -- sembunyikan 12   sembunyikan ucapan nomor 12
// npm run data -- tampilkan 12     tampilkan lagi
import { fileURLToPath } from 'node:url'
import { openDb } from './db.ts'

const db = openDb(process.env.DB_PATH ?? fileURLToPath(new URL('../data/undangan.db', import.meta.url)))
const [cmd, id] = process.argv.slice(2)
const rows = () =>
  db.raw.prepare('SELECT id, name, attendance, guests, message, hidden, created_at FROM rsvp ORDER BY id').all()

if (cmd === 'csv') {
  // Awali dengan ' bila sel bisa dibaca sebagai rumus oleh Excel.
  const cell = (v: unknown) => `"${String(v).replace(/^(?=[=+\-@])/, "'").replaceAll('"', '""')}"`
  console.log('no,nama,kehadiran,jumlah,ucapan,disembunyikan,waktu')
  for (const r of rows()) console.log(Object.values(r).map(cell).join(','))
} else if (cmd === 'sembunyikan' || cmd === 'tampilkan') {
  const r = db.raw.prepare('UPDATE rsvp SET hidden = ? WHERE id = ?').run(cmd === 'sembunyikan' ? 1 : 0, Number(id))
  console.log(r.changes ? `Ucapan ${id}: ${cmd}.` : `Tidak ada ucapan nomor ${id}.`)
} else {
  console.table(rows())
  console.table(db.raw.prepare('SELECT attendance AS kehadiran, count(*) AS jawaban, sum(guests) AS orang FROM rsvp GROUP BY 1').all())
}
db.close()
