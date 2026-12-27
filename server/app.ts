import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { ATTENDANCE, type Attendance, type Db } from './db.ts'

const WINDOW_MS = 10 * 60_000
const MAX_PER_WINDOW = 12

const clean = (v: unknown, max: number) =>
  typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max) : ''

export function createApi(db: Db) {
  const hits = new Map<string, { n: number; reset: number }>()
  const limited = (ip: string) => {
    const now = Date.now()
    if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k)
    const h = hits.get(ip)
    if (!h || h.reset < now) {
      hits.set(ip, { n: 1, reset: now + WINDOW_MS })
      return false
    }
    return ++h.n > MAX_PER_WINDOW
  }

  const api = new Hono()

  api.get('/api/wishes', (c) => {
    const before = Number(c.req.query('before'))
    const wishes = db.wishes(Number.isSafeInteger(before) && before > 0 ? before : Number.MAX_SAFE_INTEGER, 12)
    c.header('Cache-Control', 'no-store')
    return c.json({ wishes, total: db.wishCount() })
  })

  api.post('/api/rsvp', bodyLimit({ maxSize: 8 * 1024 }), async (c) => {
    // Server hanya mendengarkan di 127.0.0.1, jadi header ini selalu dari Cloudflare Tunnel.
    if (limited(c.req.header('cf-connecting-ip') ?? 'local'))
      return c.json({ error: 'Terlalu banyak kiriman. Coba lagi 10 menit lagi.' }, 429)

    const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null
    if (!body || typeof body !== 'object') return c.json({ error: 'Data tidak terbaca. Muat ulang halaman lalu kirim lagi.' }, 400)
    if (body.website) return c.json({ ok: true }) // jebakan bot

    const name = clean(body.name, 80)
    const message = clean(body.message, 500)
    const token = clean(body.token, 64)
    const attendance = body.attendance as Attendance
    if (!name) return c.json({ error: 'Isi nama Anda dulu.' }, 400)
    if (!ATTENDANCE.includes(attendance)) return c.json({ error: 'Pilih apakah Anda bisa hadir.' }, 400)
    if (!/^[\w-]{16,64}$/.test(token)) return c.json({ error: 'Muat ulang halaman lalu kirim lagi.' }, 400)
    const guests = attendance === 'tidak' ? 0 : Math.min(5, Math.max(1, Math.trunc(Number(body.guests)) || 1))

    db.save({ token, name, attendance, guests, message })
    return c.json({ ok: true })
  })

  return api
}
