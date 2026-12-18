/* Gniazdo LAB: chips, the pick form, the live queue, falling snow. No libraries. Texts from i18n.js. */
(function () {
  'use strict';

  /* Where picks are sent. Empty = the form does not send yet: answers stay saved in the browser
     and the queue shows sample data, marked "Podgląd" on the page.
     Set it to a URL that accepts a JSON POST (e.g. a Google Apps Script web app or a Firebase function)
     and answers { id: 'LAB-123' }. */
  var ENDPOINT = '';
  var SAMPLE = !ENDPOINT;

  var I = window.LAB_I18N;
  var T = I.t;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var KEY = 'gniazdo-lab-v1';

  /* ---------- data ---------- */
  var KAT = [
    ['g0', ['deski', 'wiazania', 'buty', 'split', 'kaski', 'gogle']],
    ['g1', ['kurtki', 'spodnie', 'warstwy', 'rekawice', 'glowa']],
    ['g2', ['plecaki', 'ochraniacze', 'lawinowe', 'kamery', 'serwis', 'torby']]
  ];
  var BRANDS = ['Burton', 'Jones', 'Lib Tech', 'GNU', 'Capita', 'Union', 'Salomon', 'Nitro', 'Ride', 'K2', 'Rome', 'Bataleon', 'YES.', 'Arbor', 'Nidecker', 'Flux', 'Head', 'ThirtyTwo', 'DC', 'Vans', '686', 'Volcom', 'Oakley', 'Anon', 'Smith', 'Dakine'];
  var STYLES = ['s0', 's1', 's2', 's3', 's4', 's5'];
  var LEVELS = ['p0', 'p1', 'p2', 'p3'];
  var DEMO_RANK = {
    subs: 1418, products: 214, brands: 63,
    kat: [['deski', 612], ['gogle', 377], ['kurtki', 341], ['wiazania', 298], ['buty', 254], ['rekawice', 131]],
    mar: [['Burton', 402], ['Jones', 288], ['Lib Tech', 241], ['Union', 199], ['Oakley', 164], ['Capita', 151]],
    prod: [['Jones Mountain Twin', 'deski', 96], ['Burton Custom', 'deski', 81], ['Union Strata', 'wiazania', 64], ['Oakley Flight Deck', 'gogle', 59], ['Lib Tech Orca', 'deski', 47], ['686 GORE-TEX Core', 'kurtki', 38]]
  };

  /* ---------- state, saved in the browser ---------- */
  var st = { kat: [], mar: [], extra: [], styl: [], models: '', links: [''], level: '', notes: '', nick: '', email: '', consent: false };
  try { var saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (saved) for (var k in st) if (k in saved) st[k] = saved[k]; } catch (e) {}
  if (!st.links.length) st.links = [''];
  var save = function () { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  var has = function (arr, v) { return arr.indexOf(v) > -1; };
  var flip = function (arr, v) { var i = arr.indexOf(v); if (i > -1) arr.splice(i, 1); else arr.push(v); return i < 0; };

  /* ---------- chips ---------- */
  function chip(label, on, data) {
    return '<button type="button" class="chip" aria-pressed="' + on + '" ' + data + '>' + esc(label) + '</button>';
  }
  function renderCats() {
    $('#cats').innerHTML = KAT.map(function (g) {
      return '<div class="group"><p class="label">' + esc(T(g[0])) + '</p><div class="chips">' +
        g[1].map(function (k) { return chip(T('k.' + k), has(st.kat, k), 'data-kat="' + k + '"'); }).join('') + '</div></div>';
    }).join('');
    // hotspots on the gear photo share the same state as the form's chips
    $$('.hot').forEach(function (b, i) {
      var k = b.dataset.kat;
      b.style.setProperty('--i', i);
      b.setAttribute('aria-pressed', has(st.kat, k));
      b.setAttribute('aria-label', T('k.' + k));
      b.querySelector('.hot__tip').textContent = T('k.' + k);
    });
  }
  function renderBrands() {
    $('#brands').innerHTML = BRANDS.concat(st.extra).map(function (b) { return chip(b, has(st.mar, b), 'data-mar="' + esc(b) + '"'); }).join('');
  }
  function renderStyles() {
    $('#styles').innerHTML = STYLES.map(function (s) { return chip(T(s), has(st.styl, s), 'data-styl="' + s + '"'); }).join('');
    $('#level').innerHTML = '<option value="">' + esc(T('choose')) + '</option>' + LEVELS.map(function (p) {
      return '<option value="' + p + '"' + (st.level === p ? ' selected' : '') + '>' + esc(T(p)) + '</option>';
    }).join('');
  }
  function renderLinks() {
    $('#links').innerHTML = st.links.map(function (l, i) {
      return '<div class="linkrow"><input type="url" inputmode="url" data-link="' + i + '" value="' + esc(l) + '" placeholder="' + esc(T('link.ph')) + '" aria-label="' + esc(T('links.l')) + ' ' + (i + 1) + '" />' +
        (st.links.length > 1 ? '<button type="button" data-del="' + i + '" aria-label="' + esc(T('link.del')) + '">×</button>' : '') + '</div>';
    }).join('');
  }

  document.addEventListener('click', function (e) {
    var c = e.target.closest('.chip, .hot');
    if (c) {
      if (c.dataset.kat) {
        var on = flip(st.kat, c.dataset.kat);
        $$('[data-kat="' + c.dataset.kat + '"]').forEach(function (x) { x.setAttribute('aria-pressed', on); });
        if (c.classList.contains('hot')) toast(T(on ? 'toast.add' : 'toast.del').replace('{x}', T('k.' + c.dataset.kat)));
      } else if (c.dataset.mar) {
        c.setAttribute('aria-pressed', flip(st.mar, c.dataset.mar));
      } else if (c.dataset.styl) {
        c.setAttribute('aria-pressed', flip(st.styl, c.dataset.styl));
      }
      changed();
      return;
    }
    var d = e.target.closest('[data-del]');
    if (d) { st.links.splice(+d.dataset.del, 1); renderLinks(); changed(); }
  });

  function addBrand() {
    var inp = $('#brand-new'), v = inp.value.trim().replace(/\s+/g, ' ');
    if (!v) return;
    var known = BRANDS.concat(st.extra).filter(function (b) { return b.toLowerCase() === v.toLowerCase(); })[0];
    if (!known) { st.extra.push(v); known = v; }
    if (!has(st.mar, known)) st.mar.push(known);
    inp.value = '';
    renderBrands(); changed();
  }
  $('#brand-add').addEventListener('click', addBrand);
  $('#brand-new').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); addBrand(); } });
  $('#link-add').addEventListener('click', function () {
    st.links.push(''); renderLinks();
    var all = $$('[data-link]'); all[all.length - 1].focus();
  });
  $('#links').addEventListener('input', function (e) {
    var i = e.target.dataset.link; if (i == null) return;
    st.links[+i] = e.target.value; e.target.parentNode.classList.remove('bad'); changed();
  });

  var bind = function (id, key, prop) {
    var el = $('#' + id);
    el[prop || 'value'] = st[key];
    el.addEventListener(prop === 'checked' ? 'change' : 'input', function () { st[key] = el[prop || 'value']; changed(); });
  };
  bind('models', 'models'); bind('notes', 'notes'); bind('nick', 'nick'); bind('email', 'email'); bind('consent', 'consent', 'checked');
  $('#level').addEventListener('change', function (e) { st.level = e.target.value; changed(); });

  /* ---------- summary + phone bar ---------- */
  var modelsList = function () { return st.models.split('\n').map(function (s) { return s.trim(); }).filter(Boolean); };
  var linksList = function () { return st.links.map(function (s) { return s.trim(); }).filter(Boolean); };
  function summaryText() {
    var parts = [], a = st.kat.length, b = st.mar.length, c = modelsList().length, d = linksList().length;
    if (a) parts.push(a + ' ' + I.n(a, 'u.kat'));
    if (b) parts.push(b + ' ' + I.n(b, 'u.mar'));
    if (c) parts.push(c + ' ' + I.n(c, 'u.mod'));
    if (d) parts.push(d + ' ' + I.n(d, 'u.link'));
    return parts.length ? T('sum.pre') + parts.join(' · ') : '';
  }
  function changed() {
    save();
    var s = summaryText();
    $('#summary').textContent = s || T('sum.none');
    $('#mbar-txt').textContent = s || T('mbar.def');
    $('#err').textContent = '';
  }

  /* ---------- send ---------- */
  var okMail = function (m) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m); };
  var okLink = function (l) { try { var u = new URL(l); return /^https?:$/.test(u.protocol) && u.hostname.indexOf('.') > 0; } catch (e) { return false; } };

  $('#form').addEventListener('submit', function (e) {
    e.preventDefault();
    var err = $('#err');
    var bad = false;
    $$('[data-link]').forEach(function (inp) {
      var v = inp.value.trim();
      if (v && !okLink(v)) { inp.parentNode.classList.add('bad'); bad = true; }
    });
    if (bad) { err.textContent = T('link.bad'); return; }
    if (!st.kat.length && !st.mar.length && !modelsList().length && !linksList().length) { err.textContent = T('e.empty'); $('#cats').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (!okMail(st.email.trim())) { err.textContent = T('e.mail'); $('#email').focus(); return; }
    if (!ENDPOINT) { err.textContent = T('e.soon'); return; }

    var btn = $('#send'), label = btn.innerHTML;
    btn.disabled = true; btn.textContent = T('sending');
    var body = {
      kategorie: st.kat, marki: st.mar, modele: modelsList(), linki: linksList(),
      styl: st.styl, poziom: st.level, uwagi: st.notes.trim(), nick: st.nick.trim(),
      email: st.email.trim(), zgoda: st.consent, jezyk: I.lang()
    };
    fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (res) { showDone(res.id); })
      .catch(function () { err.textContent = T('e.send'); })
      .then(function () { btn.disabled = false; btn.innerHTML = label; });
  });

  function showDone(id) {
    $('#form').hidden = true;
    var d = $('#done');
    d.hidden = false;
    $('#done-id').textContent = id || '';
    $('#done-mail').innerHTML = esc(T('done.p1')) + ' <b>' + esc(st.email) + '</b>' + esc(T('done.p2'));
    d.focus();
    st = { kat: [], mar: [], extra: st.extra, styl: [], models: '', links: [''], level: '', notes: '', nick: st.nick, email: st.email, consent: st.consent };
    save();
  }

  $('#share').addEventListener('click', function () {
    var url = location.href.split('#')[0], text = T('share.text');
    if (navigator.share) { navigator.share({ title: 'Gniazdo LAB', text: text, url: url }).catch(function () {}); return; }
    (navigator.clipboard ? navigator.clipboard.writeText(text + ' ' + url) : Promise.reject()).then(function () { toast(T('share.ok')); }, function () {});
  });

  /* ---------- the queue ---------- */
  function bars(el, rows, fmt) {
    if (!rows.length) { el.innerHTML = '<li class="empty">' + esc(T('rank.empty')) + '</li>'; return; }
    var max = rows[0][rows[0].length - 1] || 1;
    el.innerHTML = rows.map(function (r) {
      var v = r[r.length - 1];
      return '<li><span>' + fmt(r) + '</span><span class="v">' + I.num(v) + '</span><span class="b"><i style="--w:' + (v / max).toFixed(3) + '"></i></span></li>';
    }).join('');
  }
  function renderRank(data) {
    bars($('#r-kat'), data.kat, function (r) { return esc(T('k.' + r[0])); });
    bars($('#r-mar'), data.mar, function (r) { return esc(r[0]); });
    bars($('#r-prod'), data.prod, function (r) { return esc(r[0]) + '<small>' + esc(T('k.' + r[1])) + '</small>'; });
    $('#rank-note').textContent = T('rank.note');
    $('#n-subs').dataset.v = data.subs; $('#n-prod').dataset.v = data.products; $('#n-brand').dataset.v = data.brands;
    $$('.num[data-v]').forEach(function (el) { el.textContent = I.num(el.dataset.v); });
  }
  function loadRank() {
    if (SAMPLE) {
      $$('[data-demo]').forEach(function (el) { el.hidden = false; el.textContent = T('demo'); });
      renderRank(DEMO_RANK);
      return;
    }
    fetch(ENDPOINT + (ENDPOINT.indexOf('?') > -1 ? '&' : '?') + 'ranking=1').then(function (r) { return r.json(); }).then(renderRank).catch(function () {});
  }

  // count the big numbers up the first time they come into view
  var counted = false;
  function countUp() {
    if (counted) return; counted = true;
    $$('.num[data-v]').forEach(function (el) {
      var to = +el.dataset.v, t0 = performance.now();
      (function step(t) {
        var p = Math.min(1, (t - t0) / 1400), e = 1 - Math.pow(1 - p, 3);
        el.textContent = I.num(Math.round(to * e));
        if (p < 1) requestAnimationFrame(step);
      })(t0);
    });
  }

  /* ---------- toast ---------- */
  var tt;
  function toast(msg) {
    var el = $('#toast'); el.textContent = msg; el.classList.add('on');
    clearTimeout(tt); tt = setTimeout(function () { el.classList.remove('on'); }, 1800);
  }

  /* ---------- top bar, phone bar, reveal ---------- */
  var bar = $('.bar'), mbar = $('#mbar'), form = $('#zglos');
  function onScroll() {
    bar.classList.toggle('is-solid', scrollY > 30);
    var r = form.getBoundingClientRect();
    mbar.hidden = scrollY < innerHeight * .8 || (r.top < innerHeight && r.bottom > 0);
  }
  addEventListener('scroll', onScroll, { passive: true });

  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if ('IntersectionObserver' in window && !reduced) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        if (e.target.classList.contains('live')) countUp();
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    $$('.sec .headline, .steps .step, .live, .rank, .rulelist li, .road li, .faq details, .foot__bye').forEach(function (el, i) {
      el.classList.add('rv'); el.style.transitionDelay = (i % 5) * 70 + 'ms'; io.observe(el);
    });
  } else counted = true;

  /* ---------- falling snow (SNOW OFF stops it, like on the main site) ---------- */
  var cv = $('#snowfall'), cx = cv.getContext('2d'), flakes = [], running = !reduced, raf;
  try { if (localStorage.getItem('gniazdo-lab-snow') === 'off') running = false; } catch (e) {}
  function size() {
    var dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = Math.round(innerWidth * innerHeight / 14000);
    flakes = Array.from({ length: n }, function () {
      return { x: Math.random() * innerWidth, y: Math.random() * innerHeight, r: .8 + Math.random() * 2.2, s: .3 + Math.random() * .9, d: Math.random() * 6.28 };
    });
  }
  function frame() {
    cx.clearRect(0, 0, innerWidth, innerHeight);
    cx.fillStyle = 'rgba(97,120,148,.35)';
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.y += f.s; f.d += .01; f.x += Math.sin(f.d) * .35;
      if (f.y > innerHeight + 4) { f.y = -4; f.x = Math.random() * innerWidth; }
      cx.beginPath(); cx.arc(f.x, f.y, f.r, 0, 6.283); cx.fill();
    }
    raf = requestAnimationFrame(frame);
  }
  function snow(on) {
    running = on;
    cancelAnimationFrame(raf);
    if (on) frame(); else cx.clearRect(0, 0, innerWidth, innerHeight);
    if (typeof wind === 'function') wind(on);
    $('#snowbtn').setAttribute('aria-pressed', String(!on));
    $('#snowtxt').textContent = T(on ? 'snow.off' : 'snow.on');
    try { localStorage.setItem('gniazdo-lab-snow', on ? 'on' : 'off'); } catch (e) {}
  }
  size(); addEventListener('resize', size);
  $('#snowbtn').addEventListener('click', function () { snow(!running); });

  /* ---------- wind over the snow in the hero: spindrift running along the ground ----------
     seen from above, so the grains slide across the picture (along the wind ripples), they don't fall */
  var wc = $('#wind'), wx = wc.getContext('2d'), grains = [], gust = 0, wraf, hero = $('.hero');
  var WIND = { x: 0.94, y: -0.34 };
  function wsize() {
    var dpr = Math.min(2, devicePixelRatio || 1), r = hero.getBoundingClientRect();
    wc.width = r.width * dpr; wc.height = r.height * dpr; wx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = Math.round(r.width * r.height / 2600);
    grains = Array.from({ length: n }, function () { return seed({}, r, true); });
  }
  function seed(g, r, anywhere) {
    // grains travel in loose ribbons, the way drifting snow does
    g.band = Math.floor(Math.random() * 7);
    g.x = anywhere ? Math.random() * r.width : -20 - Math.random() * 200;
    g.y = anywhere ? Math.random() * r.height : (g.band + Math.random()) / 7 * r.height * 1.3;
    g.v = 1.2 + Math.random() * 2.4; g.l = 3 + Math.random() * 9; g.a = .25 + Math.random() * .45;
    g.w = Math.random() * 6.28;
    return g;
  }
  function wframe(t) {
    var r = { width: wc.width / Math.min(2, devicePixelRatio || 1), height: wc.height / Math.min(2, devicePixelRatio || 1) };
    wx.clearRect(0, 0, r.width, r.height);
    gust = .55 + .45 * Math.sin(t / 2300) * Math.sin(t / 900 + 1);
    for (var i = 0; i < grains.length; i++) {
      var g = grains[i], sp = g.v * (.5 + gust);
      g.w += .05;
      g.x += WIND.x * sp; g.y += WIND.y * sp + Math.sin(g.w) * .3;
      if (g.x > r.width + 30 || g.y < -30) seed(g, r, false);
      var ex = g.x - WIND.x * g.l * (.4 + gust), ey = g.y - WIND.y * g.l * (.4 + gust);
      wx.strokeStyle = 'rgba(120,150,190,' + (g.a * .35).toFixed(3) + ')';   // its little shadow on the snow
      wx.lineWidth = 1.4; wx.beginPath(); wx.moveTo(ex + 2, ey + 1.4); wx.lineTo(g.x + 2, g.y + 1.4); wx.stroke();
      wx.strokeStyle = 'rgba(255,255,255,' + g.a.toFixed(3) + ')';
      wx.lineWidth = 1.2; wx.beginPath(); wx.moveTo(ex, ey); wx.lineTo(g.x, g.y); wx.stroke();
    }
    wraf = requestAnimationFrame(wframe);
  }
  function wind(on) { cancelAnimationFrame(wraf); if (on) wraf = requestAnimationFrame(wframe); else wx.clearRect(0, 0, wc.width, wc.height); }
  wsize(); addEventListener('resize', wsize);

  /* ---------- start, and again on language change ---------- */
  function renderAll() {
    renderCats(); renderBrands(); renderStyles(); renderLinks(); changed(); loadRank();
    $('#mbar-go').textContent = T('mbar.send');
    $('#snowtxt').textContent = T(running ? 'snow.off' : 'snow.on');
  }
  document.addEventListener('lab:lang', renderAll);
  renderAll();
  snow(running);
  onScroll();
})();
