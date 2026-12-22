/* Gniazdo LAB: trzy liczby pod hero (zgłoszenia, produkty, marki) liczą się raz od zera do wyniku,
   kiedy wjadą na ekran. Tylko wygląd: prawdziwą wartość wpisują app.js (dataset.v i tekst) i fx.js.
   Ten skrypt ich nie dotyka. Obok każdej liczby stawia własną kopię (span.licz, aria-hidden),
   a prawdziwy tekst robi się przezroczysty, więc czytniki ekranu i testy zawsze widzą tekst z app.js.
   Żeby nic nie drgało: Schabo ma cyfry różnej szerokości (1 jest wąska, 4 szeroka), więc każda cyfra
   dostaje stałe pudełko, liczba stoi przy prawej krawędzi, a całość ma od początku szerokość wyniku.
   Bez ruchu (prefers-reduced-motion) nic nie robi: od razu widać wynik. */
(function () {
  'use strict';
  var d = document.documentElement;
  if (!d.classList.contains('fx') || !('IntersectionObserver' in window)) return;
  var live = document.querySelector('.live');
  if (!live) return;
  var liczby = [].slice.call(live.querySelectorAll('dt.num'));
  if (!liczby.length) return;
  var fmt = function (n) { return window.LAB_I18N ? window.LAB_I18N.num(n) : String(n); };
  var CZAS = 1600, ODSTEP = 120; // ms na jedną liczbę, opóźnienie między kolejnymi
  var start = null;              // chwila startu; null = jeszcze nie wjechały na ekran

  var kopie = liczby.map(function (el) {
    var k = document.createElement('span');
    k.className = 'licz';
    k.setAttribute('aria-hidden', 'true');
    el.parentNode.insertBefore(k, el.nextSibling);
    return k;
  });
  // cyfra w stałym pudełku, przecinek i spacja (1,250 / 1 250) w swojej szerokości
  function html(t) {
    return t.replace(/./g, function (c) {
      if (/\d/.test(c)) return '<i>' + c + '</i>';
      return '<b>' + (c === ' ' || c === ' ' || c === ' ' ? '&nbsp;' : c) + '</b>';
    });
  }
  function ustaw(i, n) {
    var t = fmt(n), k = kopie[i];
    if (k.getAttribute('data-n') !== t) { k.setAttribute('data-n', t); k.innerHTML = html(t); }
  }
  function przygotuj() {
    liczby.forEach(function (el, i) {
      var cel = Number(el.dataset.v);
      if (el.dataset.v == null || !isFinite(cel)) return;
      var k = kopie[i];
      var teraz = k.getAttribute('data-n');
      ustaw(i, cel);                         // zmierz szerokość wyniku
      k.style.width = '';
      var w = Math.ceil(k.getBoundingClientRect().width);
      k.style.width = w + 'px';
      el.style.minWidth = w + 'px';
      el.classList.add('scrub');
      live.classList.add('liczy');
      if (start === null) ustaw(i, 0);
      else if (teraz !== null) { k.setAttribute('data-n', ''); }
    });
    if (start !== null) requestAnimationFrame(klatka);
  }
  function klatka(t) {
    var dalej = false;
    liczby.forEach(function (el, i) {
      var cel = Number(el.dataset.v);
      if (el.dataset.v == null || !isFinite(cel)) return;
      var p = Math.min(1, Math.max(0, (t - start - i * ODSTEP) / CZAS));
      var e = 1 - Math.pow(1 - p, 3); // szybko na początku, łagodnie do wyniku
      ustaw(i, p === 1 ? cel : Math.round(cel * e));
      if (p < 1) dalej = true;
    });
    if (dalej) requestAnimationFrame(klatka);
  }

  przygotuj();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(przygotuj); // szerokość po wczytaniu Schabo
  // nowe dane z API, zmiana języka (1,250 / 1 250) albo szerokości ekranu: nowa szerokość pudełek
  new MutationObserver(przygotuj).observe(live, { subtree: true, attributes: true, attributeFilter: ['data-v'] });
  document.addEventListener('lab:lang', przygotuj);
  addEventListener('resize', przygotuj);

  var io = new IntersectionObserver(function (w) {
    if (!w[0].isIntersecting) return;
    io.disconnect();
    start = performance.now();
    requestAnimationFrame(klatka);
  }, { threshold: 0.6 });
  io.observe(live);
})();
