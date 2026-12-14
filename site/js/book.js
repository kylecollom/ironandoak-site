/* Iron & Oak demo: the online booking flow (service, barber, time, details, confirmation). */
(function () {
  var D = window.IO_DATA, IO = window.IO, root = document.getElementById('booker');
  if (!root) return;
  var live = document.documentElement.hasAttribute('data-live');
  var S = { svc: null, addons: [], barber: null, date: null, time: null, assigned: null, step: 1 };

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function svc() { for (var i = 0; i < D.services.length; i++) if (D.services[i].id === S.svc) return D.services[i]; }
  function addon(id) { for (var i = 0; i < D.addons.length; i++) if (D.addons[i].id === id) return D.addons[i]; }
  function dur() { var s = svc(); return s ? s.mins + S.addons.reduce(function (a, id) { return a + addon(id).mins; }, 0) : 45; }
  function total() { var s = svc(); return s ? s.price + S.addons.reduce(function (a, id) { return a + addon(id).price; }, 0) : 0; }
  function q(sel) { return root.querySelector(sel); }
  function barberName(id) { return id === 'any' ? 'First available' : IO.barber(id).name; }

  // Preselect from the link (book.html#svc=fade&b=dez&d=2026-12-15&t=14:30)
  (location.hash.slice(1) || '').split('&').forEach(function (kv) {
    var p = kv.split('='), v = decodeURIComponent(p[1] || '');
    if (p[0] === 'svc' && D.services.some(function (s) { return s.id === v; })) S.svc = v;
    if (p[0] === 'b' && (v === 'any' || IO.barber(v))) S.barber = v;
    if (p[0] === 'd' && /^\d{4}-\d\d-\d\d$/.test(v)) S.date = v;
    if (p[0] === 't' && /^\d\d:\d\d$/.test(v)) S.time = IO.toMin(v);
  });

  // who can take a start time (for "first available", the first barber free then)
  function whoAt(dateStr, m) {
    var d = IO.parseYmd(dateStr), ids = S.barber === 'any' ? D.barbers.map(function (b) { return b.id; }) : [S.barber];
    for (var i = 0; i < ids.length; i++) if (IO.openTimes(ids[i], d, dur()).indexOf(m) > -1) return ids[i];
    return null;
  }
  function timesOn(dateStr) {
    var d = IO.parseYmd(dateStr), ids = S.barber === 'any' ? D.barbers.map(function (b) { return b.id; }) : [S.barber], set = {};
    ids.forEach(function (id) { IO.openTimes(id, d, dur()).forEach(function (m) { set[m] = 1; }); });
    return Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
  }
  function validateTime() {
    if (S.date && S.time != null && S.barber) { S.assigned = whoAt(S.date, S.time); if (!S.assigned) S.time = null; }
    else S.assigned = null;
  }
  function firstOpenStep() {
    if (!S.svc) return 1;
    if (!S.barber) return 2;
    validateTime();
    if (!S.date || S.time == null) return 3;
    return 4;
  }

  // ---------- step bodies ----------
  function renderService() {
    var groups = [];
    D.services.forEach(function (s) { if (groups.indexOf(s.group) < 0) groups.push(s.group); });
    var html = groups.map(function (g) {
      return '<div class="opt-group"><h3>' + g + '</h3><div class="opts">' + D.services.filter(function (s) { return s.group === g; }).map(function (s) {
        return '<button type="button" class="opt" data-svc="' + s.id + '" aria-pressed="' + (S.svc === s.id) + '"><b>' + esc(s.name) + '</b><span class="price">$' + s.price + '</span><small>' + s.mins + ' min \u00b7 ' + esc(s.desc) + '</small></button>';
      }).join('') + '</div></div>';
    }).join('');
    html += '<div class="opt-group"><h3>Add-ons</h3><div class="addon-opts">' + D.addons.map(function (a) {
      return '<button type="button" class="chip" data-addon="' + a.id + '" aria-pressed="' + (S.addons.indexOf(a.id) > -1) + '">' + esc(a.name) + ' <span class="price">+$' + a.price + '</span></button>';
    }).join('') + '</div></div>';
    html += '<button type="button" class="btn btn-dark continue" data-next ' + (S.svc ? '' : 'disabled') + '>Continue</button>';
    q('[data-body="1"]').innerHTML = html;
  }
  function renderBarber() {
    var opts = [{ id: 'any', name: 'First available', spec: 'The soonest open chair with any barber' }].concat(D.barbers);
    q('[data-body="2"]').innerHTML = '<div class="opts barber-opts">' + opts.map(function (b) {
      var n = b.id === 'any' ? null : IO.nextOpen(b.id, dur(), null, 1);
      var next = b.id === 'any' ? '' : (n ? 'Next open: ' + IO.dayLabel(n.date) + ', ' + IO.fmtTime(n.times[0]) : 'Booked up');
      return '<button type="button" class="opt" data-barber="' + b.id + '" aria-pressed="' + (S.barber === b.id) + '"><b>' + esc(b.name) + '</b><small>' + esc(b.spec) + (next ? '<br>' + next : '') + '</small></button>';
    }).join('') + '</div>';
  }
  function renderTime() {
    var start = new Date(); start.setHours(0, 0, 0, 0);
    var days = [], firstOpen = null;
    for (var i = 0; i < 21; i++) {
      var d = new Date(start); d.setDate(start.getDate() + i);
      var ds = IO.ymd(d), n = IO.hoursFor(d) ? timesOn(ds).length : 0;
      if (n && !firstOpen) firstOpen = ds;
      days.push({ d: d, ds: ds, n: n, closed: !IO.hoursFor(d) });
    }
    if (!S.date || !days.some(function (x) { return x.ds === S.date && x.n; })) S.date = firstOpen;
    var strip = '<div class="datestrip" role="group" aria-label="Choose a day">' + days.map(function (x) {
      var sub = x.closed ? 'Closed' : x.n ? x.n + ' open' : 'Full';
      return '<button type="button" class="day" data-date="' + x.ds + '" aria-pressed="' + (S.date === x.ds) + '"' + (x.n ? '' : ' disabled') + '><span>' + IO.DAYS[x.d.getDay()].slice(0, 3) + '</span><b>' + x.d.getDate() + '</b><em>' + sub + '</em></button>';
    }).join('') + '</div>';
    var times = '<div class="empty">No openings in the next three weeks. Call ' + D.phone + ' and we will find you a chair.</div>';
    if (S.date) {
      var ts = timesOn(S.date), parts = [['Morning', 0, 720], ['Afternoon', 720, 1020], ['Evening', 1020, 1440]];
      times = '<p class="when-day">' + IO.dayLabel(IO.parseYmd(S.date), true) + ' with ' + (S.barber === 'any' ? 'the first available barber' : esc(barberName(S.barber))) + ' \u00b7 ' + dur() + ' minutes</p>' +
        parts.map(function (p) {
          var list = ts.filter(function (m) { return m >= p[1] && m < p[2]; });
          if (!list.length) return '';
          return '<div><h3>' + p[0] + '</h3><div class="time-grid">' + list.map(function (m) {
            return '<button type="button" class="slot" data-time="' + m + '" aria-pressed="' + (S.time === m) + '">' + IO.fmtTime(m) + '</button>';
          }).join('') + '</div></div>';
        }).join('');
    }
    q('[data-body="3"]').innerHTML = strip + '<div class="times">' + times + '</div>';
    var cur = q('.day[aria-pressed="true"]');
    if (cur) { var ds = q('.datestrip'); ds.scrollLeft = Math.max(0, cur.offsetLeft - ds.offsetLeft - 8); }
  }

  // ---------- summary + step states ----------
  function whenText() {
    if (!S.date || S.time == null) return null;
    return IO.dayLabel(IO.parseYmd(S.date), true) + ' at ' + IO.fmtTime(S.time);
  }
  function renderSummary() {
    var s = svc(), rows = [
      ['Service', s ? s.name + ' \u00b7 ' + dur() + ' min' : null],
      ['Add-ons', S.addons.length ? S.addons.map(function (id) { return addon(id).name; }).join(', ') : (s ? 'None' : null)],
      ['Barber', S.barber ? (S.barber === 'any' && S.assigned ? IO.barber(S.assigned).name + ' (first available)' : barberName(S.barber)) : null],
      ['When', whenText()]
    ];
    q('[data-summary]').innerHTML = rows.map(function (r) {
      return '<div><dt>' + r[0] + '</dt><dd' + (r[1] ? '' : ' class="muted"') + '>' + esc(r[1] || 'Not chosen yet') + '</dd></div>';
    }).join('');
    q('[data-total]').textContent = '$' + total();
    q('[data-sum="1"]').textContent = s ? s.name + (S.addons.length ? ' + ' + S.addons.length + ' add-on' + (S.addons.length > 1 ? 's' : '') : '') : '';
    q('[data-sum="2"]').textContent = S.barber ? barberName(S.barber) : '';
    q('[data-sum="3"]').textContent = whenText() || '';
    var bar = document.querySelector('[data-mbar]');
    if (bar) {
      bar.hidden = !s || !root.querySelector('.steps-col') || q('.steps-col').hidden;
      if (s) { bar.querySelector('[data-mbar-what]').textContent = s.name + ' \u00b7 ' + dur() + ' min'; bar.querySelector('[data-mbar-total]').textContent = '$' + total(); bar.querySelector('[data-mbar-go]').textContent = S.step === 4 ? 'Finish' : 'Continue'; }
    }
  }
  function setStep(n, scroll) {
    S.step = n;
    var done = firstOpenStep();
    root.querySelectorAll('.step').forEach(function (el) {
      var k = +el.getAttribute('data-step');
      el.classList.toggle('is-active', k === n);
      el.classList.toggle('is-done', k !== n && k < done);
      el.classList.toggle('is-locked', k !== n && k > done);
    });
    if (n === 1) renderService();
    if (n === 2) renderBarber();
    if (n === 3) renderTime();
    renderSummary();
    if (scroll) {
      var el = q('[data-step="' + n + '"]'), top = el.getBoundingClientRect().top + window.scrollY - 100;
      if (Math.abs(el.getBoundingClientRect().top - 100) > 60) window.scrollTo({ top: top, behavior: IO.reduce ? 'auto' : 'smooth' });
    }
    if (n === 4) { var f = q('input[name="name"]'); if (f && scroll) setTimeout(function () { f.focus({ preventScroll: true }); }, 350); }
  }
  function advance() { setStep(firstOpenStep(), true); }

  root.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || !root.contains(b)) return;
    if (b.hasAttribute('data-svc')) {
      S.svc = b.getAttribute('data-svc'); validateTime(); renderService(); renderSummary();
    } else if (b.hasAttribute('data-addon')) {
      var id = b.getAttribute('data-addon'), i = S.addons.indexOf(id);
      if (i > -1) S.addons.splice(i, 1); else S.addons.push(id);
      validateTime(); renderService(); renderSummary();
    } else if (b.hasAttribute('data-next')) {
      advance();
    } else if (b.hasAttribute('data-barber')) {
      S.barber = b.getAttribute('data-barber'); validateTime(); advance();
    } else if (b.hasAttribute('data-date')) {
      S.date = b.getAttribute('data-date'); S.time = null; S.assigned = null; renderTime(); renderSummary();
    } else if (b.hasAttribute('data-time')) {
      S.time = +b.getAttribute('data-time'); validateTime(); advance();
    } else if (b.hasAttribute('data-edit')) {
      setStep(+b.getAttribute('data-edit'), true);
    }
  });
  var mgo = document.querySelector('[data-mbar-go]');
  if (mgo) mgo.addEventListener('click', function (e) { e.preventDefault(); if (S.step === 1 && S.svc) advance(); else setStep(S.step, true); });

  // standing appointment toggle
  var st = q('[data-standing]'), sto = q('[data-standing-opts]');
  st.addEventListener('change', function () { sto.hidden = !st.checked; });

  // ---------- submit ----------
  var form = q('form.details'), err = q('.form-error');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (firstOpenStep() < 4) { setStep(firstOpenStep(), true); return; }
    var bad = [];
    ['name', 'phone', 'email'].forEach(function (n) {
      var el = form.elements[n], v = el.value.trim(), ok = !!v;
      if (n === 'email') ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
      if (n === 'phone') ok = v.replace(/\D/g, '').length >= 10;
      el.setAttribute('aria-invalid', String(!ok)); if (!ok) bad.push(el);
    });
    if (bad.length) { err.hidden = false; err.textContent = 'Please check your name, a 10-digit mobile number and your email.'; bad[0].focus(); return; }
    err.hidden = true;
    var who = IO.barber(S.assigned).name, s = svc();
    var appt = s.name + (S.addons.length ? ' + ' + S.addons.map(function (id) { return addon(id).name; }).join(', ') : '') + ' with ' + who + ', ' + whenText() + ' (' + dur() + ' min, $' + total() + ')';
    form.elements.appointment.value = appt;
    var go = function () { showDone(who, s); };
    if (live) {
      var btn = form.querySelector('[type="submit"]'); btn.disabled = true; btn.textContent = 'Booking\u2026';
      fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(new FormData(form)).toString() })
        .then(function (r) { if (!r.ok) throw r; go(); })
        .catch(function () { btn.disabled = false; btn.textContent = 'Confirm booking'; err.hidden = false; err.textContent = 'That did not go through. Please try again, or call ' + D.phone + '.'; });
    } else go();
  });

  function ics(who, s) {
    var d = IO.parseYmd(S.date), st = new Date(d); st.setMinutes(S.time); var en = new Date(st.getTime() + dur() * 60000);
    function f(x) { return x.getFullYear() + ('0' + (x.getMonth() + 1)).slice(-2) + ('0' + x.getDate()).slice(-2) + 'T' + ('0' + x.getHours()).slice(-2) + ('0' + x.getMinutes()).slice(-2) + '00'; }
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Iron & Oak//Booking//EN', 'BEGIN:VEVENT', 'UID:' + Date.now() + '@ironandoak', 'DTSTAMP:' + f(new Date()),
      'DTSTART:' + f(st), 'DTEND:' + f(en), 'SUMMARY:' + s.name + ' with ' + who + ' (Iron & Oak)', 'LOCATION:Iron & Oak Barber Co.', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  }
  function showDone(who, s) {
    var code = 'IO-' + Math.random().toString(36).slice(2, 6).toUpperCase();
    var first = form.elements.name.value.trim().split(/\s+/)[0];
    var standing = st.checked ? 'Every ' + form.elements.every.value + ', same time' : 'One visit';
    var done = q('[data-done]');
    done.innerHTML = '<div class="ticket" tabindex="-1"><div class="ticket-top">' + document.querySelector('.nav-mark').outerHTML.replace('nav-mark', '') +
      '<div><h2>See you soon, ' + esc(first) + '.</h2><p>Your chair is booked. Confirmation <span style="white-space:nowrap">' + code + '</span>.</p></div></div>' +
      '<dl class="ticket-body">' +
      '<div><dt>When</dt><dd>' + esc(whenText()) + '</dd></div>' +
      '<div><dt>Barber</dt><dd>' + esc(who) + '</dd></div>' +
      '<div><dt>Service</dt><dd>' + esc(s.name) + (S.addons.length ? ' + ' + S.addons.length + ' add-on' + (S.addons.length > 1 ? 's' : '') : '') + '</dd></div>' +
      '<div><dt>Total, paid in the chair</dt><dd>$' + total() + ' \u00b7 ' + dur() + ' min</dd></div>' +
      '<div><dt>Repeats</dt><dd>' + esc(standing) + '</dd></div>' +
      '<div><dt>Where</dt><dd>112 Foundry Row</dd></div></dl>' +
      '<div class="ticket-foot"><p>' + (form.elements.reminder.checked ? 'We will text a reminder the day before. ' : '') + 'Need to change it? Use the link in your confirmation, or call ' + D.phone + '.</p>' +
      (live ? '<button type="button" class="btn btn-dark" data-ics>' + 'Add to calendar</button>' : '') +
      '<a class="btn btn-line-dark" href="book.html">Book another</a></div></div>' +
      '<p class="demo-note">' + (live ? 'This is a demo shop, so no real appointment was made.' : 'Demo preview: nothing was sent and no appointment was made. On a live site this lands in the shop\u2019s booking calendar and texts the customer.') + '</p>';
    q('.steps-col').hidden = true; q('.summary').hidden = true; done.hidden = false;
    var bar = document.querySelector('[data-mbar]'); if (bar) bar.hidden = true;
    var icsBtn = done.querySelector('[data-ics]');
    if (icsBtn) icsBtn.addEventListener('click', function () {
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics(who, s)], { type: 'text/calendar' }));
      a.download = 'iron-and-oak-appointment.ics'; document.body.appendChild(a); a.click(); a.remove();
    });
    window.scrollTo({ top: 0, behavior: IO.reduce ? 'auto' : 'smooth' });
    done.querySelector('.ticket').focus({ preventScroll: true });
  }

  setStep(firstOpenStep(), false);
})();
