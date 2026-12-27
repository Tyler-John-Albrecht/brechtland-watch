/* ═══════════════════════════════════════════════════════════════
   Brechtland booking box: one calendar for everything.
   Loaded by watch.brechtland.com and brechtland.com, so both show the
   same open times from Paula's calendar (the Setter in the CRM). Every
   booking gets Paula's confirmation, reminders and Zoom link.

   BrechtlandBooking.mount(element, { theme: 'light'|'dark', accent, accentText, compact, flat, text, look, shell })
   look 'color' = the full color look: each day has its own color and `shell`, the panel around the box, takes it.
   resolves true when the box took over the element, or false when the
   page should show its "text Tyler" message. The box takes over only when Tyler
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
  function partOf(d) { var h = d.getHours(); return h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : 'Evening'; }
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
    '.bkp-parts{display:flex;gap:4px;margin-bottom:12px;border:1px solid var(--line);border-radius:12px;padding:4px;max-width:420px}.bkp-part{flex:1 1 0;border:0;background:none;color:var(--mute);border-radius:9px;min-height:44px;padding:8px 6px;font:inherit;font-size:14.5px;font-weight:600;cursor:pointer}.bkp-part.on{background:var(--soft);color:var(--fg);box-shadow:inset 0 0 0 1px var(--line)}' +
    '.bkp-times{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px}' +
    '.bkp-form{margin-top:16px;display:grid;gap:10px}' +
    '.bkp-form input[type=text],.bkp-form input[type=tel],.bkp-form input[type=email]{width:100%;border:1px solid var(--line);background:var(--soft);color:var(--fg);border-radius:10px;padding:11px 12px;font:inherit}' +
    '.bkp-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:520px){.bkp-row{grid-template-columns:1fr}}' +
    '.bkp-check{display:flex;gap:11px;align-items:flex-start;font-size:14px;line-height:1.4;color:var(--mute);padding:7px 0;min-height:46px;cursor:pointer}.bkp-check b{color:var(--fg);font-weight:700}.bkp-check input{flex:0 0 auto;width:22px;height:22px;margin:0;accent-color:var(--a)}' +
    '.bkp-legal{margin:0;font-size:12.5px;line-height:1.5;color:var(--mute)}.bkp-legal a{color:var(--fg);text-decoration:underline;text-underline-offset:2px;padding:6px 0;margin-right:8px;white-space:nowrap}' +
    '.bkp-kinds{display:flex;gap:8px}' +
    '.bkp-go{border:0;background:var(--a);color:var(--at,#fff);font:inherit;font-weight:800;border-radius:12px;padding:15px 16px;cursor:pointer;width:100%}.bkp-go:disabled{opacity:.6;cursor:default}' +
    '.bkp-err{color:#dc2626;font-size:13.5px;min-height:1em}' +
    '.bkp-note{color:var(--mute);font-size:12px;margin-top:10px}' +
    '.bkp-trap{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}' +
    '.bkp-cal{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:16px}.bkp-cal a{border:1px solid var(--line);background:var(--soft);color:var(--fg);border-radius:10px;padding:11px 15px;min-height:46px;font-size:15px;font-weight:600;text-decoration:none}' +
    '.bkp-sf{margin-top:22px;padding-top:20px;border-top:1px solid var(--line);text-align:left;display:grid;gap:16px}.bkp-sf h4{font-size:19px;line-height:1.25;margin:0;outline:0}.bkp-sf>.bkp-sub{margin:-10px 0 0;font-size:14.5px}' +
    '.bkp-sf fieldset{border:0;margin:0;padding:0;min-width:0}.bkp-sf legend,.bkp-f span{display:block;padding:0;font-size:14.5px;font-weight:700;margin-bottom:8px}.bkp-f span{margin-bottom:6px}.bkp-f i{font-style:normal;font-weight:400;color:var(--mute)}' +
    '.bkp-sites{display:flex;gap:10px;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x proximity;padding:3px 3px 8px;margin:0 -3px}' +
    '.bkp-site{position:relative;flex:0 0 168px;scroll-snap-align:start;border-radius:12px;border:1px solid var(--line);background:var(--soft);cursor:pointer;overflow:hidden;font-size:14px;font-weight:600}.bkp-site img{display:block;width:100%;height:auto;aspect-ratio:8/5;object-fit:cover}.bkp-site span{display:block;padding:9px 11px}' +
    '.bkp-any{display:flex;flex-direction:column;justify-content:center;padding:0 11px}.bkp-any span{padding:2px 0 0;font-weight:400;color:var(--mute)}' +
    '.bkp-site input,.bkp-svc input{position:absolute;opacity:0;width:1px;height:1px}.bkp-site:has(:checked){border-color:var(--a);box-shadow:0 0 0 2px var(--a)}.bkp-site:has(:focus-visible),.bkp-svc input:focus-visible+span{outline:2px solid var(--fg);outline-offset:2px}' +
    '.bkp-open{display:inline-block;color:var(--fg);font-size:14px;font-weight:600;padding:12px 0;text-decoration:underline;text-underline-offset:3px}.bkp.dark .bkp-sf .bkp-err{color:#ff8a80}.bkp-open[hidden]{display:none}' +
    '.bkp-svcs{display:flex;flex-wrap:wrap;gap:8px}.bkp-svc{position:relative;cursor:pointer}.bkp-svc span{display:flex;align-items:center;min-height:44px;border:1px solid var(--line);background:var(--soft);border-radius:10px;padding:8px 13px;font-size:14.5px;font-weight:600}.bkp-svc input:checked+span{border-color:var(--a);background:var(--a);color:var(--at,#fff)}' +
    '.bkp-f{display:block;min-width:0}.bkp-f input{width:100%;border:1px solid var(--line);background:var(--soft);color:var(--fg);border-radius:10px;padding:11px 12px;font:inherit}' +
    '.bkp-done{text-align:center;padding:14px 4px}.bkp-done .big{font-size:34px}.bkp-done h4{font-size:19px;margin:6px 0}';

  // The full color look: each day is a color, and the panel around the box turns that color
  CSS += '@property --pa{syntax:"<color>";inherits:true;initial-value:#C4122E}@property --pb{syntax:"<color>";inherits:true;initial-value:#4A1FC0}' +
    '.bkp-shell{--pa:#C4122E;--pb:#4A1FC0;background:linear-gradient(200deg,var(--pa),var(--pb));transition:--pa .5s cubic-bezier(.23,1,.32,1),--pb .5s cubic-bezier(.23,1,.32,1)}' +
    '.bkp-shell[data-tone="1"]{--pa:#1546B8;--pb:#0A5464}.bkp-shell[data-tone="2"]{--pa:#6A22D8;--pb:#B5126B}.bkp-shell[data-tone="3"]{--pa:#B53C06;--pb:#7A1236}' +
    '.bkp.color{--bg:transparent;--fg:#fff;--mute:rgba(255,255,255,.9);--line:rgba(255,255,255,.42);--soft:rgba(255,255,255,.13);--a:#fff;--at:#0A1220;font-size:17px}' +
    '.bkp.color :is(.bkp-sub,.bkp-part,.bkp-check,.bkp-note,.bkp-legal,.bkp-err,.bkp-test){font-size:16px}' +
    '.bkp.color .bkp-box{padding:0}' +
    '.bkp.color .bkp-days{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0;margin:0 0 20px;padding:0 9px;overflow:visible}' +
    '.bkp.color .bkp-day{--p:#C4122E;--q:#7A1A8C;position:relative;isolation:isolate;min-width:0;min-height:86px;padding:8px 2px;border:0;border-radius:0;background:none;color:#fff;font-size:15px;font-weight:600;line-height:1.15;text-align:center;touch-action:manipulation}' +
    '.bkp.color .bkp-day::before{content:"";position:absolute;z-index:-1;inset:0 2px;border-radius:9px;background:linear-gradient(200deg,var(--p),var(--q));box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.55);transform:skewX(-8deg);transition:transform .16s cubic-bezier(.23,1,.32,1)}' +
    '.bkp.color .bkp-day:nth-child(2){--p:#1546B8;--q:#0A5464}.bkp.color .bkp-day:nth-child(3){--p:#6A22D8;--q:#B5126B}.bkp.color .bkp-day:nth-child(4){--p:#B53C06;--q:#7A1236}' +
    '.bkp.color .bkp-day b{display:block;margin-bottom:5px;font-weight:800;font-size:clamp(15px,4.7vw,30px);line-height:1;letter-spacing:-.03em;text-transform:uppercase}' +
    '.bkp.color .bkp-day.on{color:#0A1220;background:none}.bkp.color .bkp-day.on::before{background:#fff;box-shadow:none}' +
    '.bkp.color .bkp-parts{max-width:none;border:0;background:rgba(5,8,15,.28);border-radius:11px;margin-bottom:14px}.bkp.color .bkp-part{font-weight:700;color:#fff}.bkp.color .bkp-part.on{background:#fff;color:#0A1220;box-shadow:none}' +
    '.bkp.color .bkp-times{grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:9px}' +
    '.bkp.color .bkp-time{min-height:60px;padding:8px 4px;border:0;border-radius:9px;background:rgba(255,255,255,.17);color:#fff;font-weight:800;font-size:19px;letter-spacing:-.02em;font-variant-numeric:tabular-nums;touch-action:manipulation;transition:transform .16s cubic-bezier(.23,1,.32,1),background-color .16s}' +
    '.bkp.color .bkp-time.on{background:#fff;color:#0A1220}' +
    '.bkp.color .bkp-kind{flex:1;min-height:54px;font-size:17px;font-weight:700;border-radius:9px}' +
    '.bkp.color .bkp-form{margin-top:22px;gap:12px}.bkp.color .bkp-form input[type=text]:not(.bkp-trap),.bkp.color .bkp-form input[type=tel],.bkp.color .bkp-form input[type=email],.bkp.color .bkp-f input{min-height:56px;border-radius:9px;font-size:17px;background:rgba(5,8,15,.24)}' +
    '.bkp.color input::placeholder{color:rgba(255,255,255,.82);opacity:1}' +
    '.bkp.color .bkp-go{min-height:62px;border-radius:9px;font-size:19px;transition:transform .16s cubic-bezier(.23,1,.32,1)}' +
    '.bkp.color .bkp-day:active::before{transform:skewX(-8deg) scale(.96)}.bkp.color :is(.bkp-time,.bkp-kind,.bkp-go):active{transform:scale(.97)}' +
    '.bkp.color :is(button,input,a):focus-visible{outline:3px solid #fff;outline-offset:2px}' +
    '.bkp.color .bkp-err,.bkp.dark.color .bkp-sf .bkp-err{color:#FFE3A6;font-weight:700}' +
    '.bkp.color :is(.bkp-svc span,.bkp-cal a){font-size:16px}.bkp.color .bkp-cal a{background:#fff;color:#0A1220;border:0;font-weight:700}' +
    '.bkp.color .bkp-done h4{font-weight:800;font-size:clamp(28px,7vw,42px);line-height:1.02;letter-spacing:-.022em;text-transform:uppercase;text-wrap:balance;margin:16px 0 12px}.bkp.color .bkp-sf h4{font-weight:800;font-size:clamp(24px,6vw,32px);line-height:1.05;letter-spacing:-.02em;text-transform:uppercase;text-wrap:balance}.bkp.color .bkp-sf>.bkp-sub{margin:-6px 0 0}' +
    '.bkp.color .bkp-done .big{width:64px;height:64px;margin:0 auto;border-radius:50%;font-size:0;background:#fff url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%230A1220\' stroke-width=\'3\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3E%3Cpath d=\'M6 12.5l4 4 8-9\'/%3E%3C/svg%3E") center/40px no-repeat}' +
    '@media (min-width:641px){.bkp.color .bkp-day{min-height:98px;font-size:17px}.bkp.color .bkp-times{grid-template-columns:repeat(auto-fill,minmax(128px,1fr))}.bkp.color .bkp-time{font-size:21px;min-height:64px}}' +
    '@media (hover:hover) and (pointer:fine){.bkp.color .bkp-time:not(.on):hover{background:rgba(255,255,255,.32)}.bkp.color .bkp-day:not(.on):hover::before{box-shadow:inset 0 0 0 2.5px #fff}}' +
    '@media (prefers-reduced-motion:no-preference){.bkp.color .fresh .bkp-time{animation:bkpin .34s cubic-bezier(.23,1,.32,1) both;animation-delay:calc(var(--i)*18ms)}@keyframes bkpin{from{opacity:0;transform:translateY(12px)}}}' +
    '@media (prefers-reduced-motion:reduce){.bkp-shell{transition:none}}';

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
    this.el = el; this.opts = opts; this.data = data; this.day = null; this.part = null; this.at = null; this.kind = 'zoom';
  }
  Box.prototype.render = function () {
    var d = this.data, self = this;
    var slots = d.slots.map(function (s) { return new Date(s.at); });
    var days = []; slots.forEach(function (s) { var k = dayKey(s); if (days.indexOf(k) < 0) days.push(k); });
    if (!this.day || days.indexOf(this.day) < 0) this.day = days[0];
    var color = this.opts.look === 'color', fresh = color && !this.at && this.shown !== this.day + this.part;
    if (color && this.opts.shell) this.opts.shell.setAttribute('data-tone', Math.max(0, days.indexOf(this.day)) % 4);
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
      return '<button type="button" class="bkp-day' + (k === self.day ? ' on' : '') + '" data-day="' + k + '">' + (color ? '<b>' + esc(dayKey(first) === dayKey(new Date()) ? 'Today' : first.toLocaleDateString(undefined, { weekday: 'short' })) + '</b>' + esc(first.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })) : esc(dayLabel(first))) + '</button>';
    }).join('') + '</div>';
    // Times open every 15 minutes, so a full day is split into morning, afternoon and evening
    var list = slots.filter(function (s) { return dayKey(s) === self.day; }), parts = [];
    list.forEach(function (s) { var p = partOf(s); if (parts.indexOf(p) < 0) parts.push(p); });
    if (list.length > 12 && parts.length > 1) {
      if (parts.indexOf(this.part) < 0) this.part = parts[0];
      html += '<div class="bkp-parts" role="group" aria-label="Time of day">' + parts.map(function (p) { return '<button type="button" class="bkp-part' + (p === self.part ? ' on' : '') + '" aria-pressed="' + (p === self.part) + '" data-part="' + p + '">' + p + '</button>'; }).join('') + '</div>';
      list = list.filter(function (s) { return partOf(s) === self.part; });
    }
    this.shown = this.day + this.part;
    html += '<div class="bkp-times' + (fresh ? ' fresh' : '') + '">' + list.map(function (s, i) {
      return '<button type="button" class="bkp-time' + (self.at === s.toISOString() ? ' on' : '') + '" data-at="' + s.toISOString() + '"' + (fresh ? ' style="--i:' + i + '"' : '') + '>' + esc(s.toLocaleTimeString(undefined, timeFmt)) + '</button>';
    }).join('') + '</div>';
    if (this.at) {
      html += '<div class="bkp-form">' +
        '<div class="bkp-kinds"><button type="button" class="bkp-kind' + (this.kind === 'zoom' ? ' on' : '') + '" data-kind="zoom">Zoom</button><button type="button" class="bkp-kind' + (this.kind === 'call' ? ' on' : '') + '" data-kind="call">Phone call</button></div>' +
        (lead ? '' :
          '<div class="bkp-row"><input type="text" id="bkp-first" placeholder="First name" autocomplete="given-name" maxlength="40"><input type="text" id="bkp-biz" placeholder="Shop name" autocomplete="organization" maxlength="80"></div>' +
          '<div class="bkp-row"><input type="tel" id="bkp-phone" placeholder="Mobile number" autocomplete="tel"><input type="email" id="bkp-email" placeholder="Email" autocomplete="email"></div>' +
          // Phone carriers require both boxes to start empty and stay optional. Do not pre-check them.
          '<label class="bkp-check"><input type="checkbox" id="bkp-texts"><span><b>Text me about my call.</b> By checking this box, I agree to get automated texts from Brechtland about my booking, like reminders and my Zoom link.</span></label>' +
          '<label class="bkp-check"><input type="checkbox" id="bkp-follow"><span><b>Text me follow ups about my website.</b> By checking this box, I agree to get recurring automated marketing texts from Brechtland.</span></label>' +
          '<p class="bkp-legal">Both boxes are optional and not a condition of buying anything. Message frequency varies. Message and data rates may apply. Reply STOP to opt out, HELP for help. <a href="https://brechtland.com/sms-terms" target="_blank" rel="noopener">SMS Terms</a> <a href="https://brechtland.com/privacy-policy" target="_blank" rel="noopener">Privacy Policy</a></p>' +
          '<input type="text" class="bkp-trap" id="bkp-trap" tabindex="-1" autocomplete="off" aria-hidden="true">') +
        '<div class="bkp-err" id="bkp-err"></div>' +
        '<button type="button" class="bkp-go" id="bkp-go">Book ' + esc(shortLabel(new Date(this.at))) + '</button></div>';
    }
    html += '<p class="bkp-note">Times are shown in your time zone' + (tzName() ? ' (' + esc(tzName()) + ')' : '') + '.</p></div>';
    // Keep what they typed, even when they switch days or times
    var keep = this.keep = this.keep || {};
    ['bkp-first', 'bkp-biz', 'bkp-phone', 'bkp-email'].forEach(function (id) { var i = document.getElementById(id); if (i) keep[id] = i.value; });
    var tx = document.getElementById('bkp-texts'); if (tx) keep.texts = tx.checked;
    var fx = document.getElementById('bkp-follow'); if (fx) keep.follow = fx.checked;
    this.el.innerHTML = html;
    Object.keys(keep).forEach(function (id) { var box = id === 'texts' || id === 'follow', i = document.getElementById(box ? 'bkp-' + id : id); if (!i) return; if (box) i.checked = keep[id]; else i.value = keep[id]; });
    this.el.querySelectorAll('[data-day]').forEach(function (b) { b.onclick = function () { self.day = b.getAttribute('data-day'); self.part = null; self.at = null; self.render(); }; });
    this.el.querySelectorAll('[data-part]').forEach(function (b) { b.onclick = function () { self.part = b.getAttribute('data-part'); self.at = null; self.render(); var n = self.el.querySelector('[data-part].on'); if (n) n.focus({ preventScroll: true }); }; });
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
      body.textsOk = !!(document.getElementById('bkp-texts') || {}).checked; body.followTextsOk = !!(document.getElementById('bkp-follow') || {}).checked; body.website = val('bkp-trap');
      if (!body.firstName || !body.business || !body.phone) { err.textContent = 'Add your first name, shop name and mobile number.'; return; }
      if (!body.textsOk && !body.email) { err.textContent = 'Add your email so we can send your confirmation, or check the first box to get it by text.'; return; }
    }
    go.disabled = true; go.textContent = 'Booking\u2026'; err.textContent = '';
    fetch(API + '/book', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, j: j }; }); })
      .then(function (res) {
        if (!res.ok) {
          if (res.status === 409) return self.reload(res.j.error || 'That time was just taken. Please pick another.');
          go.disabled = false; go.textContent = 'Book ' + shortLabel(new Date(self.at)); err.textContent = res.j.error || 'Something went wrong. Please try again.'; return;
        }
        var when = new Date(res.j.at), df = res.j.draft;
        var how = res.j.kind === 'call' ? 'Tyler will call you then.' : (res.j.manual ? 'Tyler will ' + (res.j.channel === 'text' ? 'text' : 'email') + ' you the Zoom link before the call.' : res.j.channel === 'text' ? 'We\u2019ll text you the Zoom link 20 minutes before.' : 'We\u2019ll email you the Zoom link 20 minutes before.');
        self.el.innerHTML = '<div class="bkp-box bkp-done"><div class="big">\u2705</div><h4>You\u2019re set for ' + esc(whenLabel(when)) + '</h4><p class="bkp-sub">' + how + ' ' + (df && df.done && df.ready ? 'Tyler will have a draft of your site ready.' : 'Tyler will go over your new site with you.') + '</p>' + calLinks(when, res.j.kind === 'call', how) + (d.test ? '<div class="bkp-test">Test booking saved. Check the Setter tab.</div>' : '') + '</div>';
        if (df && df.code && !df.done) siteForm(self.el.querySelector('.bkp-box'), df);
        if (self.opts.look === 'color') self.el.scrollIntoView({ block: 'start' });
        try { document.dispatchEvent(new CustomEvent('brechtland:booked', { detail: { at: res.j.at, kind: res.j.kind, test: !!d.test } })); } catch (e) {}
      })
      .catch(function () { go.disabled = false; go.textContent = 'Book ' + shortLabel(new Date(self.at)); err.textContent = 'Could not reach the calendar. Please try again.'; });
  };
  // The one minute form right after they book: their words on a demo site, ready for the call.
  // Its answers go on their lead in the CRM. A draft is only promised when the call is a day or more away.
  var SITES = [['forty', 'Forty Hour'], ['signature', 'Signature'], ['stateline', 'Stateline'], ['velocity', 'Velocity'], ['hanami', 'Hanami'], ['apex', 'Apex'], ['meridian', 'Meridian'], ['fast-exotic', 'Fast Exotic'], ['evergreen', 'Evergreen'], ['lakeshore', 'Lakeshore'], ['spot-on', 'Spot On']];
  var SERVICES = ['Full detail', 'Interior detail', 'Paint correction', 'Ceramic coating', 'Paint protection film', 'Window tint', 'Wraps', 'Restoration', 'Paint and body', 'Boats and RVs'];
  var DEMOS = 'https://portfolio.brechtland.com/';
  function siteForm(box, df) {
    var f = document.createElement('form'); f.className = 'bkp-sf'; f.noValidate = true;
    var field = function (id, label, ph, extra) { return '<label class="bkp-f" for="bkp-' + id + '"><span>' + label + '</span><input type="text" id="bkp-' + id + '" placeholder="' + ph + '" ' + (extra || '') + '></label>'; };
    f.innerHTML = (df.page ? '' : '<h4>' + (df.ready ? 'Want your site ready for the call?' : 'One minute, so the call is about your shop') + '</h4>') +
      '<p class="bkp-sub">' + (df.ready ? 'Fill this out and Tyler will have a draft of your site ready for the call. It takes about a minute.' : df.page && !df.booked ? 'Tyler will use this to show you your shop on the site you pick. It takes about a minute.' : 'Your call is soon, so Tyler will use this to go over your site with you.') + (df.done ? ' <b>We already have your answers.</b> Send it again only if something changed.' : '') + '</p>' +
      '<fieldset><legend>Which site do you like best?</legend><div class="bkp-sites">' + SITES.map(function (s) {
        return '<label class="bkp-site"><input type="radio" name="bkp-site" value="' + s[0] + '"><img src="' + DEMOS + 'reel/' + s[0] + '-d.webp" width="1200" height="750" loading="lazy" alt=""><span>' + s[1] + '</span></label>';
      }).join('') + '<label class="bkp-site bkp-any"><input type="radio" name="bkp-site" value="any"><b>Not sure?</b><span>Let Tyler pick</span></label></div><a class="bkp-open" target="_blank" rel="noopener" hidden></a></fieldset>' +
      '<fieldset><legend>What do you do?</legend><div class="bkp-svcs">' + SERVICES.map(function (s) { return '<label class="bkp-svc"><input type="checkbox" name="bkp-svc" value="' + s + '"><span>' + s + '</span></label>'; }).join('') + '</div></fieldset>' +
      '<div class="bkp-row">' + field('wants', 'Which job do you want more of?', 'Ceramic coating', 'maxlength="120"') + field('price', 'What does it start at?', '$899', 'maxlength="40"') + '</div>' +
      '<div class="bkp-row">' + field('city', 'City or area you serve', 'Tampa and Brandon', 'maxlength="120"') + field('hours', 'Hours <i>optional</i>', 'Mon to Sat, 8 to 6', 'maxlength="160"') + '</div>' +
      '<div class="bkp-row">' + field('google', 'Google reviews link <i>optional</i>', 'Paste the link', 'maxlength="400" autocapitalize="none"') + field('social', 'Facebook or Instagram <i>optional</i>', '@yourshop', 'maxlength="200" autocapitalize="none"') + '</div>' +
      '<input type="text" class="bkp-trap" id="bkp-trap2" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<div class="bkp-err" role="alert"></div><button type="submit" class="bkp-go">Send it to Tyler</button>';
    box.appendChild(f);
    var err = f.querySelector('.bkp-err'), go = f.querySelector('.bkp-go'), open = f.querySelector('.bkp-open');
    var v = function (id) { return document.getElementById('bkp-' + id).value.trim(); };
    f.querySelectorAll('[name=bkp-site]').forEach(function (r) { r.onchange = function () {
      open.hidden = r.value === 'any'; if (open.hidden) return;
      open.href = DEMOS + r.value + '/'; open.textContent = 'Open the ' + r.parentNode.querySelector('span').textContent + ' site';
    }; });
    f.oninput = function () { err.textContent = ''; };
    f.onsubmit = function (e) {
      e.preventDefault();
      var site = f.querySelector('[name=bkp-site]:checked'), svcs = [].map.call(f.querySelectorAll('[name=bkp-svc]:checked'), function (c) { return c.value; });
      err.textContent = !site ? 'Pick the site you like best, or let Tyler pick.' : !svcs.length && !v('wants') ? 'Tap at least one service.' : !v('city') ? 'Add the city or area you serve.' : '';
      if (err.textContent) return;
      go.disabled = true; go.textContent = 'Sending\u2026';
      fetch(API + '/draft', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: df.code, site: site.value, services: svcs, wants: v('wants'), price: v('price'), city: v('city'), hours: v('hours'), google: v('google'), social: v('social'), website: v('trap2') }) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw { say: j.error }; return j; }); })
        .then(function (j) {
          f.innerHTML = '<h4 tabindex="-1">Got it, thank you</h4><p class="bkp-sub">' + (j.ready ? 'Tyler will have a draft of your site ready for the call.' : 'Tyler will use this to go over your site with you.') + ' Have a few good photos of your own work? Keep them handy.</p>' + (df.page && !df.booked ? '<div class="bkp-cal" style="justify-content:flex-start"><a href="https://portfolio.brechtland.com/#book">Pick a time to see it</a></div>' : '');
          var h = f.querySelector('h4'); h.focus({ preventScroll: true }); h.scrollIntoView({ block: 'center' });
        })
        .catch(function (x) { go.disabled = false; go.textContent = 'Send it to Tyler'; err.textContent = (x && x.say) || 'That did not send. Please try again.'; });
    };
  }
  Box.prototype.reload = function (msg) {
    var self = this;
    return getJSON(API + '/slots?' + q()).then(function (data) {
      self.data = data; self.at = null; self.render();
      var err = document.createElement('div'); err.className = 'bkp-err'; err.textContent = msg; self.el.querySelector('.bkp-box').insertBefore(err, self.el.querySelector('.bkp-days'));
    });
  };
  function q() { return (CODE ? 'l=' + CODE + '&' : '') + (TEST ? 'test=1' : ''); }

  window.BrechtlandBooking = {
    // The same form on its own page, from a link Tyler texts (brechtland.com/your-site/?c=code)
    form: function (el, code, opts) {
      opts = opts || {};
      return getJSON(API + '/draft?code=' + encodeURIComponent(code), 10000).then(function (d) {
        injectCSS();
        el.className = 'bkp bkp-page' + (opts.theme === 'dark' ? ' dark' : '');
        if (opts.accent) el.style.setProperty('--a', opts.accent);
        if (opts.font) el.style.setProperty('--bf', opts.font);
        if (opts.accentText) el.style.setProperty('--at', opts.accentText);
        el.innerHTML = ''; siteForm(el, { code: code, ready: d.ready, booked: d.booked, done: d.done, page: true });
        return true;
      }).catch(function () { return false; });
    },
    mount: function (el, opts) {
      opts = opts || {};
      if (!el || !window.fetch) return Promise.resolve(false);
      var gate = TEST ? Promise.resolve(true) : getJSON(API + '/config', 4000).then(function (c) { return !!c.live; });
      return gate.then(function (on) {
        if (!on) return false;
        return getJSON(API + '/slots?' + q()).then(function (data) {
          injectCSS();
          var wrap = document.createElement('div');
          wrap.className = 'bkp' + (opts.theme === 'dark' ? ' dark' : '') + (opts.flat ? ' flat' : '') + (opts.look === 'color' ? ' color' : '');
          if (opts.look === 'color' && opts.shell) opts.shell.classList.add('bkp-shell');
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
