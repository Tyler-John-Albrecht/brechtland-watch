/* ═══════════════════════════════════════════════════════════════
   Brechtland booking box: one calendar for everything.
   Loaded by watch.brechtland.com and brechtland.com, so both show the
   same open times from Paula's calendar (the Setter in the CRM). Every
   booking gets Paula's confirmation, reminders and Zoom link.

   BrechtlandBooking.mount(element, { theme: 'light'|'dark', accent, accentText, compact, flat, text })
   resolves true when the box took over the element, or false when the
   page should keep its old calendar. The box takes over only when Tyler
   turned "Booking box live" on in the CRM, or the link has ?test=1
   (test bookings make test leads and message nobody).
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var API = 'https://brechtland-receptionist-production.up.railway.app/api/v1/setter/public';
  var params = new URLSearchParams(location.search);
  var CODE = /^[a-f0-9]{16}$/.test(params.get('l') || '') ? params.get('l') : '';
  var TEST = params.get('test') === '1';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function getJSON(url, ms) {
    var ctl = window.AbortController ? new AbortController() : null;
    var t = ctl && setTimeout(function () { ctl.abort(); }, ms || 6000);
    return fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) { if (t) clearTimeout(t); if (!r.ok) throw new Error('bad'); return r.json(); });
  }
  var dayFmt = { weekday: 'short', month: 'short', day: 'numeric' };
  var timeFmt = { hour: 'numeric', minute: '2-digit' };
  function dayKey(d) { return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); }
  function dayLabel(d) {
    var today = new Date(), tom = new Date(Date.now() + 86400000);
    if (dayKey(d) === dayKey(today)) return 'Today';
    if (dayKey(d) === dayKey(tom)) return 'Tomorrow';
    return d.toLocaleDateString(undefined, dayFmt);
  }
  function whenLabel(d) { return d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }) + ' at ' + d.toLocaleTimeString(undefined, timeFmt); }
  function shortLabel(d) { return d.toLocaleDateString(undefined, dayFmt) + ' at ' + d.toLocaleTimeString(undefined, timeFmt); }
  function tzName() { try { return new Date().toLocaleTimeString(undefined, { timeZoneName: 'short' }).split(' ').pop(); } catch (e) { return ''; } }

  var CSS = '' +
    '.bkp{--a:#EA580C;--bg:#fff;--fg:#14161a;--mute:#6b7280;--line:#e5e7eb;--soft:#f6f7f9;font:16px/1.45 var(--bf,system-ui,-apple-system,Segoe UI,Roboto,sans-serif);color:var(--fg);text-align:left}' +
    '.bkp.dark{--bg:#0b1220;--fg:#e8eef7;--mute:#93a1b5;--line:rgba(255,255,255,.12);--soft:rgba(255,255,255,.05)}' +
    '.bkp *{box-sizing:border-box}' +
    '.bkp-box{background:var(--bg);border:1px solid var(--line);border-radius:16px;padding:20px}' +
    '.bkp.flat .bkp-box{border:0;background:transparent;padding:6px 4px}' +
    '.bkp-h{font-weight:800;font-size:17px;margin:0 0 4px}.bkp-sub{color:var(--mute);font-size:13.5px;margin:0 0 14px}' +
    '.bkp-test{background:#fff7d6;color:#7a5b00;border-radius:10px;padding:8px 11px;font-size:12.5px;margin-bottom:12px}' +
    '.bkp-days{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;margin-bottom:12px}' +
    '.bkp-day,.bkp-time,.bkp-kind{border:1px solid var(--line);background:var(--soft);color:var(--fg);border-radius:10px;padding:9px 14px;min-height:46px;font:inherit;font-size:15px;font-weight:600;cursor:pointer;white-space:nowrap}' +
    '.bkp-day.on,.bkp-time.on,.bkp-kind.on{border-color:var(--a);background:var(--a);color:var(--at,#fff)}' +
    '.bkp-times{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px}' +
    '.bkp-form{margin-top:16px;display:grid;gap:10px}' +
    '.bkp-form input[type=text],.bkp-form input[type=tel],.bkp-form input[type=email]{width:100%;border:1px solid var(--line);background:var(--soft);color:var(--fg);border-radius:10px;padding:11px 12px;font:inherit}' +
    '.bkp-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:520px){.bkp-row{grid-template-columns:1fr}}' +
    '.bkp-check{display:flex;gap:9px;align-items:flex-start;font-size:12.5px;color:var(--mute)}.bkp-check input{margin-top:3px;accent-color:var(--a)}' +
    '.bkp-kinds{display:flex;gap:8px}' +
    '.bkp-go{border:0;background:var(--a);color:var(--at,#fff);font:inherit;font-weight:800;border-radius:12px;padding:15px 16px;cursor:pointer;width:100%}.bkp-go:disabled{opacity:.6;cursor:default}' +
    '.bkp-err{color:#dc2626;font-size:13.5px;min-height:1em}' +
    '.bkp-note{color:var(--mute);font-size:12px;margin-top:10px}' +
    '.bkp-trap{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}' +
    '.bkp-cal{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:16px}.bkp-cal a{border:1px solid var(--line);background:var(--soft);color:var(--fg);border-radius:10px;padding:11px 15px;min-height:46px;font-size:15px;font-weight:600;text-decoration:none}' +
    '.bkp-done{text-align:center;padding:14px 4px}.bkp-done .big{font-size:34px}.bkp-done h4{font-size:19px;margin:6px 0}';

  // Lets them drop the call into their own calendar (phone, Outlook or Google)
  function calLinks(when, isCall, how) {
    var z = function (d) { return d.toISOString().replace(/[-:]|\.\d{3}/g, ''); }, end = new Date(+when + 15 * 60000);
    var title = isCall ? 'Call with Tyler from Brechtland' : 'Zoom with Tyler from Brechtland', note = how + ' Questions? (989) 501-1397';
    var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Brechtland//Booking//EN', 'BEGIN:VEVENT', 'UID:' + (+when) + '@brechtland.com', 'DTSTAMP:' + z(new Date()), 'DTSTART:' + z(when), 'DTEND:' + z(end), 'SUMMARY:' + title, 'DESCRIPTION:' + note, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + title, 'TRIGGER:-PT30M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    var g = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(title) + '&dates=' + z(when) + '/' + z(end) + '&details=' + encodeURIComponent(note);
    return '<div class="bkp-cal"><a href="' + URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })) + '" download="brechtland-call.ics">Add to my calendar</a><a href="' + esc(g) + '" target="_blank" rel="noopener">Google Calendar</a></div>';
  }

  function injectCSS() {
    if (document.getElementById('bkp-css')) return;
    var s = document.createElement('style'); s.id = 'bkp-css'; s.textContent = CSS; document.head.appendChild(s);
  }

  function Box(el, opts, data) {
    this.el = el; this.opts = opts; this.data = data; this.day = null; this.at = null; this.kind = 'zoom';
  }
  Box.prototype.render = function () {
    var d = this.data, self = this;
    var slots = d.slots.map(function (s) { return new Date(s.at); });
    var days = []; slots.forEach(function (s) { var k = dayKey(s); if (days.indexOf(k) < 0) days.push(k); });
    if (!this.day || days.indexOf(this.day) < 0) this.day = days[0];
    var lead = d.lead;
    var head = lead
      ? '<p class="bkp-h">' + (lead.booked ? 'You\u2019re booked, ' + esc(lead.firstName || 'there') : 'Pick your time' + (lead.firstName ? ', ' + esc(lead.firstName) : '')) + '</p>' +
        '<p class="bkp-sub">' + (lead.booked ? esc(whenLabel(new Date(lead.booked))) + '. Need a different time? Pick one below.' : 'Tyler shows you the new site for ' + esc(lead.business || 'your shop') + ' live, and you tell him what to change.') + '</p>'
      : this.opts.compact ? '' : '<p class="bkp-h">Pick your time</p><p class="bkp-sub">Tyler shows you your new site live, and you tell him what to change.</p>';
    var html = '<div class="bkp-box">' + (d.test ? '<div class="bkp-test">Test booking: this makes a test lead in the Setter. Nothing is sent to anyone.</div>' : '') + head;
    if (!slots.length) {
      html += '<p class="bkp-sub">No open times in the next 3 days.' + (this.opts.text ? ' <a href="sms:' + esc(this.opts.text) + '">Text Tyler</a> and he\u2019ll find one.' : ' Text Tyler and he\u2019ll find one.') + '</p></div>';
      this.el.innerHTML = html; return;
    }
    html += '<div class="bkp-days">' + days.map(function (k) {
      var first = slots.filter(function (s) { return dayKey(s) === k; })[0];
      return '<button type="button" class="bkp-day' + (k === self.day ? ' on' : '') + '" data-day="' + k + '">' + esc(dayLabel(first)) + '</button>';
    }).join('') + '</div>';
    html += '<div class="bkp-times">' + slots.filter(function (s) { return dayKey(s) === self.day; }).map(function (s) {
      return '<button type="button" class="bkp-time' + (self.at === s.toISOString() ? ' on' : '') + '" data-at="' + s.toISOString() + '">' + esc(s.toLocaleTimeString(undefined, timeFmt)) + '</button>';
    }).join('') + '</div>';
    if (this.at) {
      html += '<div class="bkp-form">' +
        '<div class="bkp-kinds"><button type="button" class="bkp-kind' + (this.kind === 'zoom' ? ' on' : '') + '" data-kind="zoom">Zoom</button><button type="button" class="bkp-kind' + (this.kind === 'call' ? ' on' : '') + '" data-kind="call">Phone call</button></div>' +
        (lead ? '' :
          '<div class="bkp-row"><input type="text" id="bkp-first" placeholder="First name" autocomplete="given-name" maxlength="40"><input type="text" id="bkp-biz" placeholder="Shop name" autocomplete="organization" maxlength="80"></div>' +
          '<div class="bkp-row"><input type="tel" id="bkp-phone" placeholder="Mobile number" autocomplete="tel"><input type="email" id="bkp-email" placeholder="Email" autocomplete="email"></div>' +
          '<label class="bkp-check"><input type="checkbox" id="bkp-texts" checked><span>Text me about my call, like reminders and the Zoom link. Msg and data rates may apply. Reply STOP to opt out.</span></label>' +
          '<input type="text" class="bkp-trap" id="bkp-trap" tabindex="-1" autocomplete="off" aria-hidden="true">') +
        '<div class="bkp-err" id="bkp-err"></div>' +
        '<button type="button" class="bkp-go" id="bkp-go">Book ' + esc(shortLabel(new Date(this.at))) + '</button></div>';
    }
    html += '<p class="bkp-note">Times are shown in your time zone' + (tzName() ? ' (' + esc(tzName()) + ')' : '') + '.</p></div>';
    // Keep what they typed, even when they switch days or times
    var keep = this.keep = this.keep || {};
    ['bkp-first', 'bkp-biz', 'bkp-phone', 'bkp-email'].forEach(function (id) { var i = document.getElementById(id); if (i) keep[id] = i.value; });
    var tx = document.getElementById('bkp-texts'); if (tx) keep.texts = tx.checked;
    this.el.innerHTML = html;
    Object.keys(keep).forEach(function (id) { var i = document.getElementById(id === 'texts' ? 'bkp-texts' : id); if (!i) return; if (id === 'texts') i.checked = keep.texts; else i.value = keep[id]; });
    this.el.querySelectorAll('[data-day]').forEach(function (b) { b.onclick = function () { self.day = b.getAttribute('data-day'); self.at = null; self.render(); }; });
    this.el.querySelectorAll('[data-at]').forEach(function (b) { b.onclick = function () { self.at = b.getAttribute('data-at'); self.render(); var f = self.el.querySelector('.bkp-form'); if (f) f.scrollIntoView({ block: 'nearest', behavior: window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }; });
    this.el.querySelectorAll('[data-kind]').forEach(function (b) { b.onclick = function () { self.kind = b.getAttribute('data-kind'); self.render(); }; });
    var go = document.getElementById('bkp-go'); if (go) go.onclick = function () { self.submit(); };
  };
  Box.prototype.submit = function () {
    var self = this, d = this.data, err = document.getElementById('bkp-err'), go = document.getElementById('bkp-go');
    var val = function (id) { var i = document.getElementById(id); return i ? i.value.trim() : ''; };
    var body = { at: this.at, kind: this.kind, l: CODE || undefined, test: d.test || undefined };
    if (!d.lead) {
      body.firstName = val('bkp-first'); body.business = val('bkp-biz'); body.phone = val('bkp-phone'); body.email = val('bkp-email');
      body.textsOk = !!(document.getElementById('bkp-texts') || {}).checked; body.website = val('bkp-trap');
      if (!body.firstName || !body.business || !body.phone) { err.textContent = 'Add your first name, shop name and mobile number.'; return; }
      if (!body.textsOk && !body.email) { err.textContent = 'Add your email, or check the box so we can text you the Zoom link.'; return; }
    }
    go.disabled = true; go.textContent = 'Booking\u2026'; err.textContent = '';
    fetch(API + '/book', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, j: j }; }); })
      .then(function (res) {
        if (!res.ok) {
          if (res.status === 409) return self.reload(res.j.error || 'That time was just taken. Please pick another.');
          go.disabled = false; go.textContent = 'Book ' + shortLabel(new Date(self.at)); err.textContent = res.j.error || 'Something went wrong. Please try again.'; return;
        }
        var when = new Date(res.j.at);
        var how = res.j.kind === 'call' ? 'Tyler will call you then.' : (res.j.manual ? 'Tyler will ' + (res.j.channel === 'text' ? 'text' : 'email') + ' you the Zoom link before the call.' : res.j.channel === 'text' ? 'We\u2019ll text you the Zoom link 20 minutes before.' : 'We\u2019ll email you the Zoom link 20 minutes before.');
        self.el.innerHTML = '<div class="bkp-box bkp-done"><div class="big">\u2705</div><h4>You\u2019re set for ' + esc(whenLabel(when)) + '</h4><p class="bkp-sub">' + how + ' Tyler will have your site ready.</p>' + calLinks(when, res.j.kind === 'call', how) + (d.test ? '<div class="bkp-test">Test booking saved. Check the Setter tab.</div>' : '') + '</div>';
        try { document.dispatchEvent(new CustomEvent('brechtland:booked', { detail: { at: res.j.at, kind: res.j.kind, test: !!d.test } })); } catch (e) {}
      })
      .catch(function () { go.disabled = false; go.textContent = 'Book ' + shortLabel(new Date(self.at)); err.textContent = 'Could not reach the calendar. Please try again.'; });
  };
  Box.prototype.reload = function (msg) {
    var self = this;
    return getJSON(API + '/slots?' + q()).then(function (data) {
      self.data = data; self.at = null; self.render();
      var err = document.createElement('div'); err.className = 'bkp-err'; err.textContent = msg; self.el.querySelector('.bkp-box').insertBefore(err, self.el.querySelector('.bkp-days'));
    });
  };
  function q() { return (CODE ? 'l=' + CODE + '&' : '') + (TEST ? 'test=1' : ''); }

  window.BrechtlandBooking = {
    mount: function (el, opts) {
      opts = opts || {};
      if (!el || !window.fetch) return Promise.resolve(false);
      var gate = TEST ? Promise.resolve(true) : getJSON(API + '/config', 4000).then(function (c) { return !!c.live; });
      return gate.then(function (on) {
        if (!on) return false;
        return getJSON(API + '/slots?' + q()).then(function (data) {
          injectCSS();
          var wrap = document.createElement('div');
          wrap.className = 'bkp' + (opts.theme === 'dark' ? ' dark' : '') + (opts.flat ? ' flat' : '');
          if (opts.accent) wrap.style.setProperty('--a', opts.accent);
          if (opts.font) wrap.style.setProperty('--bf', opts.font);
          if (opts.accentText) wrap.style.setProperty('--at', opts.accentText);
          el.innerHTML = ''; el.appendChild(wrap);
          new Box(wrap, opts, data).render();
          return true;
        });
      }).catch(function () { return false; });
    },
  };
})();
