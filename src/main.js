// The log as a wave, which scrolling turns into a landscape. There, left to right is the hour,
// front to back is the day, and the height is how busy it was. Scrolling moves the camera.
import log from './data/log.json'

const $ = (q, el = document) => el.querySelector(q)
const $$ = (q, el = document) => [...el.querySelectorAll(q)]
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const ease = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)

// the sample log: the time of every line, and how many lines each hour has
const HOUR = 3600e3
const times = []
let at = log.from
for (const gap of log.gaps.split(' ')) times.push((at += parseInt(gap, 36) * 1000))
const start = Math.floor(log.from / (24 * HOUR)) * 24 * HOUR
const DAYS = 13
const hourly = Array(DAYS * 24).fill(0)
for (const t of times) hourly[Math.floor((t - start) / HOUR)]++
const alertAt = (rule) => log.alerts.find((a) => a.ruleId === rule)
const fmt = (t, o) => new Date(t).toLocaleString('en-GB', { timeZone: 'UTC', ...o })

// how busy each moment of the log is, as a smooth curve. An ordinary busy hour is about 1.
const usualTop = [...hourly].sort((a, b) => b - a)[12]
const height = (i) => Math.min(1.75, (hourly[clamp(i, 0, hourly.length - 1)] ?? 0) / usualTop)
function curve(hours) {
  const x = hours - 0.5
  const i = Math.floor(x)
  const f = x - i
  const s = f * f * (3 - 2 * f)
  return height(i) * (1 - s) + height(i + 1) * s
}

const N = times.length
const canvas = $('canvas')
const g = canvas.getContext('2d')
const WIDE = 3.2
const DEEP = 2.5
const TALL = 0.42
const place = (h, side = 0) => {
  const d = Math.floor(h / 24)
  return [((h % 24) / 24 - 0.5) * WIDE, curve(h), ((d + side) / (DAYS - 1) - 0.5) * DEEP]
}
// a dot is spread a little around its day, and the ridge falls away to both sides
const P = new Float32Array(N * 3)
for (let i = 0; i < N; i++) {
  const s = (Math.random() + Math.random() - 1) * 0.62
  const [x, y, z] = place((times[i] - start) / HOUR, s)
  P.set([x, y * Math.exp(-((s / 0.42) ** 2)) * TALL, z], i * 3)
}
// before the hills, the dots are a wave of thirteen strands, as many as the log has days
const R = Float32Array.from({ length: N * 3 }, Math.random)
/** Where a dot is in the wave, as a place in the window. */
function wave(i, t) {
  const a = R[i * 3]
  const d = (i * 7) % DAYS
  const u = a * 6.283
  const y = 0.7 + (d - 6) * 0.017 + 0.062 * Math.sin(u * 1.15 + t * 0.45 + d * 0.16) + 0.034 * Math.sin(u * 2.4 - t * 0.6 + d * 0.3)
  return [W * (-0.03 + 1.06 * a), H * (y + (R[i * 3 + 1] - 0.5) * 0.012)]
}
const pins = log.alerts.map((a) => {
  const h = (a.firstT - start) / HOUR
  // the two alerts of 7 March share a moment; the second stands just beside the first
  const twin = a.ruleId === 'R1' && a.subject === 'anita.sharma'
  const [x, y, z] = place(h + (twin ? 0.5 : 0))
  return { a, x, y: y * TALL, z, up: 0 }
})
const night = pins.findIndex((p) => p.a.ruleId === 'R2')
let pick = -1

$('.nine').innerHTML = pins.map(({ a }, i) => `<button type="button" aria-pressed="false" data-i="${i}"><time>${fmt(a.firstT, { day: 'numeric', month: 'short' })}</time><span>${a.title}</span></button>`).join('')
const choose = (i) => {
  pick = i
  $$('.nine button').forEach((b, k) => b.setAttribute('aria-pressed', k === i))
}
$('.nine').addEventListener('pointerover', (e) => e.pointerType === 'mouse' && e.target.closest('button') && choose(+e.target.closest('button').dataset.i))
$('.nine').addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && choose(-1))
$('.nine').addEventListener('focusin', (e) => choose(+e.target.closest('button').dataset.i))
$('.nine').addEventListener('click', (e) => e.target.closest('button') && choose(+e.target.closest('button').dataset.i))

// camera: turn, tilt, distance, the point it looks at, and where that point sits in the window
const v = pins[night]
const VIEWS = {
  wide: [
    { yaw: 0.05, tilt: 0.75, far: 4.6, x: 0, y: 0, z: 0, sx: 0.56, sy: 0.6 },
    { yaw: -0.42, tilt: 0.62, far: 4.9, x: 0, y: 0, z: 0, sx: 0.65, sy: 0.52 },
    { yaw: -0.16, tilt: 0.95, far: 5.0, x: 0, y: 0, z: 0, sx: 0.67, sy: 0.5 },
    { yaw: -1.0, tilt: 0.3, far: 1.6, x: v.x, y: v.y, z: v.z, sx: 0.63, sy: 0.72 },
    { yaw: -1.12, tilt: 0.24, far: 1.5, x: v.x, y: v.y, z: v.z, sx: 0.67, sy: 0.75 }
  ],
  tall: [
    { yaw: 0.0, tilt: 0.8, far: 7, x: 0, y: 0, z: 0, sx: 0.5, sy: 0.74 },
    { yaw: -0.5, tilt: 0.7, far: 7.2, x: 0, y: 0, z: 0, sx: 0.5, sy: 0.72 },
    { yaw: -0.16, tilt: 0.95, far: 9.6, x: 0, y: 0, z: 0, sx: 0.5, sy: 0.8 },
    { yaw: -1.0, tilt: 0.34, far: 2.9, x: v.x, y: v.y, z: v.z, sx: 0.36, sy: 0.82 },
    { yaw: -1.35, tilt: 0.28, far: 2.5, x: v.x, y: v.y, z: v.z, sx: 0.4, sy: 0.83 }
  ]
}
const marks = $('.marks')
const mark = (text, x, z, views) => {
  const el = document.createElement('span')
  el.textContent = text
  marks.append(el)
  return { el, x, z, views }
}
const labels = [
  ...[0, 6, 12, 18, 24].map((h) => mark(`${String(h % 24).padStart(2, '0')}:00`, (h / 24 - 0.5) * WIDE, DEEP / 2 + 0.22, [1, 2])),
  ...Array.from({ length: DAYS }, (_, d) => d).filter((d) => d % 2 === 0).map((d) => mark(fmt(start + d * 24 * HOUR, { weekday: 'short', day: 'numeric' }), WIDE / 2 + 0.12, (d / (DAYS - 1) - 0.5) * DEEP, [1, 2]))
]
const say = document.createElement('span')
say.style.cssText = 'color:var(--red);font-weight:640;font-size:17px'
marks.append(say)

let W, H, dpr
function layout() {
  W = canvas.clientWidth
  H = canvas.clientHeight
  dpr = Math.min(2, devicePixelRatio || 1)
  canvas.width = W * dpr
  canvas.height = H * dpr
}
const sections = $$('.steps section') // each has its own view; the last one moves on to a fifth
const texts = sections.map((s) => s.firstElementChild)
/** 0 at the first view, 1 at the second, and so on. It grows with every pixel scrolled. */
const progress = () =>
  sections.reduce((p, s, i) => {
    const r = s.getBoundingClientRect()
    return p + clamp(-r.top / (r.height - (i === sections.length - 1 ? innerHeight : 0)))
  }, 0)
// between two views: an even start, so that the first pixel already counts, and most of the way later
const travel = (x, even) => even * x + (1 - even) * ease(clamp((x - 0.2) / 0.8))
function fade() {
  texts.forEach((t, i) => {
    const from = t.getBoundingClientRect().top - parseFloat(getComputedStyle(t).top)
    const inn = i ? clamp(1.1 - from / (innerHeight * (innerWidth < 800 ? 0.1 : 0.28))) : 1
    const next = sections[i + 1]?.getBoundingClientRect().top
    t.style.opacity = !i ? 1 : Math.min(inn, next === undefined ? 1 : clamp((next - innerHeight * 0.72) / (innerHeight * 0.22)))
  })
}
const mouse = { x: 0, y: 0, sx: 0, sy: 0 }
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return
  mouse.x = e.clientX / innerWidth - 0.5
  mouse.y = e.clientY / innerHeight - 0.5
})

let shown = -1
function draw(ms) {
  requestAnimationFrame(draw)
  if (!W || sections.at(-1).getBoundingClientRect().bottom < -50) return
  const want = progress()
  shown = still ? Math.round(want) : shown < 0 ? want : shown + (want - shown) * 0.14
  mouse.sx += (mouse.x - mouse.sx) * 0.06
  mouse.sy += (mouse.y - mouse.sy) * 0.06
  const views = VIEWS[W / H > 1 ? 'wide' : 'tall']
  const k = Math.min(views.length - 2, Math.floor(shown))
  const f = travel(clamp(shown - k), k ? 0.5 : 0.7)
  const c = {}
  for (const key in views[0]) c[key] = views[k][key] + (views[k + 1][key] - views[k][key]) * f
  if (!still) {
    c.yaw += Math.sin(ms / 5200) * 0.05 + mouse.sx * 0.16
    c.tilt += mouse.sy * 0.06
  }
  const [cy, sy, ct, st] = [Math.cos(c.yaw), Math.sin(c.yaw), Math.cos(c.tilt), Math.sin(c.tilt)]
  const lens = Math.max(H * 1.35, Math.min(W, H * 1.8) * 0.85)
  const see = (x, y, z) => {
    x -= c.x
    y -= c.y
    z -= c.z
    const a = x * cy - z * sy
    const b = x * sy + z * cy
    const d = c.far - (b * ct + y * st)
    if (d < 0.12) return null
    const s = lens / d
    return [c.sx * W + a * s, c.sy * H - (y * ct - b * st) * s, d]
  }

  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.clearRect(0, 0, W, H)
  const red = clamp((shown - 1.35) / 0.55)
  const groups = [[], [], [], [], []]
  const t = still ? 0 : ms / 1000
  const dot = Math.max(1.4, Math.sqrt((W * H) / N) * 0.25) // in the wave; larger in a larger window
  for (let i = 0; i < N; i++) {
    const j = i * 3
    const sway = still ? 0 : Math.sin(P[j] * 4 + P[j + 2] * 2.4 + t * 1.1) * 0.012
    const p = see(P[j], P[j + 1] + sway, P[j + 2])
    if (!p) continue
    // nearer dots are larger and darker
    let near = clamp((c.far + 1.7 - p[2]) / 3.2)
    let size = clamp((lens / p[2]) * 0.0062, 1, 9)
    if (shown < 0.9) {
      // from the wave to the hills, the left side first
      const m = travel(clamp((shown / 0.9) * 1.5 - 0.28 * R[j] - 0.22 * R[j + 2]), 0.45)
      const [x, y] = wave(i, t)
      p[0] = x + (p[0] - x) * m
      p[1] = y + (p[1] - y) * m
      near = 0.75 + (near - 0.75) * m
      size = dot + (size - dot) * m
    }
    if (p[0] < -5 || p[0] > W + 5 || p[1] < -5 || p[1] > H + 5) continue
    groups[Math.min(4, Math.floor(near * 5))].push(p[0], p[1], size)
  }
  g.fillStyle = '#14181b'
  groups.forEach((list, n) => {
    g.globalAlpha = (0.28 + n * 0.17) * (1 - red * 0.35)
    for (let j = 0; j < list.length; j += 3) {
      const s = list[j + 2]
      if (s < 2.6) g.fillRect(list[j] - s * 0.44, list[j + 1] - s * 0.44, s * 0.88, s * 0.88)
      else {
        g.beginPath()
        g.arc(list[j], list[j + 1], s / 2, 0, 7)
        g.fill()
      }
    }
  })
  g.globalAlpha = 1

  const close = shown > 2.6
  const focus = close ? night : shown > 1.6 ? pick : -1
  g.fillStyle = g.strokeStyle = '#d9202e'
  let spot = null
  pins.forEach((p, i) => {
    const to = red * (i === focus ? 0.5 : 0.34) * (close && i !== night ? 0.4 : 1)
    p.up += (to - p.up) * (still ? 1 : 0.12)
    if (p.up < 0.01) return
    const a = see(p.x, p.y, p.z)
    const b = see(p.x, p.y + p.up, p.z)
    if (!a || !b) return
    g.globalAlpha = focus < 0 || i === focus ? 1 : 0.3
    g.lineWidth = i === focus ? 2.6 : 1.6
    g.beginPath()
    g.moveTo(a[0], a[1])
    g.lineTo(b[0], b[1])
    g.stroke()
    g.beginPath()
    g.arc(b[0], b[1], i === focus ? 10 : W < 800 ? 4.5 : 7, 0, 7)
    g.fill()
    if (i === focus) spot = b
  })
  g.globalAlpha = 1
  say.style.opacity = spot && (W > 800 ? close || pick >= 0 : !close && pick >= 0) ? 1 : 0
  if (spot) {
    say.textContent = pins[focus].a.title
    const w = say.offsetWidth
    say.style.transform = `translate(${clamp(spot[0] - w / 2, 10, W - w - 10)}px,${spot[1] - 44}px)`
  }
  const now = Math.floor(shown + 0.15)
  for (const l of labels) {
    const p = see(l.x, 0, l.z)
    const on = p && l.views.includes(now) && shown - now < 0.45 && p[0] > 4 && p[0] < W - 60 && p[1] < H - 24
    l.el.style.opacity = on ? 1 : 0
    if (p) l.el.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-30%,-50%)`
  }
}
addEventListener('resize', layout)
addEventListener('scroll', fade, { passive: true })
document.fonts.ready.then(() => {
  layout()
  fade()
  requestAnimationFrame(draw)
})

// the eight pieces of the A come together when the end is reached
const letter = $('.end-a')
if (!still) {
  letter.classList.add('apart')
  new IntersectionObserver((es, io) => es.some((e) => e.isIntersecting) && (letter.classList.remove('apart'), io.disconnect()), { rootMargin: '0px 0px -30% 0px' }).observe(letter)
}
