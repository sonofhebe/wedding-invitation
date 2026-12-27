import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createApi } from './app.ts'
import { openDb } from './db.ts'
import { guestName } from '../src/wedding.ts'
import { renderPage } from './page.ts'

const setup = () => {
  const db = openDb(':memory:')
  const app = createApi(db)
  const post = (body: unknown, ip = '1') =>
    app.request('/api/rsvp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip },
      body: JSON.stringify(body),
    })
  const wishes = async (q = '') => (await (await app.request('/api/wishes' + q)).json()) as any
  return { db, post, wishes }
}
const ok = { token: 'a'.repeat(20), name: 'Sari', attendance: 'hadir', guests: 2, message: 'Selamat!' }

test('menyimpan dan menampilkan ucapan tanpa data RSVP', async () => {
  const { post, wishes } = setup()
  assert.equal((await post(ok)).status, 200)
  const r = await wishes()
  assert.equal(r.total, 1)
  assert.deepEqual(Object.keys(r.wishes[0]).sort(), ['createdAt', 'id', 'message', 'name'])
})

test('token yang sama memperbarui, bukan menggandakan', async () => {
  const { post, wishes } = setup()
  await post(ok)
  await post({ ...ok, message: 'Diubah' })
  const r = await wishes()
  assert.equal(r.total, 1)
  assert.equal(r.wishes[0].message, 'Diubah')
})

test('menolak isian salah dan membatasi jumlah tamu', async () => {
  const { db, post } = setup()
  assert.equal((await post({ ...ok, name: '  ' })).status, 400)
  assert.equal((await post({ ...ok, attendance: 'x' })).status, 400)
  assert.equal((await post({ ...ok, token: 'x' })).status, 400)
  assert.equal((await post(null)).status, 400)
  await post({ ...ok, guests: 99 })
  assert.equal((db.raw.prepare('SELECT guests FROM rsvp').get() as any).guests, 5)
})

test('jebakan bot, ucapan kosong, dan ucapan tersembunyi tidak tampil', async () => {
  const { db, post, wishes } = setup()
  await post({ ...ok, website: 'spam' })
  await post({ ...ok, message: '' })
  assert.equal((await wishes()).total, 0)
  await post(ok)
  db.raw.exec('UPDATE rsvp SET hidden = 1')
  assert.equal((await wishes()).total, 0)
})

test('membatasi kiriman per IP', async () => {
  const { post } = setup()
  let last = 200
  for (let i = 0; i < 13; i++) last = (await post(ok, 'x')).status
  assert.equal(last, 429)
  assert.equal((await post(ok, 'y')).status, 200)
})

test('halaman berikutnya tidak mengulang ucapan', async () => {
  const { post, wishes } = setup()
  for (let i = 0; i < 15; i++) await post({ ...ok, token: `token-tamu-nomor-${i}` }, String(i))
  const a = await wishes()
  const b = await wishes(`?before=${a.wishes.at(-1).id}`)
  assert.equal(a.wishes.length, 12)
  assert.equal(b.wishes.length, 3)
})

test('nama tamu dengan tanda & terbaca utuh', () => {
  assert.equal(guestName('?to=Dewi%20&%20Suami'), 'Dewi & Suami')
  assert.equal(guestName('?to=Dewi%20%26%20Suami&mode=0'), 'Dewi & Suami')
  assert.equal(guestName('?mode=2&to=Dewi+&+Suami&fbclid=abc'), 'Dewi & Suami')
  assert.equal(guestName('?to=Baday&'), 'Baday')
  assert.equal(guestName('?to=100%'), '100%')
  assert.equal(guestName('?mode=1'), '')
})

test('nama tamu di meta tag di-escape', () => {
  const html = renderPage('<!--meta--><!--/meta-->', 'https://x.id', '"><script>$&')
  assert.ok(!html.includes('<script>'))
  assert.ok(html.includes('&lt;script&gt;$&amp;'))
})
