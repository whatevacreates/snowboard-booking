/* Gniazdo LAB: wszystkie teksty strony. Klucz → [polski, angielski]. Polski jest domyślny.
   HTML jest po polsku; elementy z data-t biorą tekst stąd, data-ta ustawia atrybuty ("placeholder:klucz|aria-label:klucz").
   Wybór z przełącznika PL/EN zostaje w localStorage, ?lang=en w adresie ma pierwszeństwo.
   Zgodnie z resztą strony Wojtka: bez kropek na końcu nagłówków i krótkich tekstów. */
(function () {
  'use strict';
  var KEY = 'wp-lang'; // shared with the main site, so the choice carries over

  var S = {
    title: ['Gniazdo LAB · Ty wybierasz sprzęt, Wojtek go testuje', 'Gniazdo LAB · You pick the gear, Wojtek tests it'],
    desc: ['Wskaż deski, wiązania, buty, ciuchy i akcesoria, które Wojtek „Gniazdo” Pawlusiak ma przetestować. Z Twoimi zgłoszeniami pójdzie do marek, a wyniki pokaże szczerze, z liczbami i kodem GNIAZDO', 'Pick the snowboards, bindings, boots, outerwear and accessories Wojtek “Gniazdo” Pawlusiak should test. He takes your votes to the brands and publishes honest results, with numbers and the GNIAZDO code'],
    skip: ['Przejdź do formularza', 'Skip to the form'],
    'nav.jak': ['Jak to działa', 'How it works'],
    'nav.rank': ['Kolejka', 'Queue'],
    'nav.rules': ['Zasady', 'Rules'],
    'nav.road': ['Etapy', 'Roadmap'],
    'nav.faq': ['FAQ', 'FAQ'],
    'cta.short': ['Zgłoś sprzęt', 'Suggest gear'],
    'pill.b': ['Zgłoszenia otwarte', 'Submissions open'],
    'pill.s': ['Sezon 2026/27', 'Season 2026/27'],
    'h1.1': ['Ty wybierasz sprzęt', 'You pick the gear'],
    'h1.2': ['Wojtek go testuje', 'Wojtek tests it'],
    lead: ['Wskaż deski, wiązania, buty, kurtki i gogle, które chcesz zobaczyć w akcji. Wojtek pójdzie z Twoimi zgłoszeniami do marek, przetestuje sprzęt w górach i pokaże wyniki. Szczerze, z liczbami i z kodem <b>GNIAZDO</b> na koniec', 'Point to the boards, bindings, boots, jackets and goggles you want to see in action. Wojtek takes your picks to the brands, tests the gear in the mountains and shows the results. Honestly, with numbers, and with the code <b>GNIAZDO</b> at the end'],
    'cta.long': ['Zgłoś sprzęt w 60 sekund', 'Suggest gear in 60 seconds'],
    who: ['Testuje Wojtek „Gniazdo” Pawlusiak', 'Tested by Wojtek “Gniazdo” Pawlusiak'],
    'stol.alt': ['Sprzęt snowboardowy ułożony na śniegu: deska, wiązania, buty, gogle, kask, rękawice, czapka, kurtka, detektor lawinowy i kamera', 'Snowboard gear laid out on the snow: board, bindings, boots, goggles, helmet, gloves, beanie, jacket, avalanche beacon and camera'],
    'stol.cap': ['Kliknij sprzęt, który Wojtek ma przetestować. Trafi prosto do Twojego zgłoszenia', 'Tap the gear Wojtek should test. It goes straight into your pick'],
    band: ['Kolejka testów w liczbach', 'The test queue in numbers'],
    'live.1': ['zgłoszeń', 'picks'],
    'live.2': ['produktów w kolejce', 'products in the queue'],
    'live.3': ['marek', 'brands'],
    e1: ['01 · Jak to działa', '01 · How it works'],
    'h.jak': ['Od zgłoszenia do wyniku testu', 'From your pick to the test result'],
    'st1.h': ['Zgłaszasz', 'You suggest'],
    'st1.p': ['Wybierasz kategorie i marki, wpisujesz modele albo wklejasz linki do produktów', 'Choose categories and brands, type in models or paste product links'],
    'st2.h': ['Społeczność głosuje', 'The community votes'],
    'st2.p': ['Każde potwierdzone zgłoszenie dokłada głos. Kolejka pokazuje, na co czeka najwięcej osób', 'Every confirmed pick adds a vote. The queue shows what most people are waiting for'],
    'st3.h': ['Wojtek idzie do marek', 'Wojtek goes to the brands'],
    'st3.p': ['Z liczbami w ręku: „412 osób chce zobaczyć test Twojej deski”. Prosi o sprzęt do testu, nie o recenzję na zamówienie', 'With numbers in hand: “412 people want to see your board tested.” He asks for gear to test, not for a paid review'],
    'st4.h': ['Test i wyniki', 'Test and results'],
    'st4.p': ['Ten sam protokół dla każdego produktu, ocena 0–10, porównanie z konkurencją i link do zakupu z kodem GNIAZDO', 'The same protocol for every product, a 0–10 score, a comparison with rivals and a link to buy with the GNIAZDO code'],
    e2: ['02 · Zgłoszenie', '02 · Your pick'],
    'h.form': ['Co Wojtek ma przetestować?', 'What should Wojtek test?'],
    'form.p': ['Zaznacz tyle, ile chcesz. Wystarczy jedna kategoria albo jeden link. Im konkretniej, tym mocniejszy argument dla marki', 'Pick as much as you like. One category or one link is enough. The more specific you are, the stronger the case for the brand'],
    'mini.1': ['Bez zakładania konta', 'No account needed'],
    'mini.2': ['Głos potwierdzasz e-mailem', 'Email confirms your vote'],
    'tester.alt': ['Wojtek z deską', 'Wojtek with his board'],
    'tester.s': ['25 lat na desce: puch, park i ulica', '25 years on a board: powder, park and street'],
    l1: ['Jaki sprzęt?', 'What gear?'],
    l2: ['Jakie marki?', 'Which brands?'],
    'brands.hint': ['Najczęściej wybierane. Brakuje Twojej? Wpisz ją niżej', 'The most picked. Missing yours? Type it below'],
    'brand.ph': ['Wpisz markę, np. Korua', 'Type a brand, e.g. Korua'],
    'brand.add': ['Dodaj', 'Add'],
    l3: ['Modele i linki', 'Models and links'],
    opt: ['opcjonalnie', 'optional'],
    'models.l': ['Modele', 'Models'],
    'models.ph': ['Każdy model w nowej linii, np.\nJones Mountain Twin 2027\nUnion Strata', 'One model per line, e.g.\nJones Mountain Twin 2027\nUnion Strata'],
    'links.l': ['Linki do produktów', 'Product links'],
    'links.hint': ['Wklej link ze sklepu albo strony marki', 'Paste a link from a shop or a brand site'],
    'links.add': ['+ Kolejny link', '+ Another link'],
    l4: ['O Tobie', 'About you'],
    'style.l': ['Jak jeździsz?', 'How do you ride?'],
    'level.l': ['Poziom', 'Level'],
    'notes.l': ['Co Wojtek ma sprawdzić szczególnie?', 'Anything Wojtek should check in particular?'],
    'notes.ph': ['Np. czy kurtka trzyma ciepło na wyciągu przy -15°C', 'E.g. does the jacket stay warm on the chairlift at -15°C'],
    l5: ['Potwierdź zgłoszenie', 'Confirm your pick'],
    'nick.l': ['Imię lub ksywka', 'Name or nickname'],
    'email.l': ['E-mail', 'Email'],
    req: ['obowiązkowo', 'required'],
    'email.h': ['Wyślemy Ci link do potwierdzenia. W rankingu liczą się tylko potwierdzone zgłoszenia', 'We’ll send you a link to confirm. Only confirmed picks count in the ranking'],
    consent: ['Zapisz mnie na wyniki: e-mail, gdy zgłoszony sprzęt zostanie przetestowany, i nowości z testów Gniazdo LAB. Wypiszesz się jednym kliknięciem', 'Sign me up for the results: an email when the gear I suggested has been tested, plus Gniazdo LAB news. Unsubscribe in one click'],
    send: ['Wyślij zgłoszenie', 'Send my pick'],
    legal: ['Wysyłając, zgadzasz się na zapisanie zgłoszenia i pokazanie go w zbiorczym rankingu (bez imienia i e-maila). E-mail służy do potwierdzenia, a do wysyłki wyników tylko po zaznaczeniu zgody. Szczegóły w <a href="#faq-dane">FAQ o danych</a>', 'By sending, you agree that your pick is stored and shown in the overall ranking (without your name or email). We use your email to confirm the pick, and to send results only if you tick the box. Details in the <a href="#faq-dane">data FAQ</a>'],
    'done.h': ['Prawie gotowe. Sprawdź skrzynkę', 'Almost there. Check your inbox'],
    'done.p': ['W międzyczasie wyślij link znajomym z deski. Im więcej głosów na dany sprzęt, tym mocniejszy argument, gdy Wojtek będzie rozmawiał z marką', 'Meanwhile, send the link to your riding friends. The more votes a product gets, the stronger Wojtek’s case with the brand'],
    share: ['Udostępnij', 'Share'],
    e3: ['03 · Kolejka testów', '03 · Test queue'],
    'h.rank': ['Na co czeka społeczność', 'What riders are waiting for'],
    'r.kat': ['Kategorie', 'Categories'],
    'r.mar': ['Marki', 'Brands'],
    'r.prod': ['Produkty', 'Products'],
    e4: ['04 · Zasady', '04 · Rules'],
    'h.rules': ['Zasady uczciwego testu', 'Rules of a fair test'],
    'rules.sub': ['Gdy sezon się rozkręci, Wojtek zwróci się do marek z najwyższą liczbą głosów i pokaże im, ile osób czeka na test. Nie każda marka się zgodzi, ale o każdej odpowiedzi dowiesz się tutaj', 'Once the season gets going, Wojtek approaches the brands with the most votes and shows them how many people are waiting. Not every brand will say yes, but you’ll see every answer here'],
    rule1: ['<b>Marka nie widzi werdyktu przed publikacją</b> i nie może go zmienić', '<b>The brand doesn’t see the verdict before it’s published</b> and can’t change it'],
    rule2: ['<b>Ten sam protokół prób</b> dla każdego produktu w kategorii i ta sama skala 0–10', '<b>The same test protocol</b> for every product in a category, and the same 0–10 scale'],
    rule3: ['<b>Zawsze piszemy, skąd jest sprzęt</b> i czy jest płatna współpraca', '<b>We always say where the gear came from</b> and whether it’s a paid partnership'],
    rule4: ['<b>Słabe wyniki też publikujemy.</b> Kod rabatowy nie zmienia oceny', '<b>Weak results get published too.</b> The discount code doesn’t change the score'],
    rule5: ['<b>Po teście sprzęt wraca do marki</b> albo trafia do społeczności w konkursie', '<b>After the test, the gear goes back to the brand</b> or to the community in a giveaway'],
    e5: ['05 · Etapy', '05 · Roadmap'],
    'h.road': ['Co dalej', 'What’s next'],
    'road.sub': ['Od zgłoszeń do rankingu sezonu. Jesteśmy na pierwszym przystanku', 'From your picks to the season ranking. We’re at the first stop'],
    'rd1.w': ['Teraz', 'Now'], 'rd1.h': ['Zgłoszenia', 'Picks'], 'rd1.p': ['Zbieramy Twoje typy i budujemy kolejkę testów', 'We collect your picks and build the test queue'],
    'rd2.w': ['Styczeń', 'January'], 'rd2.h': ['Rozmowy z markami', 'Talks with brands'], 'rd2.p': ['Wojtek pisze do marek z raportem: ile osób czeka na ich sprzęt', 'Wojtek writes to the brands with a report: how many people are waiting for their gear'],
    'rd3.w': ['Luty–kwiecień', 'February–April'], 'rd3.h': ['Testy w górach', 'Mountain tests'], 'rd3.p': ['Puch, park, twardy stok i mróz. Każdy test ma swój numer', 'Powder, park, hardpack and frost. Every test gets its own number'],
    'rd4.w': ['Na bieżąco', 'Ongoing'], 'rd4.h': ['Wyniki i benchmark', 'Results and benchmark'], 'rd4.p': ['Oceny, porównania w kategorii i najlepsza cena z kodem GNIAZDO', 'Scores, category comparisons and the best price with the GNIAZDO code'],
    'rd5.w': ['Koniec sezonu', 'End of season'], 'rd5.h': ['Złote Gniazdo', 'Złote Gniazdo awards'], 'rd5.p': ['Najlepszy sprzęt sezonu w każdej kategorii, wybrany na podstawie testów', 'The best gear of the season in every category, chosen on the test results'],
    e6: ['06 · FAQ', '06 · FAQ'],
    'h.faq': ['Pytania i odpowiedzi', 'Questions and answers'],
    'fq1.q': ['Czy Wojtek przetestuje wszystko, co zgłoszę?', 'Will Wojtek test everything I suggest?'],
    'fq1.a': ['Nie wszystko, ale wszystko trafi do kolejki. Do marek pójdziemy w kolejności głosów. Część marek odmówi albo nie będzie miała sprzętu, i o tym też napiszemy', 'Not everything, but everything goes into the queue. We approach the brands in order of votes. Some will say no or won’t have the gear, and we’ll tell you that too'],
    'fq2.q': ['Czy marki płacą za testy?', 'Do brands pay for the tests?'],
    'fq2.a': ['Za werdykt nikt nie płaci. Marka może dać sprzęt do testu, a osobno zamówić np. sesję zdjęciową czy premierę produktu. Każdą płatną współpracę oznaczamy, a ocena zostaje niezależna', 'Nobody pays for the verdict. A brand can lend gear for a test and, separately, book something like a photo shoot or a product launch. Every paid partnership is labelled, and the score stays independent'],
    'fq3.q': ['Skąd rabat z kodem GNIAZDO?', 'Where does the GNIAZDO discount come from?'],
    'fq3.a': ['Przy wynikach podamy sklepy, w których kupisz testowany sprzęt najtaniej. Tam, gdzie marka lub sklep się zgodzi, zadziała kod GNIAZDO. Sklep może zapłacić Wojtkowi prowizję od sprzedaży, co nie wpływa na ocenę', 'With the results, we list the shops where you can buy the tested gear for the lowest price. Where the brand or shop agrees, the GNIAZDO code works. The shop may pay Wojtek a commission, which doesn’t affect the score'],
    'fq4.q': ['Mogę zgłosić markę spoza listy?', 'Can I suggest a brand that isn’t on the list?'],
    'fq4.a': ['Tak. Wpisz ją w polu pod listą marek albo wklej link do produktu. Małe i polskie marki są mile widziane', 'Yes. Type it in the field under the brand list or paste a product link. Small and independent brands are very welcome'],
    'fq5.q': ['Co dzieje się z moimi danymi?', 'What happens to my data?'],
    'fq5.a': ['Zgłoszenie zapisujemy w bazie, z której liczymy ranking. E-mail jest potrzebny do potwierdzenia jednym kliknięciem, żeby w rankingu liczyli się prawdziwi ludzie, a nie boty. Publicznie widać tylko zbiorcze liczby, bez imienia i e-maila. Wyniki i nowości wysyłamy tylko wtedy, gdy zaznaczysz zgodę. Możesz poprosić o usunięcie danych w dowolnym momencie', 'We store your pick in a database that the ranking is calculated from. Your email confirms the pick with one click, so the ranking counts real people, not bots. Publicly, only totals are shown, without names or emails. We send results and news only if you tick the box. You can ask us to delete your data at any time'],
    'fq6.q': ['Jestem z marki. Jak się zgłosić?', 'I work for a brand. How do I get in touch?'],
    'fq6.a': ['Super. Napisz do Wojtka i daj znać, jaki sprzęt chcesz oddać do testu', 'Great. Write to Wojtek and tell him which gear you’d like to send for testing'],
    'fq6.cta': ['Napisz do Wojtka', 'Write to Wojtek'],
    bye: ['Do zobaczenia na stoku', 'See you on the slopes'],
    foot: ['Gniazdo LAB to projekt Wojtka „Gniazdo” Pawlusiaka', 'Gniazdo LAB is a project by Wojtek “Gniazdo” Pawlusiak'],
    'foot.train': ['Treningi z Wojtkiem', 'Ride with Wojtek'],
    'snow.off': ['SNOW OFF · SNOW OFF · ', 'SNOW OFF · SNOW OFF · '],
    'snow.on': ['SNOW ON · SNOW ON · ', 'SNOW ON · SNOW ON · '],
    'snow.l': ['Zatrzymaj padający śnieg', 'Stop the falling snow']
  };

  // Teksty z lab.js: kategorie, poziomy, komunikaty.
  var A = {
    g0: ['Sprzęt', 'Gear'], g1: ['Ciuchy', 'Clothing'], g2: ['Akcesoria', 'Accessories'],
    'k.deski': ['Deski', 'Snowboards'], 'k.wiazania': ['Wiązania', 'Bindings'], 'k.buty': ['Buty', 'Boots'],
    'k.split': ['Splitboard i freeride', 'Splitboard and freeride'], 'k.kaski': ['Kaski', 'Helmets'], 'k.gogle': ['Gogle', 'Goggles'],
    'k.kurtki': ['Kurtki', 'Jackets'], 'k.spodnie': ['Spodnie i bibsy', 'Pants and bibs'], 'k.warstwy': ['Termo i midlayer', 'Base and mid layers'],
    'k.rekawice': ['Rękawice', 'Gloves and mitts'], 'k.glowa': ['Kominiarki i czapki', 'Balaclavas and beanies'],
    'k.plecaki': ['Plecaki', 'Backpacks'], 'k.ochraniacze': ['Ochraniacze', 'Protection'], 'k.lawinowe': ['Lawinowe ABC', 'Avalanche gear'],
    'k.kamery': ['Kamery i elektronika', 'Cameras and electronics'], 'k.serwis': ['Serwis i smary', 'Wax and tuning'], 'k.torby': ['Pokrowce i torby', 'Board bags'],
    s0: ['Park i freestyle', 'Park and freestyle'], s1: ['All-mountain', 'All-mountain'], s2: ['Freeride i puch', 'Freeride and powder'],
    s3: ['Street i jibbing', 'Street and jibbing'], s4: ['Carving', 'Carving'], s5: ['Splitboard', 'Splitboarding'],
    p0: ['Początkujący', 'Beginner'], p1: ['Średnio zaawansowany', 'Intermediate'], p2: ['Zaawansowany', 'Advanced'], p3: ['Instruktor lub zawodnik', 'Instructor or pro'],
    choose: ['Wybierz', 'Choose'],
    'toast.add': ['{x}: dodane do zgłoszenia', '{x} added to your pick'], 'toast.del': ['{x}: usunięte ze zgłoszenia', '{x} removed from your pick'],
    'link.ph': ['https://sklep.pl/deska-…', 'https://shop.com/board-…'], 'link.del': ['Usuń link', 'Remove link'],
    'link.bad': ['To nie wygląda na link', 'That doesn’t look like a link'],
    'sum.pre': ['Wybrano: ', 'Selected: '], 'sum.none': ['Nic jeszcze nie zaznaczono', 'Nothing selected yet'],
    'mbar.def': ['Twoje zgłoszenie', 'Your pick'], 'mbar.send': ['Do formularza', 'To the form'],
    'e.empty': ['Zaznacz chociaż jedną kategorię, markę albo wklej link', 'Pick at least one category or brand, or paste a link'],
    'e.mail': ['Sprawdź adres e-mail', 'Please check your email address'],
    'e.soon': ['Wysyłka zgłoszeń ruszy za chwilę. Twoje odpowiedzi zostają zapisane w tej przeglądarce', 'Submissions open very soon. Your answers are saved in this browser'],
    'e.send': ['Nie udało się wysłać. Spróbuj ponownie', 'Couldn’t send. Please try again'],
    sending: ['Wysyłam…', 'Sending…'],
    'done.p1': ['Wysłaliśmy link potwierdzający na adres', 'We’ve sent a confirmation link to'],
    'done.p2': ['. Głos trafi do kolejki, gdy go klikniesz. Nie widzisz wiadomości? Zajrzyj do spamu', '. Your vote joins the queue once you click it. Can’t see the email? Check your spam folder'],
    'share.text': ['Wskaż sprzęt, który Wojtek „Gniazdo” Pawlusiak ma przetestować:', 'Pick the gear Wojtek “Gniazdo” Pawlusiak should test:'],
    'share.ok': ['Link skopiowany. Wyślij go znajomym z deską', 'Link copied. Send it to your riding friends'],
    'rank.empty': ['Czekamy na pierwsze zgłoszenia', 'Waiting for the first picks'],
    'rank.note': ['Liczymy każde potwierdzone zgłoszenie jako jeden głos. Ranking odświeża się co kilka minut', 'Each confirmed pick counts as one vote. The ranking refreshes every few minutes'],
    demo: ['Podgląd: przykładowe dane', 'Preview: sample data']
  };

  // Liczba mnoga: polski [1, 2–4, 5+], angielski [1, wiele].
  var N = {
    'u.kat': [['kategoria', 'kategorie', 'kategorii'], ['category', 'categories']],
    'u.mar': [['marka', 'marki', 'marek'], ['brand', 'brands']],
    'u.mod': [['model', 'modele', 'modeli'], ['model', 'models']],
    'u.link': [['link', 'linki', 'linków'], ['link', 'links']],
    'u.vote': [['głos', 'głosy', 'głosów'], ['vote', 'votes']]
  };

  var lang = 'pl';
  try {
    var q = new URLSearchParams(location.search).get('lang');
    lang = q || localStorage.getItem(KEY) || 'pl';
  } catch (e) {}
  if (lang !== 'en') lang = 'pl';
  var ix = function () { return lang === 'pl' ? 0 : 1; };

  function t(k) { var e = A[k] || S[k]; return e ? e[ix()] : k; }
  function num(n) { return Number(n).toLocaleString(lang === 'pl' ? 'pl-PL' : 'en-GB'); }
  function n(x, k) {
    var f = N[k]; if (!f) return '';
    if (lang === 'en') return x === 1 ? f[1][0] : f[1][1];
    if (x === 1) return f[0][0];
    var a = x % 10, b = x % 100;
    return a >= 2 && a <= 4 && (b < 12 || b > 14) ? f[0][1] : f[0][2];
  }
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  function apply() {
    var x = ix();
    document.documentElement.lang = lang;
    document.title = S.title[x];
    var m = document.querySelector('meta[name="description"]'); if (m) m.setAttribute('content', S.desc[x]);
    $$('[data-t]').forEach(function (el) { var e = S[el.getAttribute('data-t')]; if (e) el.innerHTML = e[x]; });
    $$('[data-ta]').forEach(function (el) {
      el.getAttribute('data-ta').split('|').forEach(function (p) {
        var kv = p.split(':'), e = S[kv[1]];
        if (e) el.setAttribute(kv[0], e[x]);
      });
    });
    $$('.lang button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-lang') === lang ? 'true' : 'false'); });
  }

  function set(l) {
    l = l === 'en' ? 'en' : 'pl';
    try { localStorage.setItem(KEY, l); } catch (e) {}
    if (l === lang) return;
    lang = l;
    apply();
    document.dispatchEvent(new CustomEvent('lab:lang', { detail: l }));
  }

  apply();
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.lang button');
    if (b) set(b.getAttribute('data-lang'));
  });

  window.LAB_I18N = { t: t, n: n, num: num, set: set, lang: function () { return lang; } };
})();
