/* Gniazdo LAB: formularz zgłoszeń, rozpoznawanie linków i ranking na żywo. Bez bibliotek. Teksty z i18n.js (EN/PL). */
(function () {
  'use strict';

  // Obsługa formularza: na gniazdolab.com Worker Cloudflare (gniazdolab-cf/) pod /api. Pusty = formularz nie wysyła.
  var ENDPOINT = /(^|\.)gniazdolab\.com$|\.workers\.dev$/.test(location.hostname) ? '/api' : '';
  // Podgląd z przykładowymi danymi poza cholast.com, gdy nie ma ENDPOINT (oznaczony na stronie).
  var DEMO = !ENDPOINT && !/(^|\.)cholast\.com$/.test(location.hostname);
  // Dopóki skrypt nie jest podłączony, liczniki i ranking pokazują przykładowe dane z wyraźnym oznaczeniem (także na cholast.com).
  var PRZYKLADY = !ENDPOINT;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  // Teksty i liczby w bieżącym języku (i18n.js). Bez niego strona zostaje po angielsku z kluczami zamiast komunikatów.
  var I = window.LAB_I18N || { t: function (k) { return k; }, lang: function () { return 'en'; }, num: function (n) { return String(n); }, n: function () { return ''; } };
  var T = I.t;
  var pl = function (n) { return I.num(n); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var KEY = 'gniazdo-lab-v1';
  var t0 = Date.now();

  /* ---------- dane ---------- */
  var KAT = [
    ['Sprzęt', [['deski', 'Deski'], ['wiazania', 'Wiązania'], ['buty', 'Buty'], ['split', 'Splitboard i freeride'], ['kaski', 'Kaski'], ['gogle', 'Gogle']]],
    ['Ciuchy', [['kurtki', 'Kurtki'], ['spodnie', 'Spodnie i bibsy'], ['warstwy', 'Termo i midlayer'], ['rekawice', 'Rękawice'], ['glowa', 'Kominiarki i czapki']]],
    ['Akcesoria', [['plecaki', 'Plecaki'], ['ochraniacze', 'Ochraniacze'], ['lawinowe', 'Lawinowe ABC'], ['kamery', 'Kamery i elektronika'], ['serwis', 'Serwis i smary'], ['torby', 'Pokrowce i torby']]]
  ];
  var KAT_NAZWA = {};
  KAT.forEach(function (g) { g[1].forEach(function (k) { KAT_NAZWA[k[0]] = k[1]; }); });
  // Kolejność ma znaczenie: „wiązania snowboardowe” to wiązania, nie deska, więc deski sprawdzamy na końcu.
  var KAT_SLOWA = [
    ['split', /split/i],
    ['wiazania', /binding|wi[aą]zani/i], ['buty', /\bboots?\b|\bbut[ya]\b|buty/i], ['kaski', /helmet|\bkask/i], ['gogle', /goggle|gogl/i],
    ['kurtki', /jacket|kurtk|anorak/i], ['spodnie', /\bpants?\b|spodn|\bbibs?\b/i], ['warstwy', /base.?layer|midlayer|termo|bluza|hoodie|fleece|polar/i],
    ['rekawice', /glove|mitt|r[eę]kawic/i], ['glowa', /balaclava|kominiark|beanie|czapk|neck.?warmer/i], ['plecaki', /backpack|plecak/i],
    ['ochraniacze', /protect|ochran|impact|spine/i], ['lawinowe', /avalanche|lawin|beacon|detektor|sonda|probe|shovel|[lł]opat/i],
    ['kamery', /gopro|insta360|\bdji\b|kamer|camera/i], ['serwis', /\bwax\b|smar|tuning|serwis/i], ['torby', /board.?bag|pokrow|torb|\bbag\b/i],
    ['deski', /snowboard|\bdesk[ai]\b|\bboard\b/i]
  ];
  var MARKI_TOP = ['Burton', 'Jones', 'Lib Tech', 'GNU', 'Capita', 'Union', 'Salomon', 'Nitro', 'Ride', 'K2', 'Rome', 'Bataleon', 'YES.', 'Arbor', 'Nidecker', 'Flux', 'Head', 'ThirtyTwo', 'DC', 'Vans', '686', 'Volcom', 'Oakley', 'Anon', 'Smith', 'Dakine'];
  var MARKI_RESZTA = ['Never Summer', 'Korua Shapes', 'Amplid', 'Weston', 'Rossignol', 'Drake', 'Now', 'Bent Metal', 'Endeavor', 'Raven', 'Majesty', 'Wedze', 'Picture Organic', 'Airblaster', 'Quiksilver', 'Roxy', 'Rip Curl', 'Billabong', 'Patagonia', 'The North Face', "Arc'teryx", 'Mammut', 'Ortovox', 'Black Diamond', 'Pieps', 'Giro', 'POC', 'Sweet Protection', 'Dragon', 'Pit Viper', 'Uvex', 'Atomic', 'Hestra', 'Level', 'Pow', 'GoPro', 'DJI', 'Insta360', 'Spark R&D', 'Karakoram', 'Jones Snowboards', 'Coalatree', 'Planks', 'Holden', 'L1', 'Westbeach', 'Rome SDS', 'Deeluxe', 'Fischer'];
  var MARKI_ALL = MARKI_TOP.concat(MARKI_RESZTA.filter(function (m) { return MARKI_TOP.indexOf(m) < 0 && m !== 'Jones Snowboards' && m !== 'Rome SDS'; }));
  var STYL = ['Park i freestyle', 'All-mountain', 'Freeride i puch', 'Street i jibbing', 'Carving', 'Splitboard'];
  var POZIOM = ['Początkujący', 'Średnio zaawansowany', 'Zaawansowany', 'Instruktor lub zawodnik'];

  var normal = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ''); };
  function wykryjMarke(tekst) {
    var n = normal(tekst), best = '';
    MARKI_ALL.concat(['Jones Snowboards', 'Rome SDS']).forEach(function (m) {
      var k = normal(m);
      if (k.length >= 3 && n.indexOf(k) >= 0 && k.length > normal(best).length) best = m;
    });
    if (best === 'Jones Snowboards') best = 'Jones';
    if (best === 'Rome SDS') best = 'Rome';
    if (!best) { if (/\bgnu\b/i.test(tekst)) best = 'GNU'; else if (/\bdc ?shoes\b/i.test(tekst)) best = 'DC'; else if (/\b(lib-?tech)\b/i.test(tekst)) best = 'Lib Tech'; else if (/\bk2\b/i.test(tekst)) best = 'K2'; else if (/\byes\b/i.test(tekst)) best = 'YES.'; }
    return best;
  }
  function wykryjKat(tekst) {
    for (var i = 0; i < KAT_SLOWA.length; i++) if (KAT_SLOWA[i][1].test(tekst)) return KAT_SLOWA[i][0];
    return '';
  }
  function zgadnijZAdresu(url) {
    var u;
    try { u = new URL(url); } catch (e) { return null; }
    var domena = u.hostname.replace(/^www\./, '');
    var parts = u.pathname.split('/').filter(Boolean).map(function (p) { try { return decodeURIComponent(p); } catch (e) { return p; } });
    var slug = '';
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i].replace(/\.(html?|php|aspx?)$/i, '');
      if (/[a-z]{3,}/i.test(p) && !/^(p|product|products|produkt|pl|en|shop|sklep|item|dp)$/i.test(p)) { slug = p; break; }
    }
    var nazwa = slug.replace(/[-_+]+/g, ' ').replace(/\b[0-9a-f]{8,}\b/gi, '').replace(/\b(p|id|pr)\d+\b/gi, '').replace(/\s+/g, ' ').trim();
    nazwa = nazwa.replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    var marka = wykryjMarke(domena + ' ' + nazwa);
    return { url: u.href, domena: domena, nazwa: nazwa || domena, marka: marka, kategoria: wykryjKat(slug + ' ' + u.pathname), zrodlo: 'adres' };
  }

  /* ---------- budowa pól ---------- */
  // Wartości wysyłane do arkusza zostają po polsku (KAT_NAZWA, STYL, POZIOM), napisy na stronie biorą się z T().
  function chip(name, value, label, type, przed) {
    var l = document.createElement('label');
    l.className = 'chip';
    l.innerHTML = '<input type="' + (type || 'checkbox') + '" name="' + name + '" value="' + esc(value) + '"><span>' + (przed || '') + '<span class="cl">' + esc(label) + '</span></span>';
    return l;
  }
  // Kafel kategorii: numer, nazwa i znacznik rysowany po zaznaczeniu (bez ikon, sama typografia).
  var nr = 0;
  function kafel(k) {
    var l = document.createElement('label');
    l.className = 'tile';
    nr++;
    l.innerHTML = '<input type="checkbox" name="kat" value="' + esc(k[0]) + '"><span><i class="idx" aria-hidden="true">' + (nr < 10 ? '0' : '') + nr + '</i><b data-k="' + esc(k[0]) + '">' + esc(T('k.' + k[0])) + '</b><i class="tick" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M5 10.5l3.2 3.2L15 7"/></svg></i></span>';
    return l;
  }
  var katBox = $('#kat');
  KAT.forEach(function (g, gi) {
    var d = document.createElement('div');
    d.innerHTML = '<h3 data-g="' + gi + '">' + esc(T('g' + gi)) + '</h3>';
    var c = document.createElement('div');
    c.className = 'tiles';
    g[1].forEach(function (k) { c.appendChild(kafel(k)); });
    d.appendChild(c);
    katBox.appendChild(d);
  });
  MARKI_TOP.forEach(function (m) { $('#marki').appendChild(chip('marka', m, m)); });
  $('#marki-lista').innerHTML = MARKI_ALL.map(function (m) { return '<option value="' + esc(m) + '">'; }).join('');
  STYL.forEach(function (s, i) { $('#styl').appendChild(chip('styl', s, T('s' + i))); });
  // Poziom w kolorach tras: zielona, niebieska, czerwona, czarna.
  POZIOM.forEach(function (s, i) { $('#poziom').appendChild(chip('poziom', s, T('p' + i), 'radio', '<i class="lv lv' + i + '" aria-hidden="true"></i>')); });
  function etykiety() {
    $$('#kat b[data-k]').forEach(function (b) { b.textContent = T('k.' + b.getAttribute('data-k')); });
    $$('#kat h3[data-g]').forEach(function (h) { h.textContent = T('g' + h.getAttribute('data-g')); });
    $$('#styl .cl').forEach(function (b, i) { b.textContent = T('s' + i); });
    $$('#poziom .cl').forEach(function (b, i) { b.textContent = T('p' + i); });
  }

  function dodajMarke(m, quiet) {
    m = String(m || '').trim().slice(0, 40);
    if (!m) return;
    var ist = $$('#marki input').filter(function (i) { return normal(i.value) === normal(m); })[0];
    if (!ist) {
      var kan = MARKI_ALL.filter(function (x) { return normal(x) === normal(m); })[0] || m;
      var c = chip('marka', kan, kan);
      $('#marki').appendChild(c);
      ist = $('input', c);
    }
    ist.checked = true;
    if (!quiet) zapisz();
  }
  $('#marka-add').addEventListener('click', function () { dodajMarke($('#marka-in').value); $('#marka-in').value = ''; $('#marka-in').focus(); });
  $('#marka-in').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('#marka-add').click(); } });

  /* ---------- stół testowy: punkty na zdjęciu zaznaczają kategorie ---------- */
  var toastEl = $('#toast'), toastT;
  function toast(msg, link) {
    if (!toastEl) return;
    toastEl.innerHTML = '<span>' + esc(msg) + '</span>' + (link ? '<a href="#zglos">' + esc(link) + '</a>' : '');
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.classList.remove('show'); }, 3600);
  }
  if (toastEl) toastEl.addEventListener('click', function (e) { if (e.target.tagName === 'A') toastEl.classList.remove('show'); });
  function blysk(inp) {
    var t = inp.closest('.tile');
    if (!t) return;
    t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash');
  }
  $$('.hot').forEach(function (h) {
    h.addEventListener('click', function () {
      var inp = $('#kat input[value="' + h.dataset.kat + '"]');
      if (!inp) return;
      inp.checked = !inp.checked;
      zapisz(); blysk(inp);
      var n = T('k.' + h.dataset.kat);
      toast(T(inp.checked ? 'toast.add' : 'toast.del').replace('{x}', n), inp.checked ? T('toast.go') : '');
    });
  });
  $$('.tile').forEach(function (t) { t.addEventListener('animationend', function () { t.classList.remove('flash'); }); });

  /* ---------- linki i rozpoznawanie ---------- */
  var cache = {};
  function wiersz(val) {
    if ($$('.link-row').length >= 8) return null;
    var d = document.createElement('div');
    d.className = 'link-row';
    var n = $$('.link-row').length + 1;
    d.innerHTML = '<div class="link-in"><label class="sr" for="link-' + n + '">Link ' + n + '</label><input type="url" id="link-' + n + '" inputmode="url" placeholder="' + esc(T('link.ph')) + '" maxlength="600" autocomplete="off"><button type="button" aria-label="' + esc(T('link.del')) + '">×</button></div><div class="out" aria-live="polite"></div>';
    $('#linki').appendChild(d);
    var inp = $('input', d), tm;
    if (val) inp.value = val;
    inp.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(function () { rozpoznaj(d); }, 650); zapisz(); });
    inp.addEventListener('paste', function () { setTimeout(function () { rozpoznaj(d); }, 30); });
    $('button', d).addEventListener('click', function () {
      if ($$('.link-row').length > 1) d.remove(); else { inp.value = ''; $('.out', d).innerHTML = ''; d._p = null; }
      zapisz(); suma();
    });
    if (val) rozpoznaj(d);
    $('#link-add').hidden = $$('.link-row').length >= 8;
    return d;
  }
  $('#link-add').addEventListener('click', function () { var r = wiersz(); if (r) $('input', r).focus(); });

  // msg: klucz słownika albo gotowy tekst (np. błąd ze skryptu). Zapamiętujemy go, żeby przetłumaczyć kartę po zmianie języka.
  function karta(d, p, stan, msg) {
    d._k = [stan, msg];
    var tekst = T(msg);
    var img = p.obraz && /^https:\/\//.test(p.obraz) ? ' style="background-image:url(\'' + esc(p.obraz).replace(/'/g, '%27') + '\')"' : '';
    var meta = [p.marka, p.kategoria && T('k.' + p.kategoria), p.cena ? pl(p.cena) + ' ' + (p.waluta || 'zł') : '', p.domena].filter(Boolean).join(' · ');
    $('.out', d).innerHTML = '<div class="prod"><div class="im"' + img + '>' + (img ? '' : esc((p.marka || p.domena || '?').charAt(0).toUpperCase())) + '</div><div><b>' + esc(p.nazwa) + '</b><div class="meta">' + esc(meta) + '</div><div class="st ' + stan + '">' + esc(tekst) + '</div></div></div>';
  }
  function rozpoznaj(d) {
    var url = $('input', d).value.trim();
    if (!url) { $('.out', d).innerHTML = ''; d._p = null; suma(); return; }
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    var g = zgadnijZAdresu(url);
    if (!g || !/\./.test(g.domena)) { $('.out', d).innerHTML = '<div class="prod"><div class="im">!</div><div><b>' + esc(T('link.bad')) + '</b><div class="st warn">' + esc(T('link.bad2')) + '</div></div></div>'; d._p = null; suma(); return; }
    d._p = g;
    auto(g);
    if (cache[g.url]) { d._p = cache[g.url]; karta(d, d._p, 'ok', 'r.ok'); auto(d._p); suma(); return; }
    if (!ENDPOINT) { karta(d, g, 'wait', DEMO ? 'r.demo' : 'r.later'); suma(); return; }
    karta(d, g, 'wait', 'r.wait');
    fetch(ENDPOINT + '?a=rozpoznaj&u=' + encodeURIComponent(g.url)).then(function (r) { return r.json(); }).then(function (res) {
      if ($('input', d).value.trim().replace(/^(?!https?:\/\/)/i, 'https://') !== url) return;
      if (res && res.ok && res.produkt) {
        var p = res.produkt;
        p.kategoria = p.kategoria || g.kategoria; p.marka = p.marka || g.marka;
        cache[g.url] = p; d._p = p; auto(p);
        karta(d, p, p.zrodlo === 'adres' ? 'warn' : 'ok', p.zrodlo === 'adres' ? 'r.nodetail' : 'r.ok');
      } else karta(d, g, 'warn', (res && res.error) || 'r.fail');
      suma();
    }).catch(function () { karta(d, g, 'warn', 'r.fail'); });
    suma();
  }
  // Rozpoznany produkt zaznacza swoją kategorię i markę.
  function auto(p) {
    if (p.kategoria) { var k = $('#kat input[value="' + p.kategoria + '"]'); if (k) k.checked = true; }
    if (p.marka) dodajMarke(p.marka, true);
    zapisz();
  }

  /* ---------- stan, szkic, podsumowanie ---------- */
  var vals = function (n) { return $$('input[name="' + n + '"]:checked').map(function (i) { return i.value; }); };
  function stan() {
    return {
      kategorie: vals('kat'), marki: vals('marka'), modele: $('#modele').value.trim(),
      linki: $$('.link-row input').map(function (i) { return i.value.trim(); }).filter(Boolean),
      styl: vals('styl'), poziom: vals('poziom')[0] || '', uwagi: $('#uwagi').value.trim(),
      nick: $('#nick').value.trim(), email: $('#email').value.trim(), zgoda: $('#zgoda').checked
    };
  }
  function zapisz() { try { localStorage.setItem(KEY, JSON.stringify(stan())); } catch (e) {} suma(); }
  function wczytaj() {
    var s;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    s = s || {};
    (s.marki || []).forEach(function (m) { dodajMarke(m, true); });
    ['kat', 'styl', 'poziom'].forEach(function (n) {
      var src = n === 'kat' ? s.kategorie : n === 'styl' ? s.styl : [s.poziom];
      (src || []).forEach(function (v) { $$('input[name="' + n + '"]').forEach(function (i) { if (i.value === v) i.checked = true; }); });
    });
    $('#modele').value = s.modele || ''; $('#uwagi').value = s.uwagi || '';
    $('#nick').value = s.nick || ''; $('#email').value = s.email || ''; $('#zgoda').checked = !!s.zgoda;
    var l = (s.linki || []).slice(0, 8);
    if (!l.length) wiersz(); else l.forEach(function (u) { wiersz(u); });
  }
  function suma() {
    var s = stan(), parts = [];
    var ile = function (n, k) { if (n) parts.push(n + ' ' + I.n(n, k)); };
    ile(s.kategorie.length, 'u.kat');
    ile(s.marki.length, 'u.mar');
    ile(s.modele ? s.modele.split(/\n+/).filter(function (x) { return x.trim(); }).length : 0, 'u.mod');
    ile(s.linki.length, 'u.link');
    $('#sum').textContent = parts.length ? T('sum.pre') + parts.join(', ') : T('sum.none');
    if (!wyslane) $('#mbar-l').textContent = parts.length ? parts.join(' · ') : T('mbar.def');
    $$('.hot').forEach(function (h) { h.setAttribute('aria-pressed', s.kategorie.indexOf(h.dataset.kat) >= 0 ? 'true' : 'false'); });
  }
  $('#form').addEventListener('change', zapisz);
  $('#form').addEventListener('input', function (e) { if (e.target.tagName === 'TEXTAREA' || e.target.id === 'nick' || e.target.id === 'email') zapisz(); });

  /* ---------- wysyłka ---------- */
  var wyslane = false;
  var cichy = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Przejście formularz → podziękowanie przez View Transitions (gdzie przeglądarka je ma).
  function vt(fn) {
    if (document.startViewTransition && !cichy) document.startViewTransition(fn);
    else fn();
  }
  // msg: klucz słownika albo tekst z serwera.
  function blad(msg, el) {
    var e = $('#err');
    e.dataset.k = msg || '';
    e.textContent = msg ? T(msg) : ''; e.hidden = !msg;
    if (msg && el) el.focus();
    else if (msg) e.scrollIntoView({ block: 'center', behavior: cichy ? 'auto' : 'smooth' });
  }
  var sendTxt = $('#send span'), wysylam = false;
  $('#form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var s = stan();
    blad('');
    if (!s.kategorie.length && !s.marki.length && !s.modele && !s.linki.length) return blad('e.empty', $('#kat input'));
    if (!s.email) return blad('e.nomail', $('#email'));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.email)) return blad('e.mail', $('#email'));
    var body = {
      kategorie: s.kategorie.map(function (k) { return KAT_NAZWA[k] || k; }), marki: s.marki, modele: s.modele,
      linki: $$('.link-row').map(function (d) { return d._p ? { url: d._p.url, nazwa: d._p.nazwa, marka: d._p.marka || '', kategoria: KAT_NAZWA[d._p.kategoria] || '' } : null; }).filter(Boolean),
      styl: s.styl, poziom: s.poziom, uwagi: s.uwagi, nick: s.nick, email: s.email, zgoda: s.zgoda, jezyk: I.lang(),
      hp: $('#hp').value, czas: Math.round((Date.now() - t0) / 1000),
      zrodlo: ('lang:' + I.lang() + (location.pathname.length > 1 ? ' path:' + location.pathname.slice(0, 40) : '') + ' ' + (location.search || '').slice(0, 200) + (document.referrer ? ' ref:' + document.referrer.slice(0, 120) : '')).trim()
    };
    var btn = $('#send');
    btn.disabled = true; btn.classList.add('busy'); wysylam = true; sendTxt.textContent = T('sending');
    var req = ENDPOINT
      ? fetch(ENDPOINT, { method: 'POST', body: JSON.stringify(body), redirect: 'follow' }).then(function (r) { return r.json(); })
      : DEMO ? new Promise(function (ok) { setTimeout(function () { ok({ ok: true, demo: true }); }, 700); })
        : Promise.resolve({ ok: false, error: 'e.soon' });
    req.then(function (res) {
      if (!res || !res.ok) throw new Error((res && res.error) || 'e.send');
      wyslane = true;
      try { localStorage.removeItem(KEY); } catch (e) {}
      vt(function () {
        var id = $('#done-id');
        id.dataset.demo = res.demo ? '1' : '';
        id.textContent = res.demo ? T('demo.id') : (res.id || '');
        $('#done-mail').textContent = s.email;
        $('#form').hidden = true; $('#done').hidden = false;
        mbarTryb();
      });
      $('#done').focus({ preventScroll: true });
      $('#karta').scrollIntoView({ block: 'start', behavior: cichy ? 'auto' : 'smooth' });
      ranking();
    }).catch(function (e) { blad(e.message); }).then(function () { btn.disabled = false; btn.classList.remove('busy'); wysylam = false; sendTxt.textContent = T('send'); });
  });
  if ($('#again')) $('#again').addEventListener('click', function () {
    wyslane = false;
    vt(function () {
      $('#form').reset(); $('#linki').innerHTML = ''; wiersz(); suma();
      $('#done').hidden = true; $('#form').hidden = false; t0 = Date.now();
      mbarTryb();
    });
    $('#kat input').focus();
  });
  $('#share').addEventListener('click', function () {
    var data = { title: 'Gniazdo LAB', text: T('share.text'), url: location.origin + location.pathname.replace(/index\.html$/, '') };
    if (navigator.share) navigator.share(data).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(data.url).then(function () { toast(T('share.ok')); });
  });

  /* ---------- pasek na telefonie: przy formularzu wysyła, po wysłaniu prowadzi do rankingu ---------- */
  var mGo = $('#mbar-go'), wForm = false;
  function mbarTryb() {
    if (!mGo) return;
    if (wyslane) { $('#mbar-l').textContent = T('mbar.thx'); mGo.textContent = T('cta.queue'); mGo.setAttribute('href', '#ranking'); return; }
    mGo.textContent = wForm ? T('mbar.send') : T('cta.short');
    mGo.setAttribute('href', '#zglos');
    suma();
  }
  if (mGo) {
    mGo.addEventListener('click', function (e) {
      if (!wForm || wyslane || $('#form').hidden) return;
      e.preventDefault();
      if ($('#form').requestSubmit) $('#form').requestSubmit(); else $('#send').click();
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { wForm = en[0].isIntersecting; mbarTryb(); }, { rootMargin: '-35% 0px -35% 0px' }).observe($('#karta'));
    }
  }

  /* ---------- ranking ---------- */
  var PRZYKLAD = {
    zgloszen: 1284, produktow: 173, marek: 41,
    kategorie: [['Deski', 612], ['Gogle', 377], ['Kurtki', 341], ['Wiązania', 298], ['Buty', 254], ['Rękawice', 131]],
    marki: [['Burton', 402], ['Jones', 288], ['Lib Tech', 241], ['Union', 199], ['Oakley', 164], ['Capita', 151]],
    produkty: [
      { nazwa: 'Jones Mountain Twin', marka: 'Jones', kategoria: 'Deski', glosy: 96 },
      { nazwa: 'Burton Custom', marka: 'Burton', kategoria: 'Deski', glosy: 81 },
      { nazwa: 'Union Strata', marka: 'Union', kategoria: 'Wiązania', glosy: 64 },
      { nazwa: 'Oakley Flight Deck', marka: 'Oakley', kategoria: 'Gogle', glosy: 59 },
      { nazwa: 'Lib Tech Orca', marka: 'Lib Tech', kategoria: 'Deski', glosy: 47 },
      { nazwa: '686 GORE-TEX Core', marka: '686', kategoria: 'Kurtki', glosy: 38 }
    ]
  };
  // Arkusz podaje polskie nazwy kategorii; na stronie pokazujemy je w bieżącym języku.
  var KAT_KLUCZ = {};
  Object.keys(KAT_NAZWA).forEach(function (k) { KAT_KLUCZ[KAT_NAZWA[k]] = k; });
  var katTxt = function (n) { return KAT_KLUCZ[n] ? T('k.' + KAT_KLUCZ[n]) : n; };
  function bars(el, rows, kat) {
    if (!rows || !rows.length) { el.innerHTML = '<li class="empty">' + esc(T('rank.empty')) + '</li>'; return; }
    var max = rows[0][1] || 1;
    el.innerHTML = rows.map(function (r) { return '<li><span>' + esc(kat ? katTxt(r[0]) : r[0]) + '</span><span class="b"><i style="--w:' + (r[1] / max).toFixed(3) + '"></i></span><span class="v">' + pl(r[1]) + '</span></li>'; }).join('');
  }
  // data-v czyta fx.js, żeby policzyć liczby w górę przy pierwszym pokazaniu.
  function liczniki(d) {
    [['#k-zgl', d.zgloszen], ['#k-prod', d.produktow], ['#k-mar', d.marek]].forEach(function (x) {
      var el = $(x[0]);
      el.dataset.v = x[1] || 0;
      if (!el.dataset.anim) el.textContent = pl(x[1] || 0);
    });
    if (PRZYKLADY && !$('.report .demo-badge')) $('.live').insertAdjacentHTML('afterend', '<p class="demo"><span class="demo-badge">' + esc(T('demo')) + '</span></p>');
  }
  var ostatnie = null;
  function rysuj(d, demo) {
    ostatnie = [d, demo];
    liczniki(d);
    bars($('#r-kat'), d.kategorie, true); bars($('#r-mar'), d.marki);
    var p = d.produkty || [];
    $('#r-prod').innerHTML = p.length ? p.map(function (x, i) {
      var img = x.obraz && /^https:\/\//.test(x.obraz) ? ' style="background-image:url(\'' + esc(x.obraz).replace(/'/g, '%27') + '\')"' : '';
      return '<li><span class="pos">' + (i < 9 ? '0' : '') + (i + 1) + '</span><span class="im"' + img + '>' + (img ? '' : esc(String(x.marka || x.nazwa || '?').charAt(0).toUpperCase())) + '</span><span class="t"><b>' + esc(x.nazwa) + '</b><small>' + esc([x.marka, x.kategoria && katTxt(x.kategoria)].filter(Boolean).join(' · ')) + '</small></span><span class="v">' + pl(x.glosy) + '<small>' + esc(I.n(x.glosy, 'u.vote')) + '</small></span>' + (window.LAB_SHOP ? window.LAB_SHOP(x, I.lang()) : '') + '</li>';
    }).join('') : '<li class="empty">' + esc(T('rank.noprod')) + '</li>';
    $('#rank-note').innerHTML = esc(T('rank.note')) + (demo ? ' <span class="demo-badge">' + esc(T('demo')) + '</span>' : ' ' + esc(T('rank.vote')));
  }
  function ranking() {
    if (!ENDPOINT) { rysuj(PRZYKLAD, true); return; }
    fetch(ENDPOINT + '?a=ranking').then(function (r) { return r.json(); }).then(function (d) { if (d && d.ok) rysuj(d); else rysuj({}); }).catch(function () { rysuj({}); });
  }

  /* ---------- zmiana języka bez przeładowania ---------- */
  document.addEventListener('lab:lang', function () {
    etykiety();
    $$('.link-row').forEach(function (d, i) {
      var inp = $('input', d);
      inp.placeholder = T('link.ph');
      $('button', d).setAttribute('aria-label', T('link.del'));
      if (d._p && d._k) karta(d, d._p, d._k[0], d._k[1]);
      else if (inp.value.trim()) rozpoznaj(d);
    });
    var e = $('#err'); if (!e.hidden && e.dataset.k) e.textContent = T(e.dataset.k);
    if (!wysylam) sendTxt.textContent = T('send');
    var id = $('#done-id'); if (id.dataset.demo) id.textContent = T('demo.id');
    $$('.report .demo-badge').forEach(function (b) { b.textContent = T('demo'); });
    if (ostatnie) rysuj(ostatnie[0], ostatnie[1]);
    suma(); mbarTryb();
  });

  wczytaj(); suma(); ranking();
})();
