// Weekly QA: load each site in Chromium, record timing, console errors, failed requests, broken internal links.
const { chromium } = require('playwright');
const SITES = ['https://mikidrummer.ca', 'https://mikibutler.ca', 'https://blendertutoring.com'];
const SLOW_MS = 4000;
(async () => {
  const browser = await chromium.launch();
  const report = [];
  for (const site of SITES) {
    const r = { site, issues: [] };
    const page = await browser.newPage();
    page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL_CONNECTION_FAILED/.test(m.text())) r.issues.push('Console error: ' + m.text().slice(0, 200)); });
    page.on('pageerror', e => r.issues.push('JS error: ' + e.message.slice(0, 200)));
    page.on('requestfailed', q => (q.failure()||{}).errorText === 'net::ERR_TUNNEL_CONNECTION_FAILED' || (q.failure()||{}).errorText === 'net::ERR_ABORTED' ? null : r.issues.push('Failed request: ' + q.url() + ' (' + (q.failure()||{}).errorText + ')'));
    page.on('response', s => { if (s.status() >= 400) r.issues.push(`HTTP ${s.status()}: ${s.url()}`); });
    const t0 = Date.now();
    try {
      const resp = await page.goto(site, { waitUntil: 'load', timeout: 45000 });
      r.status = resp && resp.status(); r.loadMs = Date.now() - t0; r.title = await page.title();
      if (r.loadMs > SLOW_MS) r.issues.push(`Slow homepage load: ${r.loadMs} ms`);
      const text = await page.innerText('body').catch(() => '');
      if (/lorem ipsum|TODO|undefined|NaN/i.test(text)) r.issues.push('Placeholder/odd text found on homepage');
      const host = new URL(page.url()).host;
      const links = [...new Set((await page.$$eval('a[href]', as => as.map(a => a.href)))
        .filter(h => h.startsWith('http') && new URL(h).host === host).map(h => h.split('#')[0]))].slice(0, 30);
      r.linksChecked = links.length;
      for (const l of links) {
        const s = Date.now();
        try {
          const lp = await browser.newPage();
          const res = await lp.goto(l, { waitUntil: 'domcontentloaded', timeout: 30000 });
          const ms = Date.now() - s; await lp.close();
          if (res.status() >= 400) r.issues.push(`Broken link ${res.status()}: ${l}`);
          else if (ms > SLOW_MS) r.issues.push(`Slow page ${ms} ms: ${l}`);
        } catch (e) { r.issues.push(`Link failed: ${l} (${e.message.split('\n')[0]})`); }
      }
      await page.screenshot({ path: `${__dirname}/${host}.png`, fullPage: false });
    } catch (e) { r.issues.push('Site did not load: ' + e.message.split('\n')[0]); }
    r.issues = [...new Set(r.issues)];
    report.push(r); await page.close();
  }
  await browser.close();
  console.log(JSON.stringify(report, null, 2));
})();
