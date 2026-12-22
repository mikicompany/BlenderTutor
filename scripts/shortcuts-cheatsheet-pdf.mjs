// Generates the printable "Blender Shortcuts Cheat Sheet" PDF (lead magnet).
// It reads the same list as the blog post (src/blog/shortcuts-data.js), so the
// page and the PDF cannot disagree. Writes public/blender-shortcuts-cheat-sheet.pdf,
// which vite copies into docs/ at build time.
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import { SHORTCUT_GROUPS, shortcutCount } from '../src/blog/shortcuts-data.js'

const OUT = 'public/blender-shortcuts-cheat-sheet.pdf'
const SITE = 'blendertutoring.com'
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// "Ctrl + V / Ctrl + E" is a list of alternatives; "Numpad 1 / 3 / 7" is one key with options.
const caps = (group) =>
  esc(group)
    .split(' + ')
    .map((p) => `<kbd>${p}</kbd>`)
    .join('<i>+</i>')
const keycaps = (keys) => {
  const alts = keys.split(' / ')
  if (alts.some((a) => a.includes(' + '))) return alts.map(caps).join('<i class="sl">/</i>')
  return `<kbd>${esc(keys)}</kbd>`
}

const card = (g) => `
  <section class="card">
    <h2><span class="dot"></span>${esc(g.title)}</h2>
    <table>${g.rows
      .map(([a, k]) => `<tr><td>${esc(a)}</td><td class="k">${keycaps(k)}</td></tr>`)
      .join('')}</table>
  </section>`

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Blender Shortcuts Cheat Sheet</title>
<style>
  @page { size: A4; margin: 12mm 11mm 12mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html,body { margin:0; padding:0; font-family:'Helvetica Neue', Arial, sans-serif; color:#1c1a17; }
  .top { display:flex; justify-content:space-between; align-items:flex-end; border-bottom:3px solid #f0781a; padding-bottom:9px; margin-bottom:12px; }
  .kicker { color:#f0781a; font-size:10px; letter-spacing:3px; font-weight:800; text-transform:uppercase; }
  h1 { font-size:24px; margin:2px 0 0; font-weight:800; }
  .brand { text-align:right; font-size:11px; color:#6b655c; } .brand b { color:#1c1a17; font-size:13px; }
  .lead { font-size:10.5px; color:#4a443c; margin:0 0 12px; line-height:1.45; }
  .cols { column-count:2; column-gap:12px; }
  .card { break-inside:avoid; border:1px solid #e4ddd1; border-radius:9px; padding:9px 11px 7px; background:#fbf8f3; margin:0 0 10px; }
  .card h2 { font-size:12px; margin:0 0 5px; display:flex; align-items:center; gap:6px; }
  .dot { width:8px; height:8px; border-radius:50%; background:#f0781a; display:inline-block; }
  table { width:100%; border-collapse:collapse; }
  td { font-size:9.3px; line-height:1.3; padding:2.6px 0; border-top:1px solid #eee6d8; vertical-align:top; }
  tr:first-child td { border-top:0; }
  td.k { text-align:right; white-space:nowrap; padding-left:8px; }
  kbd { display:inline-block; font:600 8.6px/1 'Helvetica Neue', Arial, sans-serif; background:#fff; border:1px solid #cfc6b6; border-bottom-width:2px; border-radius:4px; padding:2px 4px; margin:0 1px; color:#1c1a17; }
  td.k i { font-style:normal; color:#8a8375; font-size:8.5px; } td.k i.sl { margin:0 3px; }
  .foot { margin-top:6px; border-top:1px solid #e4ddd1; padding-top:8px; display:flex; justify-content:space-between; align-items:center; font-size:10.5px; }
  .foot b { color:#f0781a; } .mini { font-size:8.8px; color:#8a8375; margin-top:2px; }
</style></head>
<body>
  <div class="top">
    <div><div class="kicker">Blender · Reference</div><h1>Shortcuts Cheat Sheet</h1></div>
    <div class="brand"><b>Blender Tutoring</b><br>${SITE}</div>
  </div>
  <p class="lead">${shortcutCount()} shortcuts for Blender 4.x and 5.x, grouped by task. Default keymap with left-click select. On a Mac, Ctrl is mostly Cmd and Alt is Option. No numpad? Press <kbd>\`</kbd> for the view menu, or turn on Emulate Numpad in Preferences.</p>
  <div class="cols">${SHORTCUT_GROUPS.map(card).join('')}</div>
  <div class="foot">
    <div>Stuck on a shortcut, or want help building your pipeline? <b>Book a free 15-minute call →</b><div class="mini">1:1 Blender tutoring, matched to what you want to make.</div></div>
    <div>${SITE}</div>
  </div>
</body></html>`

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined,
  args: ['--no-sandbox', '--headless'],
})
const page = await browser.newPage()
await page.setContent(html, { waitUntil: 'networkidle' })
const pdf = await page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true })
writeFileSync(OUT, pdf)
await browser.close()
console.log(`shortcuts-cheatsheet-pdf: wrote ${OUT} (${pdf.length} bytes, ${shortcutCount()} shortcuts)`)
