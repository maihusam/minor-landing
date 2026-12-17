const all = (q, from = document) => [...from.querySelectorAll(q)]
const $ = (q) => document.querySelector(q)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const light = navigator.connection?.saveData
document.documentElement.classList.add('js')

// ---- downloads: what exists for the visitor's computer
const release = __RELEASE__
const SYSTEMS = {
  windows: { name: 'Windows', needs: 'Windows 10 or 11, 64-bit', kind: '.exe' },
  mac: { name: 'macOS', needs: '', kind: '.dmg' },
  linux: { name: 'Linux', needs: '', kind: '.AppImage' }
}
const ua = navigator.userAgent
const phone = /Android|iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
const os = /Macintosh/.test(ua) ? 'mac' : /Windows/.test(ua) || phone ? 'windows' : /Linux/.test(ua) ? 'linux' : 'windows'
const here = release[os]
const link = (f) => f.url ?? `./download/${f.file}`

/** An installer is no use on a phone, so the page is passed on to the computer instead. */
async function pass(e) {
  e.preventDefault()
  const url = location.href.split('#')[0]
  try {
    if (navigator.share) await navigator.share({ title: 'Analog', url })
    else {
      await navigator.clipboard.writeText(url)
      e.target.textContent = 'Link copied'
    }
  } catch {
    /* the share sheet was closed */
  }
}
for (const a of all('[data-get]')) {
  const main = a.dataset.get === 'main'
  if (phone) {
    a.textContent = main ? 'Send link to my computer' : 'Send link'
    a.addEventListener('click', pass)
  } else if (here) {
    a.href = link(here)
    a.download = ''
    if (main) a.textContent = `Download for ${SYSTEMS[os].name}`
  } else if (main) a.textContent = 'See downloads'
}
if (here) $('[data-fine]').textContent += ` for ${SYSTEMS[os].needs || SYSTEMS[os].name}, ${here.mb} MB.`
else $('[data-fine]').textContent += '.'
$('#warn').hidden = !release.windows
$('#systems').append(
  ...Object.entries(SYSTEMS).map(([id, s]) => {
    const li = document.createElement('li')
    const f = release[id]
    li.innerHTML = `<b>${s.name}</b><span>${f ? [s.needs, f.file.slice(f.file.lastIndexOf('.')), `${f.mb} MB`].filter(Boolean).join(', ') : s.kind}</span>`
    const end = document.createElement(f ? 'a' : 'em')
    if (f) Object.assign(end, { className: 'btn small', href: link(f), download: '', textContent: 'Download' }).setAttribute('aria-label', `${phone ? 'Send link' : 'Download'} for ${s.name}`)
    else Object.assign(end, { className: 'wait', textContent: 'Not available yet' })
    if (f && phone) {
      end.textContent = 'Send link'
      end.addEventListener('click', pass)
    }
    li.append(end)
    return li
  })
)

// ---- header line, cards that slide in, buttons that lean towards the pointer
const bar = $('.bar')
const onScroll = () => bar.classList.toggle('on', scrollY > 8)
addEventListener('scroll', onScroll, { passive: true })
onScroll()

const show = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && (e.target.classList.add('in'), show.unobserve(e.target))), { rootMargin: '0px 0px -8% 0px' })
all('[data-show]').forEach((c) => show.observe(c))

if (!calm && matchMedia('(hover: hover)').matches)
  for (const b of all('.btn')) {
    b.addEventListener('pointermove', (e) => {
      const r = b.getBoundingClientRect()
      b.style.setProperty('--mx', `${((e.clientX - r.left) / r.width - 0.5) * 6}px`)
      b.style.setProperty('--my', `${((e.clientY - r.top) / r.height - 0.5) * 5}px`)
    })
    b.addEventListener('pointerleave', () => b.removeAttribute('style'))
  }

// ---- loops load after the page and only play while they can be seen
if (!calm && !light) {
  const near = new IntersectionObserver(
    (es) =>
      es.forEach(({ target: v, isIntersecting: on }) => {
        if (!on) return v.pause()
        if (!v.src) {
          v.src = `./ui/${v.dataset.loop}.mp4`
          v.addEventListener('playing', () => v.classList.add('live'), { once: true })
        }
        v.play().catch(() => {})
      }),
    { threshold: 0.35 }
  )
  const start = () => all('video[data-loop]').forEach((v) => v.offsetParent && near.observe(v))
  document.readyState === 'complete' ? start() : addEventListener('load', start)
}

// ---- the app's screens: tabs above, or the app's own buttons inside the picture
const WORDS = {
  overview: 'The overview: urgent alerts above a globe that shows where logins came from.',
  timeline: 'The timeline: two weeks of events with one row for each of the eight rules.',
  alerts: 'The alerts screen: the list on the left, the evidence in the middle, and what is normal for this person on the right.',
  cases: 'The cases screen: every log file that was added, with its alerts by severity.'
}
const tabs = all('.tabs [role=tab]')
const pill = $('.pill')
const shot = $('#shot')
const theme = $('#theme')
let view = 'alerts'
let mode = 'dark'
let turn = 0
const place = () => {
  const t = tabs.find((x) => x.dataset.view === view)
  pill.style.width = `${t.offsetWidth}px`
  pill.style.transform = `translateX(${t.offsetLeft}px)`
}
const small = matchMedia('(max-width: 600px)')
const paths = (v, m) => small.matches ? { src: `./ui/${v}-${m}-p.webp`, srcset: '' } : ({ src: `./ui/${v}-${m}-s.webp`, srcset: `./ui/${v}-${m}-s.webp 1100w, ./ui/${v}-${m}.webp 2400w` })
async function go(v = view, m = mode) {
  view = v
  mode = m
  for (const t of tabs) {
    t.setAttribute('aria-selected', t.dataset.view === v)
    t.tabIndex = t.dataset.view === v ? 0 : -1
  }
  $('#view').dataset.view = v
  $('#view').setAttribute('aria-labelledby', `t-${v}`)
  theme.setAttribute('aria-pressed', m === 'light')
  theme.lastElementChild.textContent = m === 'light' ? 'Dark theme' : 'Light theme'
  place()
  const mine = ++turn
  const next = new Image()
  Object.assign(next, { className: 'next', sizes: shot.sizes, ...paths(v, m), alt: '' })
  await next.decode().catch(() => {})
  if (mine !== turn) return
  $('#pic').after(next)
  requestAnimationFrame(() => requestAnimationFrame(() => (next.style.opacity = 1)))
  setTimeout(
    () => {
      if (mine === turn) {
        $('#pic source').srcset = `./ui/${v}-${m}-p.webp`
        Object.assign(shot, { src: `./ui/${v}-${m}-s.webp`, srcset: `./ui/${v}-${m}-s.webp 1100w, ./ui/${v}-${m}.webp 2400w`, alt: WORDS[v] })
      }
      shot.decode().catch(() => {}).then(() => next.remove())
    },
    calm ? 0 : 220
  )
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => go(t.dataset.view))
  t.addEventListener('keydown', (e) => {
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key]
    if (to == null) return
    e.preventDefault()
    const n = tabs[(to + tabs.length) % tabs.length]
    n.focus()
    go(n.dataset.view)
  })
})
const flip = () => go(view, mode === 'dark' ? 'light' : 'dark')
theme.addEventListener('click', flip)
all('.hot [data-view]').forEach((b) => b.addEventListener('click', () => go(b.dataset.view)))
$('.hot [data-theme]').addEventListener('click', flip)
shot.alt = WORDS.alerts
place()
addEventListener('resize', place)
document.fonts.ready.then(place)
