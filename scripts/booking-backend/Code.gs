/**
 * Blender Tutoring: free-call booking backend (Google Apps Script).
 *
 * What it does
 *   - Offers open call times, computed from your hours (Settings sheet) minus
 *     whatever is already busy on your Google Calendar.
 *   - Takes a booking, holds the time on your calendar as "Unconfirmed", and
 *     emails the visitor a link to confirm.
 *   - On confirm: adds the visitor and a Google Meet link, emails them.
 *   - Every 5 minutes: cancels bookings nobody confirmed in time, sends
 *     24-hour reminders, and runs commands typed into the Bookings sheet
 *     (confirm / cancel / resend) by the admin panel.
 *
 * Everything runs in YOUR Google account. No secrets live in this file.
 * Setup steps: see SETUP.md next to this file.
 */

// ── Text of the emails and pages. Change wording here. ────────────────────
var TEXT = {
  confirmSubject: 'Confirm your free call: {when}',
  confirmIntro: 'Thanks for booking a free 15-minute call.',
  confirmAsk: 'Please confirm within <b>{hours}</b>, or the call is cancelled and the time goes back on offer.',
  confirmButton: 'Yes, confirm my call',
  cancelLine: "Can't make it?",
  cancelLink: 'Cancel this booking',
  bookedSubject: "You're booked: {when}",
  bookedIntro: "You're confirmed. A calendar invite from Google Calendar is on its way too.",
  bookedMeet: 'Join the Meet',
  bookedTips: 'To make the 15 minutes count: have your .blend file or a screenshot ready, and think of one thing you want to be able to do in three months.',
  expiredSubject: 'Your call was cancelled (not confirmed)',
  expiredBody: "We didn't get a confirmation for {when}, so we cancelled it and released the time.",
  expiredAgain: 'Still want to talk? You can pick a new time any time.',
  expiredButton: 'Book again',
  hostCancelSubject: 'Your call has been cancelled',
  hostCancelBody: 'Sorry, your call on {when} has been cancelled.',
  reminderSubject: 'Reminder: your free call {when}',
  reminderBody: 'A quick reminder of your call.'
};

var DEFAULTS = {
  enabled: 'true',
  tz: 'America/Los_Angeles',
  // Keys are days of the week, 0 = Sunday. Windows are in the tz above.
  weekly: '{"0":[],"1":[["08:00","11:00"],["20:00","23:00"]],"2":[["08:00","11:00"],["20:00","23:00"]],"3":[["08:00","11:00"],["20:00","23:00"]],"4":[["08:00","11:00"],["20:00","23:00"]],"5":[["08:00","11:00"],["20:00","23:00"]],"6":[]}',
  blocked_dates: '',
  call_minutes: '15',
  slot_step_minutes: '30',
  buffer_minutes: '0',
  notice_hours: '24',
  horizon_days: '28',
  confirm_hours: '2',
  reminders: 'true',
  notify_owner: 'true',
  calendar_id: 'primary',
  from_name: 'Blender Tutoring',
  site_url: 'https://www.blendertutoring.com',
  webapp_url: ''
};

var SETTING_HELP = {
  enabled: 'true/false. false = the booking page shows no times',
  tz: 'Your time zone for the hours below (IANA name)',
  weekly: 'JSON. Day 0=Sunday. Windows "HH:MM" in tz. Example: {"1":[["09:00","12:00"]]}',
  blocked_dates: 'Comma-separated YYYY-MM-DD days with nothing on offer',
  call_minutes: 'Length of the call',
  slot_step_minutes: 'How often a start time is offered',
  buffer_minutes: 'Free time kept before and after each busy event',
  notice_hours: 'Nobody can book a start sooner than this',
  horizon_days: 'How many days ahead times are offered',
  confirm_hours: 'Hours a visitor has to confirm before the call is cancelled',
  reminders: 'true/false. Email a reminder about 24 hours before',
  notify_owner: 'true/false. Email you when someone confirms or cancels',
  calendar_id: 'primary = your main calendar',
  from_name: 'Sender name on emails',
  site_url: 'Your website address, no trailing slash',
  webapp_url: 'Leave empty. Only set if links in emails point to the wrong address'
};

var COLS = ['id', 'token', 'created_at', 'start', 'end', 'name', 'email', 'notes', 'visitor_tz',
  'status', 'event_id', 'confirm_by', 'confirmed_at', 'cancelled_at', 'cancel_reason',
  'meet_link', 'reminder_sent', 'command', 'note'];

// ── Web app entry points ──────────────────────────────────────────────────

function doGet(e) {
  var p = (e && e.parameter) || {};
  try {
    if (p.action === 'slots') return json_(slotsResponse_());
    if (p.action === 'confirm') return page_(confirmByToken_(String(p.t || '')));
    if (p.action === 'cancel') return page_(cancelByToken_(String(p.t || '')));
    return json_({ ok: true, service: 'booking', time: new Date().toISOString() });
  } catch (err) {
    console.error(err && err.stack || err);
    if (p.action === 'confirm' || p.action === 'cancel') {
      return page_({ title: 'Something went wrong', body: 'Please try the link again in a minute, or email us.' });
    }
    return json_({ ok: false, error: 'server' });
  }
}

// The site sends bookings as text/plain so the browser needs no CORS preflight.
function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (body.action === 'book') return json_(bookSlot_(body));
    return json_({ ok: false, error: 'unknown_action' });
  } catch (err) {
    console.error(err && err.stack || err);
    return json_({ ok: false, error: 'server' });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function page_(r) {
  var html = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + esc_(r.title) + '</title></head><body style="margin:0;background:#000;color:#fff;font-family:Arial,sans-serif">' +
    '<div style="max-width:520px;margin:12vh auto;padding:0 20px;text-align:center">' +
    '<div style="font-weight:700;font-size:18px;margin-bottom:28px"><span style="color:#F37D16">B</span>lender Tutoring.com</div>' +
    '<h1 style="font-size:26px;margin:0 0 12px">' + esc_(r.title) + '</h1>' +
    '<p style="color:#d1d5db;line-height:1.55;font-size:16px">' + (r.bodyHtml || esc_(r.body || '')) + '</p>' +
    (r.link ? '<p><a href="' + esc_(r.link) + '" target="_top" style="display:inline-block;background:#F37D16;color:#000;font-weight:700;text-decoration:none;padding:13px 22px;border-radius:10px;margin-top:10px">' + esc_(r.linkText || 'Back to the site') + '</a></p>' : '') +
    '</div></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle(r.title).addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// ── Settings and sheet helpers ────────────────────────────────────────────

function ss_() {
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (!id) throw new Error('Run setup() first');
  return SpreadsheetApp.openById(id);
}

function settings_() {
  var out = {};
  Object.keys(DEFAULTS).forEach(function (k) { out[k] = DEFAULTS[k]; });
  var sh = ss_().getSheetByName('Settings');
  if (sh && sh.getLastRow() > 0) {
    var rows = sh.getRange(1, 1, sh.getLastRow(), 2).getValues();
    rows.forEach(function (r) {
      var k = String(r[0] || '').trim();
      if (k && Object.prototype.hasOwnProperty.call(DEFAULTS, k) && String(r[1]).trim() !== '') out[k] = String(r[1]).trim();
    });
  }
  var s = {
    enabled: String(out.enabled).toLowerCase() !== 'false',
    tz: validTz_(out.tz) ? out.tz : DEFAULTS.tz,
    weekly: parseWeekly_(out.weekly),
    blocked: out.blocked_dates.split(',').map(function (x) { return x.trim(); }).filter(Boolean),
    callMin: num_(out.call_minutes, 15, 5, 240),
    stepMin: num_(out.slot_step_minutes, 30, 5, 240),
    bufferMin: num_(out.buffer_minutes, 0, 0, 240),
    noticeH: num_(out.notice_hours, 24, 0, 24 * 60),
    horizonD: num_(out.horizon_days, 21, 1, 120),
    confirmH: num_(out.confirm_hours, 2, 0.25, 72),
    reminders: String(out.reminders).toLowerCase() !== 'false',
    notifyOwner: String(out.notify_owner).toLowerCase() !== 'false',
    calId: out.calendar_id || 'primary',
    fromName: out.from_name,
    siteUrl: out.site_url.replace(/\/+$/, ''),
    webappUrl: out.webapp_url
  };
  return s;
}

function num_(v, dflt, min, max) {
  var n = parseFloat(v);
  if (!isFinite(n)) return dflt;
  return Math.min(max, Math.max(min, n));
}

function validTz_(tz) {
  try { Utilities.formatDate(new Date(0), tz, 'Z'); return true; } catch (e) { return false; }
}

function parseWeekly_(txt) {
  var w;
  try { w = JSON.parse(txt); } catch (e) { w = JSON.parse(DEFAULTS.weekly); }
  var out = {};
  for (var d = 0; d <= 6; d++) {
    var wins = (w && w[d]) || [];
    out[d] = wins.filter(function (x) {
      return x && /^\d{1,2}:\d{2}$/.test(x[0]) && /^\d{1,2}:\d{2}$/.test(x[1]);
    });
  }
  return out;
}

function bookingsSheet_() { return ss_().getSheetByName('Bookings'); }

function readBookings_() {
  var sh = bookingsSheet_();
  var last = sh.getLastRow();
  if (last < 2) return [];
  var vals = sh.getRange(2, 1, last - 1, COLS.length).getValues();
  return vals.map(function (row, i) {
    var o = { _row: i + 2 };
    COLS.forEach(function (c, j) { o[c] = row[j] === undefined || row[j] === null ? '' : row[j]; });
    return o;
  });
}

function saveBooking_(b) {
  var sh = bookingsSheet_();
  var row = COLS.map(function (c) { return b[c] === undefined || b[c] === null ? '' : b[c]; });
  sh.getRange(b._row, 1, 1, COLS.length).setValues([row]);
}

function ms_(v) {
  if (v instanceof Date) return v.getTime();
  var t = Date.parse(String(v));
  return isFinite(t) ? t : NaN;
}

// ── Time maths (port of src/lib/availability.js, via Utilities.formatDate) ─

function tzOffsetMs_(utcMs, tz) {
  var z = Utilities.formatDate(new Date(utcMs), tz, 'Z'); // like +0100
  var sign = z.charAt(0) === '-' ? -1 : 1;
  return sign * (parseInt(z.substr(1, 2), 10) * 60 + parseInt(z.substr(3, 2), 10)) * 60000;
}

function localToUtc_(ymd, hm, tz) {
  var p = ymd.split('-'), t = hm.split(':');
  var guess = Date.UTC(+p[0], +p[1] - 1, +p[2], +t[0], +t[1]);
  var off = tzOffsetMs_(guess, tz);
  var utc = guess - off;
  var off2 = tzOffsetMs_(utc, tz);
  if (off2 !== off) utc = guess - off2;
  return utc;
}

function addDays_(ymd, n) {
  var p = ymd.split('-');
  var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n));
  return d.getUTCFullYear() + '-' + pad_(d.getUTCMonth() + 1) + '-' + pad_(d.getUTCDate());
}

function dow_(ymd) {
  var p = ymd.split('-');
  return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay();
}

function pad_(n) { return (n < 10 ? '0' : '') + n; }

// ── Slots ────────────────────────────────────────────────────────────────

function busyRanges_(s, fromMs, toMs) {
  var res = Calendar.Freebusy.query({
    timeMin: new Date(fromMs).toISOString(),
    timeMax: new Date(toMs).toISOString(),
    items: [{ id: s.calId }]
  });
  var cals = (res && res.calendars) || {};
  var key = Object.keys(cals)[0];
  var busy = (key && cals[key].busy) || [];
  return busy.map(function (b) { return { start: Date.parse(b.start), end: Date.parse(b.end) }; });
}

function computeSlots_(s) {
  var now = Date.now();
  var earliest = now + s.noticeH * 3600000;
  var latest = now + s.horizonD * 86400000;
  var busy = busyRanges_(s, now, latest + 86400000);
  var buf = s.bufferMin * 60000, len = s.callMin * 60000, step = s.stepMin * 60000;
  var today = Utilities.formatDate(new Date(now), s.tz, 'yyyy-MM-dd');
  var slots = [];
  for (var i = 0; i <= s.horizonD + 1; i++) {
    var ymd = addDays_(today, i);
    if (s.blocked.indexOf(ymd) >= 0) continue;
    var wins = s.weekly[dow_(ymd)] || [];
    for (var w = 0; w < wins.length; w++) {
      var from = localToUtc_(ymd, wins[w][0], s.tz);
      var to = localToUtc_(ymd, wins[w][1], s.tz);
      for (var t = from; t + len <= to; t += step) {
        if (t < earliest || t > latest) continue;
        var clash = false;
        for (var b = 0; b < busy.length; b++) {
          if (t < busy[b].end + buf && t + len > busy[b].start - buf) { clash = true; break; }
        }
        if (!clash) slots.push(t);
      }
    }
  }
  return slots;
}

function slotsResponse_() {
  var s = settings_();
  if (!s.enabled) return { ok: true, enabled: false, slots: [] };
  var cache = CacheService.getScriptCache();
  var hit = cache.get('slots');
  if (hit) return JSON.parse(hit);
  var slots = computeSlots_(s).map(function (t) { return new Date(t).toISOString(); });
  var out = { ok: true, enabled: true, tz: s.tz, call_minutes: s.callMin, confirm_hours: s.confirmH, slots: slots };
  cache.put('slots', JSON.stringify(out), 45);
  return out;
}

function clearSlotCache_() { CacheService.getScriptCache().remove('slots'); }

// ── Booking ──────────────────────────────────────────────────────────────

function bookSlot_(body) {
  if (body.website) return { ok: true }; // honeypot: bots fill hidden fields
  var name = String(body.name || '').replace(/\s+/g, ' ').trim();
  var email = String(body.email || '').trim().toLowerCase();
  var notes = String(body.notes || '').trim().slice(0, 600);
  var startMs = Date.parse(String(body.start || ''));
  if (name.length < 2 || name.length > 80 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(email) || email.length > 120 || !isFinite(startMs)) {
    return { ok: false, error: 'invalid' };
  }
  var s = settings_();
  if (!s.enabled) return { ok: false, error: 'closed' };
  var visitorTz = validTz_(String(body.tz || '')) ? String(body.tz) : s.tz;

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, error: 'busy' };
  try {
    var now = Date.now();
    var all = readBookings_();
    var recent = all.filter(function (b) {
      return String(b.email).toLowerCase() === email && now - ms_(b.created_at) < 86400000;
    });
    if (recent.length >= 3) return { ok: false, error: 'rate' };

    // Re-check against fresh data, never the 45 s cache.
    var fresh = computeSlots_(s);
    if (fresh.indexOf(startMs) < 0) { clearSlotCache_(); return { ok: false, error: 'slot_taken' }; }

    var endMs = startMs + s.callMin * 60000;
    var token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 32);
    var ev = Calendar.Events.insert({
      summary: 'Unconfirmed: ' + name + ' (free call)',
      description: 'Waiting for ' + email + ' to confirm. Cancelled automatically if they do not.',
      start: { dateTime: new Date(startMs).toISOString() },
      end: { dateTime: new Date(endMs).toISOString() },
      reminders: { useDefault: false }
    }, s.calId);

    var rowIndex = Math.max(2, bookingsSheet_().getLastRow() + 1);
    var b = {
      _row: rowIndex,
      id: 'B' + now.toString(36).toUpperCase(),
      token: token,
      created_at: new Date(now).toISOString(),
      start: new Date(startMs).toISOString(),
      end: new Date(endMs).toISOString(),
      name: name, email: email, notes: notes, visitor_tz: visitorTz,
      status: 'unconfirmed',
      event_id: ev.id,
      confirm_by: new Date(now + s.confirmH * 3600000).toISOString(),
      reminder_sent: ''
    };
    saveBooking_(b);
    clearSlotCache_();
    sendConfirmEmail_(b, s);
    return { ok: true, confirm_by: b.confirm_by, email: email, start: b.start };
  } finally {
    lock.releaseLock();
  }
}

function webappUrl_(s) {
  return s.webappUrl || ScriptApp.getService().getUrl();
}

function findByToken_(token) {
  if (!/^[a-f0-9]{16,64}$/.test(token)) return null;
  var all = readBookings_();
  for (var i = 0; i < all.length; i++) if (String(all[i].token) === token) return all[i];
  return null;
}

function confirmByToken_(token) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var s = settings_();
    var b = findByToken_(token);
    if (!b) return { title: 'Link not recognised', body: 'This confirm link is not valid. You can book a new time on the site.', link: s.siteUrl + '/book', linkText: 'Book a call' };
    var when = fmtWhen_(ms_(b.start), b.visitor_tz);
    if (b.status === 'confirmed') return { title: 'Already confirmed', body: "You're all set for " + when + '.', link: s.siteUrl, linkText: 'Back to the site' };
    if (b.status !== 'unconfirmed') return { title: 'This time was released', body: 'The booking for ' + when + ' was cancelled, so it is no longer held. You can pick a new time.', link: s.siteUrl + '/book', linkText: 'Book again' };
    if (Date.now() > ms_(b.confirm_by)) { expireOne_(b, s); return { title: 'This time was released', body: "The confirmation window passed, so the time went back on offer. You can pick a new one.", link: s.siteUrl + '/book', linkText: 'Book again' }; }
    doConfirm_(b, s);
    return { title: "You're booked", body: when + '. A confirmation email and calendar invite are on their way.', link: s.siteUrl, linkText: 'Back to the site' };
  } finally {
    lock.releaseLock();
  }
}

function doConfirm_(b, s) {
  var res = Calendar.Events.patch({
    summary: 'Free call: ' + b.name,
    description: 'Free 15-minute intro call with ' + b.name + ' (' + b.email + ').' + (b.notes ? '\nTheir note: ' + b.notes : ''),
    attendees: [{ email: b.email, displayName: b.name }],
    conferenceData: { createRequest: { requestId: String(b.token), conferenceSolutionKey: { type: 'hangoutsMeet' } } }
  }, s.calId, b.event_id, { conferenceDataVersion: 1, sendUpdates: 'all' });
  var meet = (res && res.hangoutLink) || '';
  if (!meet && res && res.conferenceData && res.conferenceData.entryPoints) {
    res.conferenceData.entryPoints.forEach(function (p) { if (p.entryPointType === 'video') meet = p.uri; });
  }
  b.status = 'confirmed';
  b.confirmed_at = new Date().toISOString();
  b.meet_link = meet;
  saveBooking_(b);
  clearSlotCache_();
  sendBookedEmail_(b, s);
  if (s.notifyOwner) notifyOwner_('Confirmed: ' + b.name + ' ' + fmtWhen_(ms_(b.start), s.tz), b);
}

function cancelByToken_(token) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var s = settings_();
    var b = findByToken_(token);
    if (!b) return { title: 'Link not recognised', body: 'This cancel link is not valid.', link: s.siteUrl, linkText: 'Back to the site' };
    if (b.status === 'cancelled' || b.status === 'expired') return { title: 'Already cancelled', body: 'This booking is already cancelled.', link: s.siteUrl + '/book', linkText: 'Book a new time' };
    cancelOne_(b, s, 'visitor', 'cancelled');
    if (s.notifyOwner) notifyOwner_('Cancelled by visitor: ' + b.name + ' ' + fmtWhen_(ms_(b.start), s.tz), b);
    return { title: 'Booking cancelled', body: 'Your call has been cancelled. You can book another time whenever you like.', link: s.siteUrl + '/book', linkText: 'Book a new time' };
  } finally {
    lock.releaseLock();
  }
}

function removeEvent_(b, s, notify) {
  if (!b.event_id) return;
  try {
    Calendar.Events.remove(s.calId, b.event_id, { sendUpdates: notify ? 'all' : 'none' });
  } catch (e) {
    console.warn('remove event failed: ' + e);
  }
}

function cancelOne_(b, s, reason, status) {
  removeEvent_(b, s, b.status === 'confirmed');
  b.status = status;
  b.cancelled_at = new Date().toISOString();
  b.cancel_reason = reason;
  saveBooking_(b);
  clearSlotCache_();
}

function expireOne_(b, s) {
  cancelOne_(b, s, 'not confirmed in time', 'expired');
  sendExpiredEmail_(b, s);
}

// ── Scheduled job: expiry, reminders, panel commands ──────────────────────

function tick() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return;
  try {
    var s = settings_();
    var now = Date.now();
    readBookings_().forEach(function (b) {
      try {
        if (b.command) { runCommand_(b, s); return; }
        if (b.status === 'unconfirmed' && now > ms_(b.confirm_by)) expireOne_(b, s);
        else if (b.status === 'confirmed' && s.reminders && !b.reminder_sent) {
          var until = ms_(b.start) - now;
          if (until > 0 && until <= 24 * 3600000) {
            sendReminderEmail_(b, s);
            b.reminder_sent = new Date().toISOString();
            saveBooking_(b);
          }
        }
      } catch (err) {
        console.error('tick row ' + b._row + ': ' + (err && err.stack || err));
        b.note = 'error: ' + String(err).slice(0, 120);
        saveBooking_(b);
      }
    });
  } finally {
    lock.releaseLock();
  }
}

// The admin panel writes a word into the "command" column; this runs it.
function runCommand_(b, s) {
  var cmd = String(b.command).trim().toLowerCase();
  b.command = '';
  if (cmd === 'confirm' && b.status === 'unconfirmed') {
    doConfirm_(b, s);
    b.note = 'confirmed from panel';
  } else if (cmd === 'cancel' && (b.status === 'unconfirmed' || b.status === 'confirmed')) {
    var wasConfirmed = b.status === 'confirmed';
    cancelOne_(b, s, 'cancelled by host', 'cancelled');
    sendHostCancelEmail_(b, s);
    b.note = wasConfirmed ? 'cancelled, visitor emailed' : 'cancelled, visitor emailed';
  } else if (cmd === 'resend' && b.status === 'unconfirmed') {
    b.confirm_by = new Date(Date.now() + s.confirmH * 3600000).toISOString();
    saveBooking_(b);
    sendConfirmEmail_(b, s);
    b.note = 'confirm email resent, window restarted';
  } else {
    b.note = 'ignored "' + cmd + '" (status ' + b.status + ')';
  }
  saveBooking_(b);
}

// ── Email ────────────────────────────────────────────────────────────────

function esc_(t) {
  return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fmtWhen_(startMs, tz) {
  var zone = validTz_(tz) ? tz : DEFAULTS.tz;
  return Utilities.formatDate(new Date(startMs), zone, 'EEE d MMM, HH:mm') + ' (' + zone + ')';
}

function hoursText_(h) {
  if (h < 1) return Math.round(h * 60) + ' minutes';
  var n = Math.round(h * 10) / 10;
  return n + (n === 1 ? ' hour' : ' hours');
}

function fill_(t, vars) {
  return String(t).replace(/\{(\w+)\}/g, function (m, k) { return vars[k] === undefined ? m : vars[k]; });
}

function shell_(inner) {
  return '<div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;border:1px solid #e5e7eb;border-radius:10px;overflow:hidden;color:#111">' +
    '<div style="background:#0f1011;color:#fff;padding:16px 22px;font-weight:700;font-size:17px"><span style="color:#F37D16">B</span>lender Tutoring.com</div>' +
    '<div style="padding:22px;font-size:15px;line-height:1.55">' + inner + '</div></div>';
}

function btn_(href, label) {
  return '<p><a href="' + esc_(href) + '" style="display:inline-block;background:#F37D16;color:#000;font-weight:700;padding:13px 22px;border-radius:8px;text-decoration:none">' + esc_(label) + '</a></p>';
}

function firstName_(b) { return esc_(String(b.name).split(' ')[0]); }

function mail_(s, b, subject, html, text) {
  MailApp.sendEmail({ to: b.email, subject: subject, htmlBody: html, body: text, name: s.fromName });
}

function sendConfirmEmail_(b, s) {
  var when = fmtWhen_(ms_(b.start), b.visitor_tz);
  var base = webappUrl_(s) + '?t=' + b.token;
  var confirmUrl = base + '&action=confirm', cancelUrl = base + '&action=cancel';
  var html = shell_(
    'Hi ' + firstName_(b) + ',<br><br>' + esc_(TEXT.confirmIntro) + '<br><br><b>' + esc_(when) + '</b><br><br>' +
    fill_(TEXT.confirmAsk, { hours: hoursText_(s.confirmH) }) + btn_(confirmUrl, TEXT.confirmButton) +
    '<div style="font-size:12px;color:#666">' + esc_(TEXT.cancelLine) + ' <a href="' + esc_(cancelUrl) + '" style="color:#666">' + esc_(TEXT.cancelLink) + '</a></div>');
  var text = 'Hi ' + String(b.name).split(' ')[0] + ',\n\n' + TEXT.confirmIntro + '\n' + when + '\n\nConfirm within ' + hoursText_(s.confirmH) +
    ', or the call is cancelled:\n' + confirmUrl + '\n\nCancel: ' + cancelUrl;
  mail_(s, b, fill_(TEXT.confirmSubject, { when: when }), html, text);
}

function sendBookedEmail_(b, s) {
  var when = fmtWhen_(ms_(b.start), b.visitor_tz);
  var cancelUrl = webappUrl_(s) + '?action=cancel&t=' + b.token;
  var html = shell_(
    'Hi ' + firstName_(b) + ',<br><br>' + esc_(TEXT.bookedIntro) + '<br><br><b>' + esc_(when) + '</b><br>' + s.callMin + ' minutes on Google Meet' +
    (b.meet_link ? btn_(b.meet_link, TEXT.bookedMeet) : '<br><br>') + esc_(TEXT.bookedTips) +
    '<div style="font-size:12px;color:#666;margin-top:12px">Need to cancel? <a href="' + esc_(cancelUrl) + '" style="color:#666">' + esc_(TEXT.cancelLink) + '</a></div>');
  mail_(s, b, fill_(TEXT.bookedSubject, { when: when }), html,
    TEXT.bookedIntro + '\n' + when + (b.meet_link ? '\nMeet: ' + b.meet_link : '') + '\n\n' + TEXT.bookedTips + '\n\nCancel: ' + cancelUrl);
}

function sendExpiredEmail_(b, s) {
  var when = fmtWhen_(ms_(b.start), b.visitor_tz);
  var html = shell_('Hi ' + firstName_(b) + ',<br><br>' + esc_(fill_(TEXT.expiredBody, { when: when })) + '<br><br>' + esc_(TEXT.expiredAgain) + btn_(s.siteUrl + '/book', TEXT.expiredButton));
  mail_(s, b, TEXT.expiredSubject, html, fill_(TEXT.expiredBody, { when: when }) + '\n' + TEXT.expiredAgain + '\n' + s.siteUrl + '/book');
}

function sendHostCancelEmail_(b, s) {
  var when = fmtWhen_(ms_(b.start), b.visitor_tz);
  var html = shell_('Hi ' + firstName_(b) + ',<br><br>' + esc_(fill_(TEXT.hostCancelBody, { when: when })) + '<br><br>' + esc_(TEXT.expiredAgain) + btn_(s.siteUrl + '/book', TEXT.expiredButton));
  mail_(s, b, TEXT.hostCancelSubject, html, fill_(TEXT.hostCancelBody, { when: when }) + '\n' + s.siteUrl + '/book');
}

function sendReminderEmail_(b, s) {
  var when = fmtWhen_(ms_(b.start), b.visitor_tz);
  var html = shell_('Hi ' + firstName_(b) + ',<br><br>' + esc_(TEXT.reminderBody) + '<br><br><b>' + esc_(when) + '</b>' + (b.meet_link ? btn_(b.meet_link, TEXT.bookedMeet) : ''));
  mail_(s, b, fill_(TEXT.reminderSubject, { when: when }), html, TEXT.reminderBody + '\n' + when + (b.meet_link ? '\n' + b.meet_link : ''));
}

function notifyOwner_(subject, b) {
  var me = Session.getEffectiveUser().getEmail();
  if (!me) return;
  MailApp.sendEmail({ to: me, subject: subject, body: subject + '\n\n' + b.name + ' <' + b.email + '>' + (b.notes ? '\nNote: ' + b.notes : '') });
}

// ── One-time setup (run from the editor) ──────────────────────────────────

function setup() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet();
  PropertiesService.getScriptProperties().setProperty('SHEET_ID', sheet.getId());

  var st = sheet.getSheetByName('Settings') || sheet.insertSheet('Settings');
  if (st.getLastRow() === 0) {
    var rows = Object.keys(DEFAULTS).map(function (k) { return [k, DEFAULTS[k], SETTING_HELP[k] || '']; });
    st.getRange(1, 1, rows.length, 3).setValues(rows);
    st.setColumnWidth(1, 160); st.setColumnWidth(2, 380); st.setColumnWidth(3, 460);
  }
  st.getRange('A:B').setNumberFormat('@');

  var bk = sheet.getSheetByName('Bookings') || sheet.insertSheet('Bookings');
  bk.getRange(1, 1, 1, COLS.length).setValues([COLS]).setFontWeight('bold');
  bk.setFrozenRows(1);
  bk.getRange('A:Z').setNumberFormat('@');

  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'tick') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('tick').timeBased().everyMinutes(5).create();

  var s = settings_();
  Logger.log('Setup done. Open slots right now: ' + computeSlots_(s).length +
    '. Next: Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).');
}
