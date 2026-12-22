/* Gniazdo LAB: ruch na stronie. Wejścia sekcji, liczniki, historia z przypiętym zdjęciem, pas kategorii.
   Bez bibliotek. Paralaksę robi CSS (animation-timeline), tu tylko to, czego CSS sam nie umie. */
(function () {
  'use strict';
  window.LABFX = true;

  var d = document.documentElement;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var ruch = d.classList.contains('fx'); // false przy prefers-reduced-motion
  var IO = 'IntersectionObserver' in window;
  var pl = function (n) { return window.LAB_I18N ? LAB_I18N.num(n) : String(n); };

  /* ---------- nagłówek: matowe tło po zjechaniu, chowa się przy przewijaniu w dół ---------- */
  var top = $('#top'), lastY = window.scrollY, ticking = false;
  function naglowek() {
    var y = window.scrollY;
    top.classList.toggle('solid', y > 24);
    if (Math.abs(y - lastY) > 6) {
      top.classList.toggle('away', y > lastY && y > 640 && !top.contains(document.activeElement));
      lastY = y;
    }
    ticking = false;
  }
  if (top) {
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(naglowek); } }, { passive: true });
    naglowek();
  }

  /* ---------- historia „Jak to działa”: krok w środku ekranu wybiera zdjęcie ---------- */
  var steps = $$('#steps .step'), phs = $$('#frame .ph'), slot = $('#frame-n');
  function krok(i) {
    steps.forEach(function (s, j) { s.classList.toggle('on', j === i); });
    phs.forEach(function (p, j) { p.classList.toggle('on', j <= i); });
    if (slot) slot.style.setProperty('--n', i);
  }
  if (IO && steps.length) {
    var so = new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (e.isIntersecting) krok(steps.indexOf(e.target)); });
    }, { rootMargin: '-45% 0px -45% 0px' });
    steps.forEach(function (s) { so.observe(s); });
  }

  if (!ruch || !IO) return;

  /* ---------- nagłówki słowo po słowie ---------- */
  var nr;
  function rozbij(node) {
    Array.prototype.slice.call(node.childNodes).forEach(function (n) {
      if (n.nodeType === 3) {
        var frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(function (cz) {
          if (!cz) return;
          if (/^\s+$/.test(cz)) { frag.appendChild(document.createTextNode(cz)); return; }
          var w = document.createElement('span'), s = document.createElement('span');
          w.className = 'w'; s.textContent = cz; s.style.setProperty('--i', nr++);
          w.appendChild(s); frag.appendChild(w);
        });
        n.parentNode.replaceChild(frag, n);
      } else if (n.nodeType === 1) rozbij(n);
    });
  }
  $$('[data-split]').forEach(function (h) { nr = 0; rozbij(h); });
  // Po zmianie języka nagłówki dostają nowy tekst bez podziału na słowa: dzielimy je jeszcze raz.
  document.addEventListener('lab:lang', function () {
    $$('[data-split]').forEach(function (h) { if (!h.querySelector('.w')) { nr = 0; rozbij(h); } });
  });

  /* ---------- wejścia przy przewijaniu ---------- */
  var ro = new IntersectionObserver(function (en) {
    en.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      ro.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.01 });
  $$('[data-r], [data-split], #rank, #road').forEach(function (el) { ro.observe(el); });

  /* ---------- start hero: po fontach i zdjęciu, najpóźniej po 650 ms ---------- */
  var hero = $('#hero'), img = $('#stol img'), poszlo = false;
  function start() { if (poszlo) return; poszlo = true; requestAnimationFrame(function () { hero.classList.add('go'); }); }
  if (hero) {
    var czeka = [];
    if (document.fonts && document.fonts.ready) czeka.push(document.fonts.ready);
    if (img && img.decode) czeka.push(img.decode().catch(function () {}));
    Promise.all(czeka).then(start, start);
    setTimeout(start, 650);
  }

  /* ---------- liczniki liczą w górę przy pierwszym pokazaniu ---------- */
  var live = $('.live');
  function licz(el) {
    var t0 = performance.now(), dur = 1700;
    el.dataset.anim = '1';
    (function f(t) {
      var cel = Number(el.dataset.v || 0), p = Math.min(1, (t - t0) / dur);
      var e = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
      el.textContent = pl(Math.round(cel * e));
      if (p < 1) requestAnimationFrame(f); else { delete el.dataset.anim; el.textContent = pl(cel); }
    })(t0);
  }
  if (live) {
    var lo = new IntersectionObserver(function (en) {
      if (!en[0].isIntersecting) return;
      lo.disconnect();
      $$('dt', live).forEach(function (dt, i) { setTimeout(function () { licz(dt); }, i * 90); });
    }, { rootMargin: '0px 0px -12% 0px' });
    lo.observe(live);
  }

  /* ---------- pas kategorii: stały bieg, przyspiesza i zmienia kierunek z przewijaniem ---------- */
  var mq = $('#mq');
  if (mq) {
    var x = 0, kier = -1, boost = 0, py = window.scrollY, pt = performance.now(), widac = false, raf = 0, polowa = 0;
    var mierz = function () { polowa = mq.scrollWidth / 2; };
    mierz();
    window.addEventListener('resize', mierz);
    document.addEventListener('lab:lang', function () { requestAnimationFrame(mierz); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(mierz);
    var krokMq = function (t) {
      var dt = Math.min(64, t - pt) / 1000; pt = t;
      var y = window.scrollY, v = (y - py) / Math.max(dt, 0.001); py = y;
      if (Math.abs(v) > 30) { kier = v > 0 ? -1 : 1; boost = Math.min(1100, Math.max(boost, Math.abs(v) * 0.35)); }
      boost *= Math.pow(0.04, dt); // wygasa w ok. sekundę
      x += kier * (46 + boost) * dt;
      if (polowa) { if (x <= -polowa) x += polowa; if (x > 0) x -= polowa; }
      mq.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)';
      raf = widac ? requestAnimationFrame(krokMq) : 0;
    };
    new IntersectionObserver(function (en) {
      widac = en[0].isIntersecting;
      if (widac && !raf) { pt = performance.now(); py = window.scrollY; raf = requestAnimationFrame(krokMq); }
    }).observe(mq.parentNode);
  }
})();
