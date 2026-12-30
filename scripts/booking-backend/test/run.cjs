// Runs Code.gs against in-memory stand-ins for Google's services, so the
// booking rules can be tested without a Google account.  node test/run.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let clock = Date.parse('2026-01-05T17:00:00Z'); // Mon 09:00 Pacific
const RealDate = Date;
class D extends RealDate { constructor(...a) { if (a.length === 0) super(clock); else super(...a); } static now() { return clock; } }

const mails = [];
const props = {};
const cache = {};
const events = {}; let evSeq = 0; let manualBusy = [];
const sheets = {};
function mkSheet(name) {
  const rows = []; // 1-indexed via helper
  const sh = {
    name, rows,
    getLastRow() { let n = rows.length; while (n > 0 && (!rows[n - 1] || rows[n - 1].every(v => v === '' || v === undefined))) n--; return n; },
    getRange(a, b, c, d) {
      if (typeof a === 'string') return { setNumberFormat() { return this; } };
      const r = a, col = b, nr = c || 1, nc = d || 1;
      return {
        getValues() { const out = []; for (let i = 0; i < nr; i++) { const row = rows[r - 1 + i] || []; out.push(Array.from({ length: nc }, (_, j) => row[col - 1 + j] === undefined ? '' : row[col - 1 + j])); } return out; },
        setValues(v) { v.forEach((row, i) => { const t = rows[r - 1 + i] || (rows[r - 1 + i] = []); row.forEach((x, j) => { t[col - 1 + j] = x; }); }); return this; },
        setFontWeight() { return this; }, setNumberFormat() { return this; }
      };
    },
    setColumnWidth() {}, setFrozenRows() {}
  };
  return sh;
}
const ssObj = { getId: () => 'SHEET1', getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = mkSheet(n)) };
const triggers = [];

function parts(ms, tz) { const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short', month2: undefined }).formatToParts(new RealDate(ms)); const o = {}; p.forEach(x => o[x.type] = x.value); return o; }
const Utilities = {
  formatDate(d, tz, pat) {
    const ms = d.getTime(); let o;
    try { o = parts(ms, tz); } catch (e) { throw new Error('bad tz ' + tz); }
    const asUtc = RealDate.UTC(+o.year, +o.month - 1, +o.day, +o.hour % 24, +o.minute, +o.second);
    if (pat === 'Z') { const off = Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000); const s = off < 0 ? '-' : '+'; const a = Math.abs(off); return s + String(Math.floor(a / 60)).padStart(2, '0') + String(a % 60).padStart(2, '0'); }
    if (pat === 'yyyy-MM-dd') return `${o.year}-${o.month}-${o.day}`;
    if (pat === 'EEE d MMM, HH:mm') { const mon = new Intl.DateTimeFormat('en-US', { timeZone: tz, month: 'short' }).format(new RealDate(ms)); return `${o.weekday} ${+o.day} ${mon}, ${o.hour}:${o.minute}`; }
    throw new Error('pattern not stubbed ' + pat);
  },
  getUuid: () => require('crypto').randomUUID()
};
const Calendar = {
  Freebusy: { query(req) {
    const t0 = Date.parse(req.timeMin), t1 = Date.parse(req.timeMax);
    const busy = Object.values(events).map(e => ({ start: e.start.dateTime, end: e.end.dateTime })).concat(manualBusy.map(b => ({ start: new RealDate(b[0]).toISOString(), end: new RealDate(b[1]).toISOString() })))
      .filter(b => Date.parse(b.end) > t0 && Date.parse(b.start) < t1);
    return { calendars: { primary: { busy } } };
  } },
  Events: {
    insert(res, cal) { const id = 'ev' + (++evSeq); events[id] = JSON.parse(JSON.stringify(res)); events[id].id = id; return { id }; },
    patch(res, cal, id, opt) { if (!events[id]) throw new Error('no event'); Object.assign(events[id], JSON.parse(JSON.stringify(res))); const out = { id }; if (res.conferenceData && res.conferenceData.createRequest && opt && opt.conferenceDataVersion === 1) { out.hangoutLink = 'https://meet.google.com/abc-defg-hij'; } events[id]._opt = opt; return out; },
    remove(cal, id, opt) { if (!events[id]) throw new Error('not found'); delete events[id]; }
  }
};
const ctx = {
  console, Logger: { log() {} }, Math, JSON, Intl, Object, Array, String, Number, parseInt, parseFloat, isFinite, RegExp, Error,
  Date: D, Calendar, Utilities,
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
  LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) },
  SpreadsheetApp: { getActiveSpreadsheet: () => ssObj, openById: () => ssObj },
  ScriptApp: { getProjectTriggers: () => triggers.slice(), deleteTrigger: t => triggers.splice(triggers.indexOf(t), 1), newTrigger: fn => ({ timeBased: () => ({ everyMinutes: n => ({ create: () => { triggers.push({ getHandlerFunction: () => fn, every: n }); } }) }) }), getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/TEST/exec' }) },
  MailApp: { sendEmail(o) { mails.push(o); } },
  Session: { getEffectiveUser: () => ({ getEmail: () => 'owner@example.com' }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ text: t, setMimeType() { return this; } }) },
  HtmlService: { createHtmlOutput: h => ({ html: h, setTitle() { return this; }, addMetaTag() { return this; } }) },
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'Code.gs'), 'utf8'), ctx, { filename: 'Code.gs' });
const run = s => vm.runInContext(s, ctx);

let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const get = p => { const o = ctx.doGet({ parameter: p }); return o.text ? JSON.parse(o.text) : o; };
const post = b => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(b) } }).text);
const bookings = () => run('readBookings_()');
const lastMail = () => mails[mails.length - 1];
const lastTo = a => [...mails].reverse().find(m => m.to === a);
const fresh = i => { run('clearSlotCache_()'); return get({ action: 'slots' }).slots[i]; };
const tokenFrom = m => (m.htmlBody.match(/t=([a-f0-9]+)/) || [])[1];
const setSetting = (k, v) => { const sh = sheets.Settings; for (let i = 0; i < sh.rows.length; i++) if (sh.rows[i][0] === k) { sh.rows[i][1] = v; return; } sh.rows.push([k, v, '']); run('clearSlotCache_()'); };
const hpac = iso => new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Los_Angeles', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new RealDate(iso));

// 1. setup
ctx.setup();
ok(sheets.Settings && sheets.Bookings, 'setup creates Settings and Bookings sheets');
ok(triggers.length === 1 && triggers[0].getHandlerFunction() === 'tick', 'setup installs the 5-minute trigger');
ctx.setup(); ok(triggers.length === 1, 'running setup twice keeps one trigger');
ok(sheets.Bookings.rows[0].join() === run('COLS').join(), 'Bookings header row matches COLS');

// 2. slots
let r = get({ action: 'slots' });
ok(r.ok && r.enabled && r.slots.length > 100, 'slots offered: ' + r.slots.length);
const first = Date.parse(r.slots[0]);
ok(first >= clock + 24 * 3600000, 'nothing sooner than 24 hours notice: ' + r.slots[0]);
ok(r.slots.every(s => { const d = new RealDate(s); const wd = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short' }).format(d); return !['Sat', 'Sun'].includes(wd); }), 'no weekend slots');
ok(r.slots.every(s => { const h = hpac(s); return (h >= '08:00' && h <= '10:45') || (h >= '20:00' && h <= '22:45'); }), 'all slots inside 08-11 and 20-23 Pacific');
ok(r.slots.every(s => Date.parse(s) <= clock + 28 * 86400000), 'nothing beyond 28 days');
ok(r.slots.every(s => (Date.parse(s) / 60000) % 30 === 0), 'slots every 30 minutes');
const dst = run("[new Date(localToUtc_('2026-03-07','20:00','America/Los_Angeles')).toISOString(), new Date(localToUtc_('2026-03-08','20:00','America/Los_Angeles')).toISOString()]");
ok(dst[0] === '2026-03-08T04:00:00.000Z' && dst[1] === '2026-03-09T03:00:00.000Z', 'daylight saving change handled');

// 3. book
const slot1 = r.slots[0], slot2 = r.slots[1], slot3 = r.slots[2], slot4 = r.slots[3], slot5 = r.slots[4];
let b = post({ action: 'book', name: 'Alex Murphy', email: 'Alex@Example.com', start: slot1, tz: 'Europe/Dublin', notes: 'UV help' });
ok(b.ok && b.email === 'alex@example.com', 'booking accepted, email lower-cased');
ok(bookings().length === 1 && bookings()[0].status === 'unconfirmed', 'row saved as unconfirmed');
ok(Object.keys(events).length === 1 && events.ev1.summary.startsWith('Unconfirmed'), 'tentative event placed on calendar');
ok(mails.length === 1 && mails[0].to === 'alex@example.com' && /confirm/i.test(mails[0].subject), 'confirm email sent');
ok(/t=[a-f0-9]{32}&amp;action=confirm/.test(mails[0].htmlBody) && /Dublin/.test(mails[0].htmlBody), 'confirm link and visitor time zone in email');
ok(!get({ action: 'slots' }).slots.includes(slot1), 'booked slot no longer offered');
ok(post({ action: 'book', name: 'Sam', email: 'sam@example.com', start: slot1, tz: 'UTC' }).error === 'slot_taken', 'double booking rejected');
ok(post({ action: 'book', name: 'X', email: 'bad', start: slot2 }).error === 'invalid', 'bad name/email rejected');
ok(post({ action: 'book', name: 'Bot Bot', email: 'bot@example.com', start: slot2, website: 'http://spam' }).ok && bookings().length === 1, 'honeypot: silently ignored');
ok(post({ action: 'book', name: 'Sam Reid', email: 'sam@example.com', start: '2026-01-06T03:00:00Z' }).error === 'slot_taken', 'a time that was never offered is refused');
ok(post({ action: 'nope' }).error === 'unknown_action', 'unknown action refused');

// 4. confirm
const tok = tokenFrom(mails[0]);
let page = get({ action: 'confirm', t: tok });
ok(/You&#39;re booked|You're booked|booked/.test(page.html) , 'confirm page says booked');
const bk = bookings()[0];
ok(bk.status === 'confirmed' && bk.meet_link === 'https://meet.google.com/abc-defg-hij', 'status confirmed and Meet link stored');
ok(events.ev1.attendees[0].email === 'alex@example.com' && events.ev1._opt.sendUpdates === 'all' && events.ev1.conferenceData, 'guest added with invite and Meet request');
ok(/booked/i.test(lastTo('alex@example.com').subject) && /meet\.google\.com/.test(lastTo('alex@example.com').htmlBody) && /15 minutes/.test(lastTo('alex@example.com').htmlBody), 'booked email has Meet link and length');
ok(/Already confirmed/.test(get({ action: 'confirm', t: tok }).html), 'second click says already confirmed');
ok(/not recognised/.test(get({ action: 'confirm', t: 'zzzz' }).html), 'bad token handled');
ok(/not recognised/.test(get({ action: 'confirm', t: 'a'.repeat(32) }).html), 'unknown token handled');

// 5. expiry
const slotFar = r.slots[80];
post({ action: 'book', name: 'Sam Reid', email: 'sam@example.com', start: slotFar, tz: 'Asia/Tokyo' });
const samTok = tokenFrom(lastMail());
ok(/Tokyo/.test(lastMail().htmlBody), 'visitor zone shown (Tokyo)');
clock += 90 * 60000; ctx.tick(); ok(bookings()[1].status === 'unconfirmed', 'still waiting after 90 minutes');
clock += 40 * 60000; ctx.tick();
ok(bookings()[1].status === 'expired', 'expired after the 2 hour window');
ok(!Object.values(events).some(e => /Sam/.test(e.summary)), 'tentative event removed from calendar');
ok(/cancelled/i.test(lastMail().subject) && lastMail().to === 'sam@example.com', 'expiry email sent');
run('clearSlotCache_()'); ok(get({ action: 'slots' }).slots.includes(slotFar), 'expired slot is offered again');
ok(/released/.test(get({ action: 'confirm', t: samTok }).html), 'late confirm click says released');

// 6. visitor cancel
post({ action: 'book', name: 'Jun Kim', email: 'jun@example.com', start: fresh(3), tz: 'UTC' });
const junTok = tokenFrom(lastMail());
ok(/cancelled/i.test(get({ action: 'cancel', t: junTok }).html) && bookings()[2].status === 'cancelled', 'visitor cancel link works');
ok(/Already cancelled/.test(get({ action: 'cancel', t: junTok }).html), 'second cancel says already cancelled');
ok(mails.some(m => m.to === 'owner@example.com'), 'owner notified of cancellation');

// 7. panel commands
const col = n => run('COLS').indexOf(n) + 1;
const setCmd = (i, c) => { sheets.Bookings.rows[i + 1][col('command') - 1] = c; };
post({ action: 'book', name: 'Pat Lee', email: 'pat@example.com', start: fresh(4), tz: 'UTC' });
const patIdx = bookings().length - 1;
const m0 = mails.length;
setCmd(patIdx, 'confirm'); ctx.tick();
ok(bookings()[patIdx].status === 'confirmed' && mails.length > m0 && bookings()[patIdx].command === '', 'panel command "confirm" runs and clears');
setCmd(patIdx, 'cancel'); ctx.tick();
ok(bookings()[patIdx].status === 'cancelled' && /cancelled/i.test(lastMail().subject), 'panel command "cancel" cancels and emails');
post({ action: 'book', name: 'Dee Ray', email: 'dee@example.com', start: fresh(5), tz: 'UTC' });
const deeIdx = bookings().length - 1; const before = bookings()[deeIdx].confirm_by; clock += 30 * 60000;
setCmd(deeIdx, 'resend'); ctx.tick();
ok(Date.parse(bookings()[deeIdx].confirm_by) > Date.parse(before) && /Confirm/i.test(lastMail().subject), 'panel command "resend" restarts the window and emails');
setCmd(deeIdx, 'dance'); ctx.tick(); ok(/ignored/.test(bookings()[deeIdx].note), 'unknown command is ignored with a note');

// 8. reminders
clock = Date.parse(bookings()[0].start) - 20 * 3600000; ctx.tick();
const rem = () => mails.filter(m => m.to === 'alex@example.com' && /Reminder/.test(m.subject)).length;
ok(rem() === 1, 'reminder sent within 24 hours of a confirmed call');
ctx.tick(); ok(rem() === 1, 'reminder is sent only once');

// 9. settings
clock = Date.parse('2026-01-05T17:00:00Z');
setSetting('blocked_dates', '2026-01-08,2026-01-09');
ok(!get({ action: 'slots' }).slots.some(s => /^2026-01-0[89]/.test(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new RealDate(s)))), 'blocked dates removed');
manualBusy = [[Date.parse('2026-01-12T16:00:00Z'), Date.parse('2026-01-12T19:00:00Z')]]; run('clearSlotCache_()');
ok(!get({ action: 'slots' }).slots.some(s => Date.parse(s) >= Date.parse('2026-01-12T16:00:00Z') && Date.parse(s) < Date.parse('2026-01-12T19:00:00Z')), 'a busy Google Calendar event blocks times');
setSetting('buffer_minutes', '30'); run('clearSlotCache_()');
ok(!get({ action: 'slots' }).slots.some(s => Date.parse(s) === Date.parse('2026-01-12T19:00:00Z')), 'gap around busy events respected');
setSetting('buffer_minutes', '0'); manualBusy = [];
setSetting('weekly', '{"2":[["09:00","10:00"]]}'); run('clearSlotCache_()');
const only = get({ action: 'slots' }).slots; ok(only.length > 0 && only.every(s => new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short' }).format(new RealDate(s)) === 'Tue'), 'custom weekly hours (Tuesdays only) work: ' + only.length);
setSetting('weekly', 'not json'); run('clearSlotCache_()'); ok(get({ action: 'slots' }).slots.length > 0, 'broken weekly JSON falls back to defaults');
setSetting('weekly', ''); setSetting('notice_hours', '72'); run('clearSlotCache_()');
ok(Date.parse(get({ action: 'slots' }).slots[0]) >= clock + 72 * 3600000, 'notice_hours setting respected');
setSetting('notice_hours', '24');
setSetting('enabled', 'FALSE'); run('clearSlotCache_()');
ok(get({ action: 'slots' }).slots.length === 0 && post({ action: 'book', name: 'Zed Zed', email: 'z@example.com', start: slot1 }).error === 'closed', 'enabled=false closes booking');
setSetting('enabled', 'true'); run('clearSlotCache_()');

// 10. limits and safety
let n = 0; const sl = get({ action: 'slots' }).slots;
for (let i = 0; i < 5; i++) { const x = post({ action: 'book', name: 'Rate Test', email: 'rate@example.com', start: sl[10 + i], tz: 'UTC' }); if (x.ok) n++; }
ok(n === 3, 'max 3 bookings per email per day (got ' + n + ')');
const xss = post({ action: 'book', name: '<script>alert(1)</script> Bob', email: 'bob@example.com', start: sl[20], tz: 'UTC' });
ok(xss.ok && !/<script>/.test(lastMail().htmlBody) && /&lt;script&gt;/.test(lastMail().htmlBody), 'names are escaped in email HTML');
ok(!/<script>/.test(get({ action: 'confirm', t: tokenFrom(lastMail()) }).html.replace(/<script[^>]*>[\s\S]*?<\/script>/g, (m) => m.includes('alert') ? m : '')), 'names are escaped on the confirm page');
ok(post({ action: 'book', name: 'Tz Test', email: 'tz@example.com', start: sl[30], tz: 'Mars/Phobos' }).ok && bookings().pop().visitor_tz === 'America/Los_Angeles', 'invalid visitor time zone falls back to host zone');
ok(/ok/.test(JSON.stringify(get({}))), 'plain GET answers a health check');
console.log(fails ? '\n' + fails + ' FAILED' : '\nALL PASSED');
process.exit(fails ? 1 : 0);
