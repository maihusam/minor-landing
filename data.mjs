// Writes src/data/log.json, the sample log the page draws, with the app's own code. node data.mjs
// Only needed when the sample log or the rules change. The app's folder must be beside this one.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { openDb } from '../analog/src/main/db.js'
import { runImport } from '../analog/src/main/importer.js'

const here = import.meta.dirname
const out = `${here}/src/data`
mkdirSync(out, { recursive: true })
const db = openDb(':memory:')
const res = await runImport({ db, filePath: `${here}/../analog/sample-data/logs.csv`, filename: 'logs.csv' }, () => {})
const { importId } = res
const alerts = db.listAlerts({ importId }).rows
const whole = db.getTimeline(importId)
// every event as seconds since the one before, which is much smaller than the log itself
const csv = readFileSync(`${here}/../analog/sample-data/logs.csv`, 'utf8').split(/\r?\n/).slice(1).filter(Boolean)
const times = csv.map((l) => Date.parse(l.split(',')[0].replace(' ', 'T').replace(/Z?$/, 'Z'))).sort((a, b) => a - b)
if (times[0] !== whole.fullFrom || times.at(-1) !== whole.fullTo) throw new Error('times do not match the app')
const gaps = times.map((t, i) => (i ? Math.round((t - times[i - 1]) / 1000) : 0))
const keep = alerts.map(({ ruleId, title, subject, firstT }) => ({ ruleId, title, subject, firstT }))
writeFileSync(`${out}/log.json`, JSON.stringify({ from: whole.fullFrom, to: whole.fullTo, gaps: gaps.map((n) => n.toString(36)).join(' '), alerts: keep }))
console.log(times.length, 'lines,', keep.length, 'alerts')

