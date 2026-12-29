// Builds the page as one self-contained index.html in single/, for hosts that take a single file
// (GitHub Pages, Firebase Hosting, or just opening it). pnpm single
// The styles, the script, the fonts and the icons are all put inside it. The share picture stays
// at its address on the site, because previews of a link need a full address.
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { build } from 'vite'

const here = import.meta.dirname
const tmp = join(here, '.work/single-build')
const out = join(here, 'single')

// every asset, the fonts included, inline as data: addresses
await build({ root: here, logLevel: 'warn', build: { outDir: tmp, emptyOutDir: true, assetsInlineLimit: () => true, modulePreload: false } })

const read = (p) => readFileSync(join(tmp, p))
const dataUrl = (p, type) => `data:${type};base64,${read(p).toString('base64')}`
const once = (html, find, replace) => {
  const n = html.split(find).length - 1
  if (n !== 1) throw new Error(`expected one ${find}, found ${n}`)
  return html.replace(find, () => replace)
}

let html = read('index.html').toString()
const files = (re) => [...html.matchAll(re)]

for (const [tag, href] of files(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/g))
  html = once(html, tag, `<style>${read(href)}</style>`)

const scripts = files(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/g)
if (scripts.length !== 1) throw new Error(`expected one script, found ${scripts.length}`)
const [[tag, src]] = scripts
const code = read(src).toString()
if (/<\/script/i.test(code)) throw new Error('the script contains </script>')
html = once(html, tag, `<script type="module">${code}</script>`)

html = once(html, 'href="./icon.svg"', `href="${dataUrl('icon.svg', 'image/svg+xml')}"`)
html = once(html, 'href="./icon.png"', `href="${dataUrl('icon.png', 'image/png')}"`)

// The policy still allows no other script: only this exact one, by its hash.
const hash = createHash('sha256').update(code).digest('base64')
html = once(html, "script-src 'self'", `script-src 'sha256-${hash}'`)

const left = files(/(?:src|href)="\.\/[^"]*"/g).map((m) => m[0])
if (left.length) throw new Error(`still points at files: ${left.join(', ')}`)

rmSync(out, { recursive: true, force: true })
mkdirSync(out)
writeFileSync(join(out, 'index.html'), html)
rmSync(tmp, { recursive: true, force: true })
console.log(`single/index.html, ${Math.round(html.length / 1024)} KB`)
