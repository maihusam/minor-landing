import { copyFileSync, createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { defineConfig } from 'vite'
import hosted from './release.json' with { type: 'json' }
import links from './site.config.js'

const here = import.meta.dirname
const app = resolve(here, '../analog')
const built = join(app, 'dist')

// The app's folder is not part of this repository, so Vercel cannot read it. There (and in any
// checkout without the app) the version and installers come from release.json. An installer with
// no url is left out, so the page never offers a download that does not work.
const local = !process.env.VERCEL && existsSync(join(app, 'package.json'))
const online = (f) => (f?.url ? f : null)

// Locally, only installers that exist are offered. They come from the app's dist folder, so a new
// installer there shows up here after the next build of this page.
const newest = (test) =>
  !existsSync(built)
    ? null
    : (readdirSync(built)
        .filter((f) => test.test(f))
        .map((file) => ({ file, at: statSync(join(built, file)).mtimeMs, mb: Math.round(statSync(join(built, file)).size / 1e6) }))
        .sort((a, b) => b.at - a.at)[0] ?? null)
const version = local ? JSON.parse(readFileSync(join(app, 'package.json'), 'utf8')).version : hosted.version
const release = local
  ? { windows: newest(/-setup\.exe$/), mac: newest(/\.dmg$/), linux: newest(/\.(AppImage|deb)$/) }
  : { windows: online(hosted.windows), mac: online(hosted.mac), linux: online(hosted.linux) }
const files = local ? Object.values(release).filter(Boolean) : []
const NAMES = { github: 'GitHub', changelog: 'Changelog', contact: 'Contact' }

export default defineConfig({
  base: './',
  define: { __RELEASE__: JSON.stringify(release) },
  resolve: { alias: { '@app': join(app, 'src') } },
  server: { fs: { allow: [here, app] } },
  plugins: [
    {
      name: 'content',
      transformIndexHtml: {
        order: 'pre',
        handler: (html) =>
          html
            .replaceAll('%MARK%', readFileSync(join(here, 'src/mark.txt'), 'utf8'))
            .replaceAll('%VERSION%', version)
            .replace('%LINKS%', Object.keys(NAMES).filter((k) => links[k]).map((k) => `<a href="${links[k]}">${NAMES[k]}</a>`).join(''))
      }
    },
    {
      name: 'installers',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const f = files.find((x) => req.url === '/download/' + x.file)
          if (!f) return next()
          res.setHeader('Content-Type', 'application/octet-stream')
          createReadStream(join(built, f.file)).pipe(res)
        })
      },
      closeBundle() {
        if (!files.length) return
        const to = join(here, 'dist/download')
        mkdirSync(to, { recursive: true })
        for (const f of files) copyFileSync(join(built, f.file), join(to, f.file))
      }
    }
  ]
})
