// Photographs whole cards of the real app for this page, each at a window size where its text
// is easy to read and nothing is cut. node capture.mjs
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const here = import.meta.dirname
process.env.VIDEO_WORK = join(here, '.work')
const { APP, Clip, openApp, WORK } = await import('../launch-video/app.mjs')
mkdirSync(WORK, { recursive: true })
copyFileSync(join(APP, 'sample-data', 'logs.csv'), join(WORK, 'security-logs-march.csv'))
const csv = readFileSync(join(APP, 'sample-data', 'logs.csv'), 'utf8').split(/\r?\n/)
const more = [['vpn-gateway', /,vpn-gateway,/], ['file-server', /,fileserver,/], ['firewall', /,firewall,/]].map(([n, t]) => { const f = join(WORK, n + '.csv'); writeFileSync(f, [csv[0], ...csv.slice(1).filter((l) => t.test(l))].join('\n')); return f })
const ctx = await openApp({ scale: 2 })
const { app, page, cdp, skip } = ctx
const raw = join(WORK, 'raw')
mkdirSync(raw, { recursive: true })
const size = async (width, height, deviceScaleFactor = 2) => { await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false }); await skip(1500) }
const go = async (h, ms = 3000) => { await page.evaluate((x) => (location.hash = x), h); await skip(ms) }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const card = (title) => page.locator(`.case-scan, section, article, div`).filter({ has: page.locator(`h2:text-is("${title}"), h3:text-is("${title}")`) }).last()
const boxOf = (title) => page.evaluate((t) => { const h = [...document.querySelectorAll('h1,h2,h3,h4')].find((x) => x.textContent.trim().startsWith(t)); let e = h; while (e && !(getComputedStyle(e).borderRadius !== '0px' && e.offsetWidth > 250 && e.offsetHeight > 120)) e = e.parentElement; e ??= h.parentElement; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, radius: getComputedStyle(e).borderRadius, cls: e.className } }, title)
const shoot = async (name, clip) => { const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', ...(clip && { clip: { x: clip.x, y: clip.y, width: clip.width, height: clip.height, scale: 1 } }) }); writeFileSync(join(raw, name + '.png'), Buffer.from(data, 'base64')); console.log(name, JSON.stringify(clip ?? '')) }
try {
  await go('#/cases', 1500)
  const drop = (type) => cdp.send('Input.dispatchDragEvent', { type, x: 800, y: 450, data: { items: [], files: [join(WORK, 'security-logs-march.csv')], dragOperationsMask: 1 } })
  await drop('dragEnter'); await drop('dragOver'); await drop('drop')
  for (let i = 0; i < 300; i++) { await skip(200); await wait(30); if ((await page.evaluate(async () => (await window.api.listImports()).data.length)) && !(await page.locator('.case-scan').count())) break }
  const id = await page.evaluate(async () => (await window.api.listImports()).data[0].id)
  if (!process.argv.includes('loops')) {
  const texts = () => page.evaluate(async (importId) => Promise.all((await window.api.listAlerts({ importId })).data.rows.map(async (r) => ({ id: r.id, rule: r.ruleId, ...(await window.api.getAlert(r.id)).data.explanation }))), id)
  for (let i = 0; i < 200 && !(await texts()).every((e) => e.source === 'llm'); i++) await wait(1000)
  for (let i = 0; i < 60; i++) { const a = (await texts()).find((e) => e.rule === 'R2'); if (i && /success.*(suggest|indicate).*compromised/i.test(a.text) && !/looking for|the tool|followed by a failed|the fact that|previously|which/i.test(a.text) && a.text.length < 180 && /likely|suggest/i.test(a.text)) { console.log(a.text); break } await page.evaluate((n) => window.api.retryExplain(n), a.id) }
  // three more files, so the Cases screen looks like one that is in use
  for (const f of more) {
    const n = await page.evaluate(async () => (await window.api.listImports()).data.length)
    await go('#/cases', 1000)
    const put = (type) => cdp.send('Input.dispatchDragEvent', { type, x: 800, y: 450, data: { items: [], files: [f], dragOperationsMask: 1 } })
    await put('dragEnter'); await put('dragOver'); await put('drop')
    for (let i = 0; i < 300; i++) { await skip(200); await wait(30); if ((await page.evaluate(async () => (await window.api.listImports()).data.length)) > n && !(await page.locator('.case-scan').count())) break }
    await skip(1500)
  }
  await go('#/cases', 1500)
  await page.locator('.case-tile', { hasText: 'security-logs-march' }).getByRole('button', { name: 'Open', exact: true }).click().catch((e) => console.log('open', e.message.slice(0, 80))); await skip(1500)
  for (let i = 0; i < 400 && (await page.evaluate(async () => { const all = (await window.api.listImports()).data; const r = await Promise.all(all.map(async (x) => (await window.api.listAlerts({ importId: x.id })).data.rows)); const e = await Promise.all(r.flat().map(async (x) => (await window.api.getAlert(x.id)).data.explanation?.source)); return e.some((x) => x !== 'llm') })); i++) await wait(1000)
  for (const theme of ['dark', 'light']) {
    await page.evaluate((t) => localStorage.setItem('analog-theme', t), theme); await page.reload(); await page.waitForSelector('.topbar'); await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.send('window:fullscreen', true)); await page.addStyleTag({ content: '*{scrollbar-width:none!important}*::-webkit-scrollbar{display:none!important}' }); await skip(1500)
    await size(1712, 963); await go('#/', 800); await go('#/alerts', 6000); await page.mouse.move(800, 4); await skip(400); await shoot('alerts-' + theme)
    await size(1100, 1000)
    for (const [n, h] of [['overview', '#/'], ['timeline', '#/timeline'], ['alerts', '#/alerts'], ['cases', '#/cases']]) { await go(h === '#/' ? '#/cases' : '#/', 600); await go(h, 6000); await page.mouse.move(550, 4); await skip(400); await shoot(`${n}-${theme}-p`) }
  }
  }
  for (const theme of ['dark', 'light']) { // no pointer on the chart, so no label covers a date
    await page.evaluate((t) => localStorage.setItem('analog-theme', t), theme); await page.reload(); await page.waitForSelector('.topbar'); await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.send('window:fullscreen', true)); await size(1600, 900)
    await page.mouse.move(800, 4); await go('#/', 800); await go('#/timeline', 5000); await shoot('timeline-' + theme)
  }
  // two short films: ticking the checklist, and the search window on an empty background
  await page.evaluate(() => localStorage.setItem('analog-theme', 'dark')); await page.reload(); await page.waitForSelector('.topbar')
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.send('window:fullscreen', true)); await page.addStyleTag({ content: '*{scrollbar-width:none!important}*::-webkit-scrollbar{display:none!important}' }); await skip(1500)
  await size(1100, 900, 3); await go('#/', 600); await go('#/alerts', 4000)
  await page.evaluate(() => [...document.querySelectorAll('h2,h3')].find((h) => /What to verify/.test(h.textContent))?.scrollIntoView({ block: 'center', behavior: 'instant' })); await skip(600)
  const a = new Clip(ctx, 'verify', 0); a.pos = [700, 600]
  await a.hold(0.7)
  for (let i = 0; i < 3; i++) { await a.move(page.locator('.check').nth(i), 0.4); await a.press(); await a.release(); await a.hold(0.3) }
  await a.hold(0.4); a.save()
  await page.evaluate(() => (location.hash = '#/')); await skip(800); await go('#/timeline', 5000)
  const box = await boxOf('The whole file'); console.log('timeline card', JSON.stringify(box))
  const z = new Clip(ctx, 'zoom', 0); z.pos = [760, 520]
  await z.hold(1.2); await z.move([540, 330], 0.7); await z.press(); await z.move([612, 330], 0.9); await z.release(); z.mark('zoomed'); await z.hold(1.6); z.save()
  await page.mouse.move(5, 895); await skip(600)
  await page.addStyleTag({ content: '#root{visibility:hidden!important}html,body{background:#101213!important}[class*="group/palette"]>div:first-child{background:none!important}' })
  await page.keyboard.press('Control+k'); await skip(800)
  const c = new Clip(ctx, 'palette', 0); await c.hold(1); c.mark('type'); await c.type('restricted', 0.12); await c.hold(0.6); c.save()
  console.log('palette', JSON.stringify(await page.evaluate(() => { const r = document.querySelector('[role=dialog]').getBoundingClientRect(); return [r.x, r.y, r.width, r.height] })))
} finally { await app.close() }
