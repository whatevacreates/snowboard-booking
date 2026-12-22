/* Gniazdo LAB: padający śnieg (snow.js) i przycisk SNOW OFF / SNOW ON, jak na stronie Wojtka;
   na końcu: pasek na dole telefonu (#mbar) chowa się, gdy widać stopkę.
   Tylko wygląd: formularz, ranking, treść paska i języki obsługują app.js, fx.js i i18n.js. */
(function () {
  'use strict';
  var pasek = document.getElementById('mbar'), stopka = document.querySelector('.foot');
  if (!pasek || !stopka || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(function (en) { pasek.classList.toggle('mbar--off', en[0].isIntersecting); }).observe(stopka);
})();

(function () {
  'use strict';
  var btn = document.getElementById('snowbtn'), txt = document.getElementById('snowtxt'), canvas = document.getElementById('snowfall');
  if (!btn || !txt || !canvas) return;
  var T = window.LAB_I18N ? window.LAB_I18N.t : function (k) { return k === 'snow.on' ? 'SNOW ON · SNOW ON · ' : 'SNOW OFF · SNOW OFF · '; };
  var cichy = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var pada = !cichy, platki = null;
  try { if (localStorage.getItem('gniazdo-lab-snow') === 'off') pada = false; } catch (e) {}
  if (!cichy && window.startSnow) platki = window.startSnow(canvas);
  function napis() {
    txt.textContent = T(pada ? 'snow.off' : 'snow.on');
    btn.setAttribute('aria-pressed', String(!pada));
  }
  function snieg(on, zapisz) {
    pada = on;
    if (platki) platki.setStill(!on);
    napis();
    if (zapisz) { try { localStorage.setItem('gniazdo-lab-snow', on ? 'on' : 'off'); } catch (e) {} }
  }
  btn.addEventListener('click', function () { snieg(!pada, true); });
  document.addEventListener('lab:lang', napis);
  snieg(pada, false);

  // Na telefonie przycisk chowa się, gdy na ekranie jest formularz (styl .snowbtn--off działa tylko poniżej 900px).
  var karta = document.getElementById('karta');
  if (karta && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (w) { btn.classList.toggle('snowbtn--off', w[0].isIntersecting); }, { rootMargin: '0px 0px -25% 0px' }).observe(karta);
  }

  // Na każdej szerokości: przycisk usuwa się z drogi, gdy wypadłby na przyciski w hero albo na podpis Wojtka
  // (na niskich laptopach i telefonach stoją one przy dolnej krawędzi ekranu). Wraca, gdy się przewinie dalej.
  var przeszkody = [].slice.call(document.querySelectorAll('.hero__ctas > a, .hero__text .who'));
  var zaplanowane = false;
  function koliduje(a, b) { return !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom); }
  function sprawdz() {
    zaplanowane = false;
    var r = btn.getBoundingClientRect(), z = false;
    for (var i = 0; i < przeszkody.length && !z; i++) z = koliduje(r, przeszkody[i].getBoundingClientRect());
    btn.classList.toggle('snowbtn--away', z);
  }
  function zaplanuj() { if (!zaplanowane) { zaplanowane = true; requestAnimationFrame(sprawdz); } }
  if (przeszkody.length) {
    addEventListener('scroll', zaplanuj, { passive: true });
    addEventListener('resize', zaplanuj);
    addEventListener('load', zaplanuj);
    // hero wjeżdża (przesunięcie i pojawianie się), fonty zmieniają wysokość tekstu: sprawdź, gdy skończą
    var hero = document.querySelector('.hero');
    if (hero) { hero.addEventListener('transitionend', zaplanuj); hero.addEventListener('animationend', zaplanuj); }
    if ('ResizeObserver' in window) { var tekst = document.querySelector('.hero__text'); if (tekst) new ResizeObserver(zaplanuj).observe(tekst); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(zaplanuj);
    zaplanuj();
  }

  // pętla z poręczą przy FAQ: gra tylko, gdy widać ją na ekranie, i nigdy przy ograniczeniu ruchu (wtedy zostaje kadr z plakatu)
  var klip = document.querySelector('.clip video');
  if (klip && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    new IntersectionObserver(function (w) {
      if (w[0].isIntersecting) { var p = klip.play(); if (p && p.catch) p.catch(function () {}); } else klip.pause();
    }, { threshold: .25 }).observe(klip);
  }
})();
