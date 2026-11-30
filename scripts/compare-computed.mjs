#!/usr/bin/env node
// Compares the computed styles of two running builds of the site, element by element, in headless Chrome.
//
//   node scripts/compare-computed.mjs --a http://localhost:3101 --b http://localhost:3102 [--pages /,/news] \
//     [--widths 375,1440] [--out report.json] [--settle 2500] [--states hover,focus-visible]
//
// --a is the baseline build, --b the build under test. For every page and width it loads both, stops every running
// animation at its start, then reads about 65 computed properties (and the box) of every element under <body>, plus
// ::before and ::after. Elements are matched by their tag and child-index path, so the two builds must render the same
// DOM. A page width that differs is loaded twice more and only the differences seen every time are kept. It prints
// the root causes first (`ROOT`: a property that differs where a utility and a legacy rule both set it on that
// element, so the utility now wins), then every difference grouped as `element  property: a → b`, and exits 1 if
// there are any. --out saves the full report as JSON.
//
// --states also checks interaction states. On each page width, for every visible link, button and [role=button], it
// forces each state in turn with CDP `CSS.forcePseudoState`, runs any CSS transition that starts to its end (so a
// hover effect is read where it settles, not mid-move), and reads that element and everything inside it in both
// builds. Differences the page already shows at rest are left out, and the elements with differences are checked
// again on a fresh load of both builds, so only repeatable ones are reported, as `STATE :hover  element  prop: a → b`.
// Forced states do not fire events, so hover menus opened by JavaScript are not covered, and rules on siblings
// (`a:hover + x`) are not read.
//
// To compare against an older commit: build it, copy .output somewhere, and serve the two builds side by side
// (`PORT=3101 node --env-file=.env <copy>/server/index.mjs`, the current build on 3102).
//
// Colours are compared as the browser serialises them, so `color-mix()` and `rgb()` that resolve to the same colour
// match. Written for the cascade-layer change (plan: docs/plans/interaction-nav-css-modernization.md, session 7); it
// needs only Google Chrome and Node 22 (built-in WebSocket), nothing installed.

import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, arg, i, all) => (arg.startsWith('--') ? [...pairs, [arg.slice(2), all[i + 1]]] : pairs), []),
)
const A = args.a
const B = args.b
if (!A || !B) {
  console.error('Usage: compare-computed.mjs --a <baseline url> --b <test url> [--pages /,/x] [--widths 375,1440]')
  process.exit(2)
}

// The 21 pages session 5 compared. Detail pages use a slug that exists in Directus today.
const DEFAULT_PAGES = [
  '/',
  '/economic-development-programs',
  '/economic-development-programs/broadband-infrastructure-improvement-planning',
  '/economic-development-programs/housing',
  '/economic-development-services',
  '/economic-development-initiatives',
  '/economic-development-initiatives/workforce-development-and-education-investment',
  '/regional-news',
  '/regional-news/__first__',
  '/regional-news/resources',
  '/regional-events',
  '/regional-events/__first__',
  '/regional-housing-forecast',
  '/regional-housing-forecast/__first__',
  '/regional-organization',
  '/regional-partnerships',
  '/regional-profile',
  '/how-to-apply',
  '/reporting',
  '/search?q=broadband',
  '/this-page-does-not-exist',
]
const pages = args.pages ? args.pages.split(',') : DEFAULT_PAGES
const widths = (args.widths ?? '375,1440').split(',').map(Number)
const settle = Number(args.settle ?? 2500)
const CHROME = args.chrome ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const PORT = 9333 + Math.floor(Math.random() * 500)

const INTERACTIVE = 'a, button, [role=button]'
const states = args.states ? args.states.split(',') : []

const PROPS = [
  'display', 'position', 'top', 'right', 'bottom', 'left', 'z-index', 'float', 'box-sizing',
  'width', 'height', 'min-width', 'max-width', 'min-height', 'max-height',
  'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
  'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
  'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width',
  'border-top-style', 'border-bottom-style', 'border-top-color', 'border-bottom-color', 'border-top-left-radius',
  'color', 'background-color', 'background-image', 'background-size', 'background-position',
  'font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing',
  'text-align', 'text-transform', 'text-decoration-line', 'white-space', 'vertical-align',
  'opacity', 'visibility', 'overflow-x', 'overflow-y',
  'flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'align-self',
  'flex-grow', 'flex-shrink', 'flex-basis', 'row-gap', 'column-gap', 'grid-template-columns', 'order',
  'transform', 'box-shadow', 'cursor', 'outline-style', 'list-style-type', 'object-fit', 'fill', 'stroke',
  'transition-duration', 'pointer-events',
]

// Runs in the page. Returns { path: { tag, cls, box, s, before, after } }.
const COLLECT = `(() => {
  for (const a of document.getAnimations()) { try { a.pause(); a.currentTime = 0 } catch {} }
  const props = ${JSON.stringify(PROPS)}
  const pathOf = (el) => { const parts = []; while (el && el !== document.body) { const p = el.parentElement; parts.unshift(el.tagName.toLowerCase() + ':' + [...p.children].indexOf(el)); el = p } return ['body', ...parts].join('>') }
  const read = (cs) => { const o = {}; for (const p of props) o[p] = cs.getPropertyValue(p); return o }
  const out = {}
  const walk = (el, path) => {
    const cs = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    const pseudo = (which) => {
      const ps = getComputedStyle(el, which)
      const content = ps.getPropertyValue('content')
      return content === 'none' || content === 'normal' ? null : { content, ...read(ps) }
    }
    ;(window.__st8?.out ?? out)[path] = {
      tag: el.tagName.toLowerCase(),
      cls: (typeof el.className === 'string' ? el.className : el.getAttribute('class') || '').trim().split(/\\s+/).slice(0, 4).join('.'),
      box: [r.x, r.y + scrollY, r.width, r.height].map((n) => Math.round(n)).join(','),
      s: read(cs),
      before: pseudo('::before'),
      after: pseudo('::after'),
    }
    let i = 0
    for (const child of el.children) walk(child, path + '>' + child.tagName.toLowerCase() + ':' + i++)
  }
  // Kept for --states: the interactive elements, in document order (the same order as CDP DOM.querySelectorAll).
  window.__st8 = { walk, pathOf, out, els: [...document.querySelectorAll(${JSON.stringify(INTERACTIVE)})] }
  walk(document.body, 'body')
  return out
})()`

// --states, in the page: run the CSS transitions a forced state started to their end, then read element i and its
// children. Animations (logo, nav) stay paused at their start, as at rest.
const READ_STATE = (i) => `(() => {
  for (const a of document.getAnimations()) if (a instanceof CSSTransition) { try { a.finish() } catch {} }
  const { walk, pathOf, els } = window.__st8
  const out = window.__st8.out = {}
  walk(els[${i}], pathOf(els[${i}]))
  return out
})()`

// Runs in the build under test. Lists every element and property that both a `utilities` rule and a `legacy` rule set
// (media and supports conditions as they stand). Where such a property also differs from the baseline, the utility
// has started to win over a legacy rule: that is a root cause, and the other differences are mostly its knock-on.
const CONFLICTS = `(() => {
  const pathOf = (el) => { const parts = []; while (el && el !== document.body) { const p = el.parentElement; parts.unshift(el.tagName.toLowerCase() + ':' + [...p.children].indexOf(el)); el = p } return ['body', ...parts].join('>') }
  const sets = { legacy: new Map(), utilities: new Map() }
  const add = (layer, sel, style) => {
    if (/::?(before|after|placeholder|marker|selection|-webkit)/.test(sel)) return
    let els; try { els = document.querySelectorAll(sel) } catch { return }
    for (const el of els) for (let i = 0; i < style.length; i++) {
      const prop = style[i]; if (prop.startsWith('--')) continue
      let m = sets[layer].get(el); if (!m) sets[layer].set(el, (m = {}))
      ;(m[prop] ||= []).push(sel.slice(0, 70) + (style.getPropertyPriority(prop) ? ' !important' : ''))
    }
  }
  const walk = (rules, layer) => { for (const r of rules) {
    if (r instanceof CSSLayerBlockRule) walk(r.cssRules, r.name)
    else if (r instanceof CSSMediaRule) { if (matchMedia(r.conditionText).matches) walk(r.cssRules, layer) }
    else if (r instanceof CSSSupportsRule) { if (CSS.supports(r.conditionText)) walk(r.cssRules, layer) }
    else if (r.selectorText && sets[layer]) { add(layer, r.selectorText, r.style); if (r.cssRules?.length) walk(r.cssRules, layer) }
  } }
  for (const s of document.styleSheets) { try { walk(s.cssRules, null) } catch {} }
  const out = {}
  for (const [el, props] of sets.utilities) { const leg = sets.legacy.get(el); if (!leg) continue
    for (const p in props) if (leg[p]) out[pathOf(el) + '|' + p] = { utility: [...new Set(props[p])].join(', '), legacy: [...new Set(leg[p])].join(', ') } }
  return out
})()`

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ── A minimal CDP client ─────────────────────────────────────────────────────────────────────────────────────────
const profile = mkdtempSync(join(tmpdir(), 'st8-compare-'))
const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', 'about:blank',
], { stdio: 'ignore' })

let version
for (let i = 0; i < 50 && !version; i++) {
  await sleep(200)
  version = await fetch(`http://127.0.0.1:${PORT}/json/version`).then((r) => r.json()).catch(() => null)
}
if (!version) throw new Error('Chrome did not start')

const ws = new WebSocket(version.webSocketDebuggerUrl)
await new Promise((r) => ws.addEventListener('open', r, { once: true }))
let nextId = 1
const pending = new Map()
const listeners = new Set()
ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data)
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id)
    pending.delete(msg.id)
    msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result)
  } else for (const fn of listeners) fn(msg)
})
const send = (method, params = {}, sessionId) =>
  new Promise((resolve, reject) => {
    const id = nextId++
    pending.set(id, { resolve, reject })
    ws.send(JSON.stringify({ id, method, params, sessionId }))
  })

const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
if (states.length) {
  await send('DOM.enable', {}, sessionId)
  await send('CSS.enable', {}, sessionId)
}

const waitForLoad = (timeout = 30000) =>
  new Promise((resolve) => {
    const timer = setTimeout(done, timeout)
    function done() { clearTimeout(timer); listeners.delete(on); resolve() }
    function on(msg) { if (msg.sessionId === sessionId && msg.method === 'Page.loadEventFired') done() }
    listeners.add(on)
  })

const evaluate = async (expression) => {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId)
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.text + ' ' + (res.exceptionDetails.exception?.description ?? ''))
  return res.result.value
}

async function snapshot(base, path, width, conflicts = false) {
  await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 }, sessionId)
  const loaded = waitForLoad()
  await send('Page.navigate', { url: base + path }, sessionId)
  await loaded
  // Scroll through once so lazy and scroll-triggered content renders, then back to the top.
  await evaluate(`(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)) } scrollTo(0, 0) })()`)
  await sleep(settle)
  const styles = await evaluate(COLLECT)
  return conflicts ? { styles, conflicts: await evaluate(CONFLICTS) } : styles
}

// --states: on the page as `snapshot` left it, force each state on each visible interactive element (or only the
// ones listed in `only`) and read it. Returns { 'state|elementPath': { path: element } }.
async function stateSnapshot(only) {
  const { root } = await send('DOM.getDocument', { depth: 0 }, sessionId)
  const { nodeIds } = await send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: INTERACTIVE }, sessionId)
  const els = await evaluate(`window.__st8.els.map((el) => [window.__st8.pathOf(el), el.getClientRects().length > 0])`)
  if (els.length !== nodeIds.length) throw new Error(`Interactive element count changed (${els.length} vs ${nodeIds.length})`)
  const out = {}
  for (const state of states) {
    for (let i = 0; i < els.length; i++) {
      const [path, visible] = els[i]
      if (!visible || (only && !only.has(state + '|' + path))) continue
      await send('CSS.forcePseudoState', { nodeId: nodeIds[i], forcedPseudoClasses: [state] }, sessionId)
      out[state + '|' + path] = await evaluate(READ_STATE(i))
      await send('CSS.forcePseudoState', { nodeId: nodeIds[i], forcedPseudoClasses: [] }, sessionId)
    }
  }
  return out
}

// Compares two stateSnapshots, leaving out any difference the page already shows at rest (`rest`, from compare()).
function compareStates(a, b, rest) {
  const atRest = new Set(rest.map((d) => `${d.key}|${d.prop}|${d.a}|${d.b}`))
  const diffs = []
  for (const id of Object.keys(a)) {
    const state = id.split('|')[0]
    if (!b[id]) { diffs.push({ state, id, key: id.split('|')[1], el: '(interactive element)', prop: '(element)', a: 'present', b: 'missing' }); continue }
    for (const d of compare(a[id], b[id])) if (!atRest.has(`${d.key}|${d.prop}|${d.a}|${d.b}`)) diffs.push({ state, id, ...d })
  }
  return diffs
}

// A detail page written as `__first__` takes the first matching link on its index page in the baseline build.
async function resolvePath(path) {
  if (!path.endsWith('/__first__')) return path
  const index = path.slice(0, -'/__first__'.length)
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId)
  const loaded = waitForLoad()
  await send('Page.navigate', { url: A + index }, sessionId)
  await loaded
  await sleep(1000)
  const href = await evaluate(
    `[...document.querySelectorAll('a[href^="${index}/"]')].map(a => a.getAttribute('href')).find(h => h.split('/').length === ${index.split('/').length + 1} && !h.endsWith('/resources'))`,
  )
  if (!href) throw new Error(`No detail link found on ${index}`)
  return href
}

const label = (el) => `${el.tag}${el.cls ? '.' + el.cls : ''}`
const report = []
let total = 0
// Swiper writes an identity transform once it has laid out; that and `none` are the same thing.
// URLs are compared without the origin, since the two builds run on different ports.
const norm = (p, v) =>
  p.endsWith('transform') && v === 'matrix(1, 0, 0, 1, 0, 0)' ? 'none' : v.replace(/url\("https?:\/\/localhost:\d+/g, 'url("')

function compare(a, b) {
  const diffs = []
  for (const key of Object.keys(a)) {
    const ea = a[key]
    const eb = b[key]
    if (!eb) { diffs.push({ key, el: label(ea), prop: '(element)', a: 'present', b: 'missing' }); continue }
    if (ea.tag !== eb.tag) { diffs.push({ key, el: label(ea), prop: '(tag)', a: ea.tag, b: eb.tag }); continue }
    if (ea.box !== eb.box) diffs.push({ key, el: label(ea), prop: '(box x,y,w,h)', a: ea.box, b: eb.box })
    for (const p of PROPS) if (norm(p, ea.s[p]) !== norm(p, eb.s[p])) diffs.push({ key, el: label(ea), prop: p, a: ea.s[p], b: eb.s[p] })
    for (const which of ['before', 'after']) {
      const pa = ea[which]
      const pb = eb[which]
      if (!pa && !pb) continue
      if (!pa || !pb) { diffs.push({ key, el: label(ea), prop: `::${which}`, a: pa ? 'present' : 'none', b: pb ? 'present' : 'none' }); continue }
      for (const p of ['content', ...PROPS]) if (norm(p, pa[p]) !== norm(p, pb[p])) diffs.push({ key, el: label(ea), prop: `::${which} ${p}`, a: pa[p], b: pb[p] })
    }
  }
  for (const key of Object.keys(b)) if (!a[key]) diffs.push({ key, el: label(b[key]), prop: '(element)', a: 'missing', b: 'present' })
  return diffs
}

try {
  for (const raw of pages) {
    const path = await resolvePath(raw)
    for (const width of widths) {
      const a = await snapshot(A, path, width)
      const b = await snapshot(B, path, width, true)
      let diffs = compare(a, b.styles)
      // Load timing (an embed that has not arrived, a slider mid-move) differs run to run; a CSS change does not. So
      // a page width with differences is loaded twice more, and only differences seen every time are kept.
      for (let run = 0; run < 2 && diffs.length; run++) {
        const again = new Set(compare(await snapshot(A, path, width), await snapshot(B, path, width)).map((d) => d.key + '|' + d.prop))
        diffs = diffs.filter((d) => again.has(d.key + '|' + d.prop))
      }
      // Shorthand longhands (padding-top for `padding`, and so on) are matched to the shorthand a rule set.
      const conflictFor = (d) =>
        b.conflicts[d.key + '|' + d.prop] ??
        Object.entries(b.conflicts).find(([k]) => k.startsWith(d.key + '|') && d.prop.startsWith(k.split('|')[1] + '-'))?.[1]
      const roots = diffs.map((d) => ({ d, c: conflictFor(d) })).filter((x) => x.c)
      // --states runs on the page as the last snapshot of each build left it, so each build is loaded once more.
      let stateDiffs = []
      if (states.length) {
        await snapshot(A, path, width)
        const sa = await stateSnapshot()
        await snapshot(B, path, width)
        stateDiffs = compareStates(sa, await stateSnapshot(), compare(a, b.styles))
        for (let run = 0; run < 2 && stateDiffs.length; run++) {
          const only = new Set(stateDiffs.map((d) => d.id))
          await snapshot(A, path, width)
          const ra = await stateSnapshot(only)
          await snapshot(B, path, width)
          const again = new Set(compareStates(ra, await stateSnapshot(only), compare(a, b.styles)).map((d) => d.id + '|' + d.key + '|' + d.prop))
          stateDiffs = stateDiffs.filter((d) => again.has(d.id + '|' + d.key + '|' + d.prop))
        }
      }
      total += diffs.length + stateDiffs.length
      report.push({ path, width, elements: Object.keys(a).length, diffs, stateDiffs })
      console.log(`${diffs.length + stateDiffs.length ? 'DIFF' : 'same'}  ${path} @${width}  (${Object.keys(a).length} elements, ${diffs.length} differences${states.length ? `, ${stateDiffs.length} in states` : ''})`)
      const stateGroups = new Map()
      for (const d of stateDiffs) {
        const g = `:${d.state}  ${d.el}  ${d.prop}: ${d.a} → ${d.b}`
        if (stateGroups.has(g)) stateGroups.get(g).n++
        else stateGroups.set(g, { n: 1, key: d.key })
      }
      for (const [g, { n, key }] of [...stateGroups].slice(0, 60)) console.log(`  STATE ${n > 1 ? `${n}× ` : ''}${g}\n        ${key}`)
      if (stateGroups.size > 60) console.log(`      … ${stateGroups.size - 60} more state groups`)
      for (const { d, c } of roots) console.log(`  ROOT  ${d.el}  ${d.prop}: ${d.a} → ${d.b}\n          utility ${c.utility}  beats  legacy ${c.legacy}\n          ${d.key}`)
      report.at(-1).roots = roots.map(({ d, c }) => ({ ...d, ...c }))
      // Box moves are mostly knock-on effects, so the style differences are listed first, grouped by element class,
      // property and values, with the first element's path.
      const groups = new Map()
      for (const d of diffs) {
        const g = `${d.el}  ${d.prop}: ${d.a} → ${d.b}`
        if (groups.has(g)) groups.get(g).n++
        else groups.set(g, { n: 1, key: d.key, box: d.prop === '(box x,y,w,h)' })
      }
      const sorted = [...groups].sort(([, x], [, y]) => x.box - y.box)
      for (const [g, { n, key }] of sorted.slice(0, 60)) console.log(`      ${n > 1 ? `${n}× ` : ''}${g}\n        ${key}`)
      if (sorted.length > 60) console.log(`      … ${sorted.length - 60} more groups`)
    }
  }
} finally {
  if (args.out) writeFileSync(args.out, JSON.stringify(report, null, 2))
  ws.close()
  chrome.kill()
  await sleep(300)
  rmSync(profile, { recursive: true, force: true })
}
console.log(`\n${total} differences on ${report.length} page widths.`)
process.exit(total ? 1 : 0)
