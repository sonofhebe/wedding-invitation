import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

export const ATTENDANCE = ['hadir', 'tidak', 'ragu'] as const
export type Attendance = (typeof ATTENDANCE)[number]
export type Rsvp = { token: string; name: string; attendance: Attendance; guests: number; message: string }
export type Wish = { id: number; name: string; message: string; createdAt: string }

export function openDb(path: string) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 4000;
    CREATE TABLE IF NOT EXISTS rsvp (
      id INTEGER PRIMARY KEY,
      token TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      attendance TEXT NOT NULL,
      guests INTEGER NOT NULL,
      message TEXT NOT NULL,
      hidden INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
    );
  `)
  // Token milik peramban tamu: mengirim ulang berarti memperbarui jawabannya sendiri.
  const save = db.prepare(`
    INSERT INTO rsvp (token, name, attendance, guests, message) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(token) DO UPDATE SET
      name = excluded.name, attendance = excluded.attendance,
      guests = excluded.guests, message = excluded.message`)
  const page = db.prepare(`
    SELECT id, name, message, created_at AS createdAt FROM rsvp
    WHERE hidden = 0 AND message <> '' AND id < ? ORDER BY id DESC LIMIT ?`)
  const count = db.prepare(`SELECT count(*) AS n FROM rsvp WHERE hidden = 0 AND message <> ''`)
  return {
    raw: db,
    save: (r: Rsvp) => void save.run(r.token, r.name, r.attendance, r.guests, r.message),
    wishes: (before: number, limit: number) => page.all(before, limit) as unknown as Wish[],
    wishCount: () => (count.get() as { n: number }).n,
    close: () => db.close(),
  }
}
export type Db = ReturnType<typeof openDb>
