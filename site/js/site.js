/* Iron & Oak demo: shared site script + the demo availability engine used by the booking pages. */
(function () {
  var D = window.IO_DATA, doc = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- availability engine (demo: deterministic fake bookings) ----------
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseYmd(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function toMin(hm) { var p = hm.split(':'); return +p[0] * 60 + +p[1]; }
  function hm(m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }
  function fmtTime(m) {
    var h = Math.floor(m / 60), mm = m % 60, ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12; return h + ':' + pad(mm) + ' ' + ap;
  }
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function dayLabel(d, long) {
    var t = new Date(); t.setHours(0, 0, 0, 0);
    var diff = Math.round((d - t) / 864e5);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Tomorrow';
    return (long ? DAYS[d.getDay()] : DAYS[d.getDay()].slice(0, 3)) + ', ' + MONTHS[d.getMonth()] + ' ' + d.getDate();
  }
  function rng(seed) { // mulberry32
    return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h; }
  function hoursFor(d) { return D.schedule[String(d.getDay())] || null; }
  var busyCache = {};
  function busy(bid, d) {
    var key = bid + ymd(d);
    if (busyCache[key]) return busyCache[key];
    var h = hoursFor(d), out = [];
    if (h) {
      var r = rng(hash(key)), t = toMin(h[0]), end = toMin(h[1]);
      while (t < end) {
        var len = [30, 45, 45, 60, 90][Math.floor(r() * 5)];
        if (r() < 0.58) { out.push([t, t + len]); t += len; } else { t += 30; }
      }
    }
    return (busyCache[key] = out);
  }
  function barber(bid) { for (var i = 0; i < D.barbers.length; i++) if (D.barbers[i].id === bid) return D.barbers[i]; }
  function works(bid, d) { return !!hoursFor(d) && barber(bid).days.indexOf(d.getDay()) > -1; }
  // open start times (minutes) for one barber on one day, for a service of `dur` minutes
  function openTimes(bid, d, dur) {
    if (!works(bid, d)) return [];
    var h = hoursFor(d), open = toMin(h[0]), close = toMin(h[1]), b = busy(bid, d), out = [];
    var now = new Date(), min = -1;
    if (ymd(now) === ymd(d)) min = now.getHours() * 60 + now.getMinutes() + 30;
    for (var t = open; t + dur <= close; t += 30) {
      if (t < min) continue;
      var ok = true;
      for (var i = 0; i < b.length; i++) if (t < b[i][1] && t + dur > b[i][0]) { ok = false; break; }
      if (ok) out.push(t);
    }
    return out;
  }
  function nextOpen(bid, dur, from, limit) {
    var d = from ? new Date(from) : new Date(); d.setHours(0, 0, 0, 0);
    for (var i = 0; i < 21; i++) {
      var ts = openTimes(bid, d, dur);
      if (ts.length) return { date: new Date(d), times: ts.slice(0, limit || 3) };
      d.setDate(d.getDate() + 1);
    }
    return null;
  }
  window.IO = { ymd: ymd, parseYmd: parseYmd, hm: hm, toMin: toMin, fmtTime: fmtTime, dayLabel: dayLabel, hoursFor: hoursFor,
    works: works, openTimes: openTimes, nextOpen: nextOpen, barber: barber, DAYS: DAYS, MONTHS: MONTHS, reduce: reduce };

  // ---------- page chrome ----------
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var nav = $('.nav'), fab = $('.fab');
  function onScroll() {
    var y = window.scrollY;
    nav.classList.toggle('solid', y > 40);
    if (fab) fab.classList.toggle('show', y > 560);
  }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  var btn = $('.menu-btn'), drawer = document.getElementById('drawer');
  if (btn && drawer) btn.addEventListener('click', function () {
    var open = drawer.hidden; drawer.hidden = !open; btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); nav.classList.add('solid');
  });
  $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });

  // Today's hours
  var today = new Date(), th = hoursFor(today), t = $('[data-today]');
  if (t) {
    var nowM = today.getHours() * 60 + today.getMinutes();
    if (th && nowM < toMin(th[1])) t.textContent = nowM < toMin(th[0]) ? 'Opens today at ' + fmtTime(toMin(th[0])) : 'Open now until ' + fmtTime(toMin(th[1]));
    else { var n0 = new Date(today); do { n0.setDate(n0.getDate() + 1); } while (!hoursFor(n0)); t.textContent = 'Closed now. Opens ' + dayLabel(n0, true) + ' at ' + fmtTime(toMin(hoursFor(n0)[0])); t.classList.add('closed'); }
  }
  var dow = today.getDay(), rowIdx = dow >= 2 && dow <= 5 ? 0 : dow === 6 ? 1 : 2;
  $$('.hours-card, .hours').forEach(function (dl) { var r = dl.querySelectorAll('.hrow')[rowIdx]; if (r) r.classList.add('is-today'); });

  // Home: quick booking bar
  var finder = $('[data-finder]');
  if (finder) {
    var ss = $('[data-svc-select]'), bs = $('[data-barber-select]'), ds = $('[data-day-select]'), hint = $('[data-finder-hint]');
    ss.innerHTML = D.services.map(function (s) { return '<option value="' + s.id + '">' + s.name + ' · $' + s.price + '</option>'; }).join('');
    bs.innerHTML += D.barbers.map(function (b) { return '<option value="' + b.id + '">' + b.name + '</option>'; }).join('');
    var d0 = new Date(), opts = []; d0.setHours(0, 0, 0, 0);
    for (var i = 0; i < 14; i++) { var d = new Date(d0); d.setDate(d0.getDate() + i); if (hoursFor(d)) opts.push('<option value="' + ymd(d) + '">' + dayLabel(d, true) + '</option>'); }
    ds.innerHTML = opts.join('');
    var svcOf = function () { for (var i = 0; i < D.services.length; i++) if (D.services[i].id === ss.value) return D.services[i]; };
    var update = function () {
      var s = svcOf(), d = parseYmd(ds.value), ids = bs.value === 'any' ? D.barbers.map(function (b) { return b.id; }) : [bs.value], set = {};
      ids.forEach(function (id) { openTimes(id, d, s.mins).forEach(function (m) { set[m] = 1; }); });
      var ts = Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
      hint.textContent = ts.length ? ts.length + ' open time' + (ts.length > 1 ? 's' : '') + ' ' + dayLabel(d).toLowerCase().replace(/^(mon|tue|wed|thu|fri|sat|sun)/, function (x) { return 'on ' + x[0].toUpperCase() + x.slice(1); }) + ', first at ' + fmtTime(ts[0]) + '.' : 'That day is booked up. Try another day or barber.';
    };
    [ss, bs, ds].forEach(function (el) { el.addEventListener('change', update); }); update();
    finder.addEventListener('submit', function (e) { e.preventDefault(); location.href = 'book.html#svc=' + ss.value + '&b=' + bs.value + '&d=' + ds.value; });
  }

  // Home: menu tabs
  var tabs = $('[data-tabs]'), panel = $('[data-menu-panel]');
  if (tabs && panel) {
    var groups = [];
    D.services.forEach(function (s) { if (groups.indexOf(s.group) < 0) groups.push(s.group); });
    var show = function (g) {
      $$('button', tabs).forEach(function (b) { b.setAttribute('aria-selected', String(b.textContent === g)); });
      panel.innerHTML = D.services.filter(function (s) { return s.group === g; }).map(function (s) {
        return '<a class="pl-row" href="book.html#svc=' + s.id + '"><span class="pl-name"><b>' + s.name + '</b></span><span class="pl-time">' + s.mins + ' min</span><span class="pl-price">$' + s.price + '</span></a>';
      }).join('');
    };
    tabs.innerHTML = groups.map(function (g) { return '<button type="button" role="tab">' + g + '</button>'; }).join('');
    tabs.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) show(b.textContent); });
    show(groups[0]);
  }

  // Home: barber carousel with next open times
  var board = $('[data-board]');
  if (board) {
    board.innerHTML = D.barbers.map(function (b) {
      var n = nextOpen(b.id, 45, null, 3), slots;
      slots = n ? n.times.map(function (m) { return '<a class="slot" href="book.html#b=' + b.id + '&d=' + ymd(n.date) + '&t=' + hm(m) + '">' + fmtTime(m) + '</a>'; }).join('') : '<span class="slot none">Booked up</span>';
      return '<article class="card"><div class="card-photo"><img src="img/stock/' + b.photo + '.jpg" alt="" loading="lazy" width="1024" height="683"></div><div class="card-body"><h3><a href="barbers.html#' + b.id + '">' + b.name + '</a></h3><p class="spec">' + b.spec + '</p><p class="when">' + (n ? dayLabel(n.date, true) : 'Next three weeks') + '</p><div class="slots">' + slots + '</div></div></article>';
    }).join('');
    var go = function (dir) { var w = board.firstElementChild.getBoundingClientRect().width + 20; board.scrollBy({ left: dir * w, behavior: reduce ? 'auto' : 'smooth' }); };
    var pv = $('.prev'), nx = $('.next');
    if (pv) pv.addEventListener('click', function () { go(-1); });
    if (nx) nx.addEventListener('click', function () { go(1); });
    board.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); });
  }
  $$('[data-next]').forEach(function (el) {
    var n = nextOpen(el.getAttribute('data-next'), 45, null, 1);
    el.innerHTML = n ? 'Next opening: <strong>' + dayLabel(n.date, true) + ' at ' + fmtTime(n.times[0]) + '</strong>' : 'Booked up for the next three weeks.';
  });

  // Count-ups, reveals and staggered lists
  function countUp(el) {
    var end = +el.getAttribute('data-count'), suf = el.getAttribute('data-suffix') || '', t0 = null;
    if (reduce) { el.textContent = end + suf; return; }
    var step = function (ts) { if (t0 === null) t0 = ts; var k = Math.min(1, (ts - t0) / 1400); el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))) + suf; if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  $$('.pricelist, .policy-grid, .gallery, .visit-facts, .faq, .stats, .barbers').forEach(function (el) { el.classList.add('stagger'); $$(':scope > *', el).forEach(function (c, i) { c.style.transitionDelay = Math.min(i, 8) * 70 + 'ms'; }); });
  var els = $$('.reveal, .stagger');
  if (!reduce && 'IntersectionObserver' in window) {
    doc.classList.add('anim');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (!e.isIntersecting) return; e.target.classList.add('in'); $$('[data-count]', e.target).forEach(countUp); io.unobserve(e.target); });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach(function (el) { io.observe(el); });
  }

  // Gentle parallax on the owner's note photo
  var px = $('.note-photo img');
  if (px && !reduce) {
    var tick = false;
    var move = function () { var r = px.parentNode.getBoundingClientRect(), k = (r.top + r.height / 2 - innerHeight / 2) / innerHeight; px.style.transform = 'translateY(' + (k * -30).toFixed(1) + 'px)'; tick = false; };
    window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(move); } }, { passive: true }); move();
  }

  // Logo: the razor blade swings open once (hero mark on the home page, else the nav), then on hover
  if (!reduce) {
    var swingable = function (el) {
      var swing = function () { el.classList.remove('open'); void el.getBoundingClientRect(); el.classList.add('open'); };
      el.addEventListener('animationend', function (e) { if (e.target !== el) el.classList.remove('open'); });
      var host = el.closest('.brand') || el;
      host.addEventListener('mouseenter', function () { if (!el.classList.contains('open')) swing(); });
      return swing;
    };
    var nm = document.querySelector('.nav-mark'), hm = document.querySelector('.hero-mark');
    if (hm && !hm.getClientRects().length) hm = null;
    var navSwing = nm && swingable(nm), heroSwing = hm && swingable(hm);
    if (heroSwing) setTimeout(heroSwing, 1300); else if (navSwing) setTimeout(navSwing, 700);
  }
})();
