import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { relative } from 'node:path'
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { createApi } from './app.ts'
import { openDb } from './db.ts'
import { renderPage } from './page.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const port = Number(process.env.UNDANGAN_PORT ?? 9280)
const db = openDb(process.env.DB_PATH ?? `${root}/data/undangan.db`)
const app = createApi(db)

const indexPath = `${root}/dist/index.html`
if (existsSync(indexPath)) {
  const template = readFileSync(indexPath, 'utf8')
  const page = (url: string) => {
    const u = new URL(url)
    return renderPage(template, process.env.PUBLIC_URL ?? u.origin, u.searchParams.get('to') ?? '')
  }
  app.get('/', (c) => c.html(page(c.req.url)))
  app.get('/index.html', (c) => c.redirect('/'))
  app.use('/assets/*', async (c, next) => {
    await next()
    if (c.res.ok) c.header('Cache-Control', 'public, max-age=31536000, immutable')
  })
  app.use('*', serveStatic({ root: relative(process.cwd(), `${root}/dist`) || '.' }))
}

const server = serve({ fetch: app.fetch, port, hostname: '127.0.0.1' }, () =>
  console.log(`Undangan berjalan di http://127.0.0.1:${port}`),
)
for (const sig of ['SIGINT', 'SIGTERM'] as const)
  process.on(sig, () => {
    server.close()
    db.close()
    process.exit(0)
  })
