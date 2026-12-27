import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { brotliCompressSync } from 'node:zlib'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/** Unduh kode taman sejak awal, dan simpan versi brotli model 3D (Cloudflare tidak memampatkan .glb). */
const cepat: Plugin = {
  name: 'cepat',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (_, { bundle }) => Object.values(bundle ?? {})
      .filter((f) => f.type === 'chunk' && f.isDynamicEntry)
      .map((f) => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `/${f.fileName}` }, injectTo: 'head' as const })),
  },
  closeBundle() {
    for (const f of ['tanaman', 'benda']) writeFileSync(`dist/aset/${f}.glb.br`, brotliCompressSync(readFileSync(`dist/aset/${f}.glb`)))
  },
}

/** Beri versi pada alamat foto di wedding.ts, supaya foto yang diganti tidak tertahan di cache. */
const versiFoto: Plugin = {
  name: 'versi-foto',
  enforce: 'pre',
  transform(code, id) {
    if (!/[\\/]src[\\/]wedding\.ts$/.test(id)) return
    return code.replace(/'(\/foto\/[^'?]+)'/g, (asli, url) => {
      const file = `public${url}`
      return existsSync(file) ? `'${url}?v=${createHash('sha1').update(readFileSync(file)).digest('hex').slice(0, 8)}'` : asli
    })
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss(), cepat, versiFoto],
  server: { port: 5173, host: true, proxy: { '/api': 'http://127.0.0.1:9280' } },
  build: { chunkSizeWarningLimit: 1200 },
})
