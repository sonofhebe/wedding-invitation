import { wedding } from '../src/wedding.ts'

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!)

/** Mengisi meta tag supaya pratinjau link di WhatsApp menyebut nama tamu. */
export function renderPage(template: string, origin: string, guest: string) {
  const title = `Undangan pernikahan ${wedding.couple.short.join(' & ')}`
  const to = guest.trim().slice(0, 60)
  const description = `${to ? `Untuk ${to}. ` : ''}${wedding.dateLabel}, ${wedding.venue.name}.`
  const meta = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    `<meta property="og:image" content="${esc(origin)}/og.jpg">`,
  ].join('\n    ')
  return template.replace(/<!--meta-->[\s\S]*?<!--\/meta-->/, () => meta)
}
