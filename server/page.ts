import { wedding } from '../src/wedding.ts'

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!)

/** Mengisi meta tag supaya pratinjau link di WhatsApp menyebut nama tamu. */
export function renderPage(template: string, origin: string, guest: string, imageVersion = '') {
  const title = `Undangan pernikahan ${wedding.couple.short.join(' & ')}`
  const to = guest.trim().slice(0, 60)
  const description = `${to ? `Untuk ${to}. ` : ''}${wedding.dateLabel}, ${wedding.venue.name}.`
  const url = `${origin}/${to ? `?to=${encodeURIComponent(to)}` : ''}`
  const image = `${origin}/og.jpg${imageVersion && `?v=${imageVersion}`}`
  const meta = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:site_name" content="${esc(wedding.couple.short.join(' & '))}">`,
    '<meta property="og:locale" content="id_ID">',
    `<meta property="og:image" content="${esc(image)}">`,
    `<meta property="og:image:secure_url" content="${esc(image)}">`,
    '<meta property="og:image:type" content="image/jpeg">',
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    `<meta property="og:image:alt" content="${esc(title)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
  ].join('\n    ')
  return template.replace(/<!--meta-->[\s\S]*?<!--\/meta-->/, () => meta)
}
