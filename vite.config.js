import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vite'
import release from './release.json' with { type: 'json' }

// The page only needs this folder, so Vercel can build it. The version, the size and the address of
// the installer are in release.json: change them there after publishing a new one.
const mark = readFileSync(join(import.meta.dirname, 'src/mark.txt'), 'utf8').trim()
// how far each of the eight pieces of the A starts from its place
const AWAY = [[0, -46], [-40, -20], [40, -20], [-58, 2], [58, 2], [0, 18], [-50, 48], [50, 48]]
const pieces = mark.split(/(?=M)/).map((d, i) => `<path d="${d}" style="--x:${AWAY[i][0]}px;--y:${AWAY[i][1]}px"/>`)
const values = { MARK: mark, PIECES: pieces.join(''), VERSION: release.version, MB: release.windows.mb, DOWNLOAD: release.windows.url }

// The page may only load its own files. Left out while developing, because hot reload needs more.
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'"

export default defineConfig({
  base: './',
  plugins: [
    {
      name: 'page',
      transformIndexHtml: {
        order: 'pre',
        handler: (html, ctx) => {
          const out = html.replace(/%([A-Z]+)%/g, (all, k) => values[k] ?? all)
          return ctx.server ? out : out.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`)
        }
      }
    }
  ]
})
