/* Gniazdo LAB: dwa języki na jednej stronie. Domyślnie angielski; polski, gdy przeglądarka jest po polsku.
   Wybór z przełącznika EN/PL zapamiętujemy w localStorage, ?lang=pl|en w adresie ma pierwszeństwo.
   HTML jest po angielsku; elementy z data-t / data-ta biorą teksty ze słownika S, app.js korzysta z A i t(). */
(function () {
  'use strict';
  var KEY = 'gniazdo-lab-lang';
  var d = document.documentElement;
  // Teksty strony: klucz → [angielski, polski]. Generowane z index.html (zob. gniazdo-src/README.md).
  var S = {
    "title": ["Gniazdo LAB · You pick the gear, Wojtek tests it", "Gniazdo LAB · Ty wybierasz sprzęt, Wojtek go testuje"],
    "desc": ["Pick the snowboards, bindings, boots, outerwear and accessories Wojtek “Gniazdo” Pawlusiak should test. He takes your votes to the brands and publishes honest results, with numbers and the GNIAZDO code.", "Wskaż deski, wiązania, buty, ciuchy i akcesoria, które Wojtek „Gniazdo” Pawlusiak ma przetestować. Z Twoimi zgłoszeniami pójdzie do marek, a wyniki pokaże szczerze, z liczbami i kodem GNIAZDO."],
    "skip": ["Skip to the form", "Przejdź do formularza"],
    "brand": ["Gniazdo LAB, back to top", "Gniazdo LAB, początek strony"],
    "navl": ["Page sections", "Sekcje strony"],
    "nav.jak": ["How it works", "Jak to działa"],
    "nav.rank": ["Test queue", "Kolejka testów"],
    "nav.rules": ["Rules", "Zasady"],
    "nav.road": ["Roadmap", "Etapy"],
    "cta.short": ["Suggest gear", "Zgłoś sprzęt"],
    "pill.b": ["Submissions open", "Zgłoszenia otwarte"],
    "pill.s": ["Season 2026/27", "Sezon 2026/27"],
    "h1.1": ["You pick", "Ty wybierasz"],
    "h1.2": ["the gear.", "sprzęt."],
    "h1.3": ["Wojtek", "Wojtek go"],
    "h1.4": ["tests it.", "testuje."],
    "lead": ["Point to the boards, bindings, boots, jackets and goggles you want to see in action. Wojtek “Gniazdo” Pawlusiak takes your picks to the brands, tests the gear in the mountains and shows the results. Honestly, with numbers, and with the code <b>GNIAZDO</b> at the end.", "Wskaż deski, wiązania, buty, kurtki i gogle, które chcesz zobaczyć w akcji. Z Twoimi zgłoszeniami Wojtek „Gniazdo” Pawlusiak pójdzie do marek, przetestuje sprzęt w górach i pokaże wyniki. Szczerze, z liczbami i z kodem <b>GNIAZDO</b> na koniec."],
    "cta.long": ["Suggest gear in 60 seconds", "Zgłoś sprzęt w 60 sekund"],
    "cta.queue": ["Test queue", "Kolejka testów"],
    "who": ["Tested by", "Testuje"],
    "name": ["Wojtek “Gniazdo” Pawlusiak", "Wojtek „Gniazdo” Pawlusiak"],
    "stol.alt": ["Snowboard gear laid out on a blue background: board, bindings, boots, goggles, helmet, gloves, beanie, jacket, avalanche beacon and camera", "Sprzęt snowboardowy ułożony na niebieskim tle: deska, wiązania, buty, gogle, kask, rękawice, czapka, kurtka, detektor lawinowy i kamera"],
    "stol.cap": ["Tap the gear Wojtek should test. It goes straight into your submission.", "Kliknij sprzęt, który Wojtek ma przetestować. Trafi prosto do Twojego zgłoszenia."],
    "band": ["The test queue in numbers", "Kolejka testów w liczbach"],
    "mq.0": ["Boards", "Deski"],
    "mq.1": ["Bindings", "Wiązania"],
    "mq.2": ["Boots", "Buty"],
    "mq.3": ["Goggles", "Gogle"],
    "mq.4": ["Helmets", "Kaski"],
    "mq.5": ["Jackets", "Kurtki"],
    "mq.6": ["Pants", "Spodnie"],
    "mq.7": ["Gloves", "Rękawice"],
    "mq.8": ["Backpacks", "Plecaki"],
    "mq.9": ["Avalanche gear", "Lawinowe ABC"],
    "mq.10": ["Splitboards", "Splitboardy"],
    "mq.11": ["Cameras", "Kamery"],
    "live.1": ["submissions", "zgłoszeń"],
    "live.2": ["products in the queue", "produktów w kolejce"],
    "live.3": ["brands", "marek"],
    "e1": ["01 · How it works", "01 · Jak to działa"],
    "h.jak": ["From your pick to the test result", "Od Twojego zgłoszenia do wyniku testu"],
    "st1.alt": ["Wojtek in deep powder, his colourful board above his head", "Wojtek w głębokim puchu, z kolorową deską nad głową"],
    "st1.h": ["You suggest", "Zgłaszasz"],
    "st1.p": ["Choose categories and brands, type in models or paste product links. The script works out what the gear is.", "Wybierasz kategorie i marki, wpisujesz modele albo wklejasz linki do produktów. Skrypt sam rozpozna, co to za sprzęt."],
    "st2.alt": ["Wojtek jumping over a street in a snowy town", "Wojtek w skoku nad ulicą w zaśnieżonym miasteczku"],
    "st2.h": ["The community votes", "Społeczność głosuje"],
    "st2.p": ["Every confirmed pick adds a vote. The test queue shows live what most people are waiting for.", "Każde potwierdzone zgłoszenie dokłada głos. Kolejka testów pokazuje na żywo, na co czeka najwięcej osób."],
    "st3.alt": ["Wojtek Pawlusiak in a yellow beanie with the mountains behind him", "Wojtek Pawlusiak w żółtej czapce na tle gór"],
    "st3.h": ["Wojtek goes to the brands", "Wojtek idzie do marek"],
    "st3.p": ["With numbers in hand: “412 people want to see your board tested.” He asks for gear to test, not for a paid-for review.", "Z liczbami w ręku: „412 osób chce zobaczyć test Twojej deski”. Prosi o sprzęt do testu, nie o recenzję na zamówienie."],
    "st4.alt": ["Wojtek jumping between snowy spruces", "Wojtek w skoku między ośnieżonymi świerkami"],
    "st4.h": ["Test and results", "Test i wyniki"],
    "st4.p": ["The same test protocol for every product, a 0–10 score, a comparison with rivals and a link to buy with the GNIAZDO code.", "Ten sam protokół prób dla każdego produktu, ocena 0–10, porównanie z konkurencją i link, gdzie kupić z kodem GNIAZDO."],
    "e2": ["02 · Your pick", "02 · Zgłoszenie"],
    "h.form": ["What should Wojtek test?", "Co Wojtek ma przetestować?"],
    "form.p": ["Pick as much as you like. One category or one link is enough. The more specific you are, the stronger the case for the brand.", "Zaznacz tyle, ile chcesz. Wystarczy jedna kategoria albo jeden link. Im konkretniej, tym mocniejszy argument dla marki."],
    "mini.1": ["No account needed", "Bez zakładania konta"],
    "mini.2": ["Email confirms your vote", "Głos potwierdzasz e-mailem"],
    "tester.alt": ["Wojtek jumping over a snowy spruce", "Wojtek w skoku nad ośnieżonym świerkiem"],
    "tester.s": ["25 years on a board: powder, park and street", "25 lat na desce: puch, park i ulica"],
    "l1": ["What gear?", "Jaki sprzęt?"],
    "l2": ["Which brands?", "Jakie marki?"],
    "brands.hint": ["The most picked. Missing yours? Type it below.", "Najczęściej wybierane. Brakuje Twojej? Wpisz ją niżej."],
    "brand.add.l": ["Add a brand", "Dodaj markę"],
    "brand.ph": ["Type a brand, e.g. Korua", "Wpisz markę, np. Korua"],
    "brand.add": ["Add", "Dodaj"],
    "l3": ["Models and links", "Modele i linki"],
    "opt": ["optional", "opcjonalnie"],
    "models.l": ["Models", "Modele"],
    "models.ph": ["One model per line, e.g.\nJones Mountain Twin 2027\nUnion Strata", "Każdy model w nowej linii, np.\nJones Mountain Twin 2027\nUnion Strata"],
    "links.l": ["Product links", "Linki do produktów w sieci"],
    "links.hint": ["Paste a link from a shop or a brand site. We pick up the name, brand, photo and price.", "Wklej link ze sklepu albo strony marki. Rozpoznamy nazwę, markę, zdjęcie i cenę."],
    "links.add": ["+ Another link", "+ Kolejny link"],
    "l4": ["About you", "O Tobie"],
    "style.l": ["How do you ride?", "Jak jeździsz?"],
    "level.l": ["Level", "Poziom"],
    "notes.l": ["Anything Wojtek should check in particular?", "Co Wojtek ma sprawdzić szczególnie?"],
    "notes.ph": ["E.g. does the jacket stay warm on the chairlift at -15°C", "Np. czy kurtka trzyma ciepło na wyciągu przy -15°C"],
    "l5": ["Confirm your pick", "Potwierdź zgłoszenie"],
    "nick.l": ["Name or nickname", "Imię lub ksywka"],
    "email.l": ["Email", "E-mail"],
    "req": ["required", "obowiązkowo"],
    "email.h": ["We’ll send you a link to confirm. Only confirmed picks count in the ranking.", "Wyślemy Ci link do potwierdzenia. W rankingu liczą się tylko potwierdzone zgłoszenia."],
    "done.p1": ["We’ve sent a confirmation link to", "Wysłaliśmy link potwierdzający na adres"],
    "done.p2": [". Your vote joins the test queue once you click it. Can’t see the email? Check your spam folder.", ". Głos trafi do kolejki testów, gdy go klikniesz. Nie widzisz wiadomości? Zajrzyj do spamu."],
    "consent": ["Sign me up for the results: an email when the gear I suggested has been tested, plus news about Gniazdo LAB tests (newsletter). Unsubscribe in one click.", "Zapisz mnie na wyniki: e-mail, gdy zgłoszony sprzęt zostanie przetestowany, i nowości z testów Gniazdo LAB (newsletter). Wypiszesz się jednym kliknięciem."],
    "send": ["Send my pick", "Wyślij zgłoszenie"],
    "legal": ["By sending, you agree that your pick is stored and shown in the overall ranking (without your name or email). We use your email to confirm the pick, and to send results only if you tick the box. Details in the <a href=\"#faq-dane\">data FAQ</a>.", "Wysyłając, zgadzasz się na zapisanie zgłoszenia i pokazanie go w zbiorczym rankingu (bez imienia i e-maila). E-mail służy do potwierdzenia zgłoszenia, a do wysyłki wyników tylko po zaznaczeniu zgody. Szczegóły w <a href=\"#faq-dane\">FAQ o danych</a>."],
    "done.id": ["Submission", "Zgłoszenie"],
    "done.h": ["Almost there. Check your inbox.", "Prawie gotowe. Sprawdź skrzynkę."],
    "done.p": ["Meanwhile, send the link to your riding friends. The more votes a product gets, the stronger Wojtek’s case when he talks to the brand.", "W międzyczasie wyślij link znajomym z deski. Im więcej głosów na dany sprzęt, tym mocniejszy argument, gdy Wojtek będzie rozmawiał z marką."],
    "share": ["Share", "Udostępnij"],
    "e3": ["03 · Test queue", "03 · Kolejka testów"],
    "h.rank": ["What riders are waiting for", "Na co czeka społeczność"],
    "r.kat": ["Categories", "Kategorie"],
    "r.mar": ["Brands", "Marki"],
    "r.prod": ["Products", "Produkty"],
    "e4": ["04 · Rules", "04 · Zasady"],
    "h.rules": ["Rules of a fair test", "Zasady uczciwego testu"],
    "rules.sub": ["Every pick goes into the queue. Once the season gets going, Wojtek will approach the brands with the most votes and show them how many people are waiting for the test. Not every brand will say yes, but you’ll see every answer here.", "Każde zgłoszenie trafia do kolejki. Gdy sezon się rozkręci, Wojtek zwróci się do marek z najwyższą liczbą głosów i pokaże im, ile osób czeka na test. Nie każda marka się zgodzi, ale o każdej odpowiedzi dowiesz się tutaj."],
    "rules.alt": ["Wojtek in a cloud of snow in the setting sun", "Wojtek w chmurze śniegu w świetle zachodzącego słońca"],
    "rule1": ["<b>The brand doesn’t see the verdict before it’s published</b> and can’t change it.", "<b>Marka nie widzi werdyktu przed publikacją</b> i nie może go zmienić."],
    "rule2": ["<b>The same test protocol</b> for every product in a category, and the same 0–10 scale.", "<b>Ten sam protokół prób</b> dla każdego produktu w kategorii i ta sama skala 0–10."],
    "rule3": ["<b>We always say where the gear came from</b> and whether it’s a paid partnership.", "<b>Zawsze piszemy, skąd jest sprzęt</b> i czy jest płatna współpraca."],
    "rule4": ["<b>Weak results get published too.</b> The discount code doesn’t change the score.", "<b>Słabe wyniki też publikujemy.</b> Kod rabatowy nie zmienia oceny."],
    "rule5": ["<b>After the test, the gear goes back to the brand</b> or to the community in a giveaway.", "<b>Po teście sprzęt wraca do marki</b> albo trafia do społeczności w konkursie."],
    "e5": ["05 · Roadmap", "05 · Etapy"],
    "h.road": ["What’s next", "Co dalej"],
    "road.sub": ["From your picks to the season ranking. We’re at the first stop.", "Od zgłoszeń do rankingu sezonu. Jesteśmy na pierwszym przystanku."],
    "rd1.w": ["Now", "Teraz"],
    "rd1.h": ["Picks", "Zgłoszenia"],
    "rd1.p": ["We collect your picks and build the test queue.", "Zbieramy Twoje typy i budujemy kolejkę testów."],
    "rd2.w": ["January", "Styczeń"],
    "rd2.h": ["Talks with brands", "Rozmowy z markami"],
    "rd2.p": ["Wojtek writes to the brands with a report: how many people are waiting for their gear.", "Wojtek pisze do marek z raportem: ile osób czeka na ich sprzęt."],
    "rd3.w": ["February–April", "Luty–kwiecień"],
    "rd3.h": ["Mountain tests", "Testy w górach"],
    "rd3.p": ["Powder, park, hardpack and frost. Every test gets its own number.", "Puch, park, twardy stok i mróz. Każdy test ma swój numer."],
    "rd4.w": ["Ongoing", "Na bieżąco"],
    "rd4.h": ["Results and benchmark", "Wyniki i benchmark"],
    "rd4.p": ["Scores, category comparisons and the best price with the GNIAZDO code.", "Oceny, porównania w kategorii i najlepsza cena z kodem GNIAZDO."],
    "rd5.w": ["End of season", "Koniec sezonu"],
    "rd5.h": ["Złote Gniazdo awards", "Złote Gniazdo"],
    "rd5.p": ["The best gear of the season in every category, chosen on the test results.", "Najlepszy sprzęt sezonu w każdej kategorii, wybrany na podstawie testów."],
    "h.faq": ["Questions and answers", "Pytania i odpowiedzi"],
    "fq1.q": ["Will Wojtek test everything I suggest?", "Czy Wojtek przetestuje wszystko, co zgłoszę?"],
    "fq1.a": ["Not everything, but everything goes into the queue. We approach the brands in order of votes. Some will say no or won’t have the gear, and we’ll tell you that too.", "Nie wszystko, ale wszystko trafi do kolejki. Do marek pójdziemy w kolejności głosów. Część marek odmówi albo nie będzie miała sprzętu, i o tym też napiszemy."],
    "fq2.q": ["Do brands pay for the tests?", "Czy marki płacą za testy?"],
    "fq2.a": ["Nobody pays for the verdict. A brand can lend gear for a test and, separately, book something like a photo shoot or a product launch. Every paid partnership is labelled, and the score stays independent.", "Za werdykt nikt nie płaci. Marka może dać sprzęt do testu, a osobno zamówić np. sesję zdjęciową czy premierę produktu. Każdą płatną współpracę oznaczamy, a ocena zostaje niezależna."],
    "fq3.q": ["Where does the GNIAZDO discount come from?", "Skąd rabat z kodem GNIAZDO?"],
    "fq3.a": ["With the results, we list the shops where you can buy the tested gear for the lowest price. Where the brand or shop agrees, the GNIAZDO code works. The shop may pay Wojtek a commission on sales, which doesn’t affect the score.", "Przy wynikach podamy sklepy, w których kupisz testowany sprzęt najtaniej. Tam, gdzie marka lub sklep się zgodzi, zadziała kod GNIAZDO. Sklep może zapłacić Wojtkowi prowizję od sprzedaży, co nie wpływa na ocenę."],
    "fq4.q": ["Can I suggest a brand that isn’t on the list?", "Mogę zgłosić markę spoza listy?"],
    "fq4.a": ["Yes. Type it in the field under the brand list or paste a product link. Small and independent brands are very welcome.", "Tak. Wpisz ją w polu pod listą marek albo wklej link do produktu. Małe i polskie marki są mile widziane."],
    "fq5.q": ["What happens to my data?", "Co dzieje się z moimi danymi?"],
    "fq5.a": ["We store your pick in a spreadsheet that the ranking is calculated from. Your email is needed to confirm the pick with one click, so the ranking counts real people, not bots. Publicly, only totals are shown, without names or emails. We send you results and news only if you tick the newsletter box, and you can unsubscribe in one click. You can ask us to delete your data at any time.", "Zgłoszenie zapisujemy w arkuszu, z którego liczymy ranking. E-mail jest potrzebny do potwierdzenia zgłoszenia jednym kliknięciem, żeby w rankingu liczyli się prawdziwi ludzie, a nie boty. Publicznie widać tylko zbiorcze liczby, bez imienia i e-maila. Wyniki i nowości wysyłamy tylko wtedy, gdy zaznaczysz zapis na newsletter, a wypiszesz się jednym kliknięciem. Możesz poprosić o usunięcie danych w dowolnym momencie."],
    "fq6.q": ["I work for a brand. How do I get in touch?", "Jestem z marki. Jak się zgłosić?"],
    "fq6.a": ["Great. Fill in the <a href=\"https://gniazdolab.com/gniazdo/#zapytanie\">brand form</a> and tell us which gear you’d like to send for testing.", "Super. Wypełnij <a href=\"https://gniazdolab.com/gniazdo/#zapytanie\">formularz dla marek</a> i napisz, jaki sprzęt chcesz oddać do testu."],
    "bye": ["See you on the slopes.", "Do zobaczenia na stoku."],
    "foot": ["Gniazdo LAB is a project by Wojtek “Gniazdo” Pawlusiak.", "Gniazdo LAB to projekt Wojtka „Gniazdo” Pawlusiaka."],
    "foot.brands": ["Brand partnerships", "Współpraca dla marek"],
    "mbar.l": ["Shortcut to the form", "Skrót do formularza"],
    "hot.wiazania": ["Bindings", "Wiązania"],
    "hot.buty": ["Boots", "Buty"],
    "hot.deski": ["Boards", "Deski"],
    "hot.gogle": ["Goggles", "Gogle"],
    "hot.kaski": ["Helmets", "Kaski"],
    "hot.rekawice": ["Gloves", "Rękawice"],
    "hot.glowa": ["Beanies", "Czapki"],
    "hot.kurtki": ["Jackets", "Kurtki"],
    "hot.lawinowe": ["Avalanche gear", "Lawinowe ABC"],
    "hot.kamery": ["Cameras", "Kamery"]
  };
  // Teksty z app.js.
  var A = {
    g0: ['Gear', 'Sprzęt'], g1: ['Clothing', 'Ciuchy'], g2: ['Accessories', 'Akcesoria'],
    'k.deski': ['Snowboards', 'Deski'], 'k.wiazania': ['Bindings', 'Wiązania'], 'k.buty': ['Boots', 'Buty'],
    'k.split': ['Splitboard and freeride', 'Splitboard i freeride'], 'k.kaski': ['Helmets', 'Kaski'], 'k.gogle': ['Goggles', 'Gogle'],
    'k.kurtki': ['Jackets', 'Kurtki'], 'k.spodnie': ['Pants and bibs', 'Spodnie i bibsy'], 'k.warstwy': ['Base and mid layers', 'Termo i midlayer'],
    'k.rekawice': ['Gloves and mitts', 'Rękawice'], 'k.glowa': ['Balaclavas and beanies', 'Kominiarki i czapki'],
    'k.plecaki': ['Backpacks', 'Plecaki'], 'k.ochraniacze': ['Protection', 'Ochraniacze'], 'k.lawinowe': ['Avalanche gear', 'Lawinowe ABC'],
    'k.kamery': ['Cameras and electronics', 'Kamery i elektronika'], 'k.serwis': ['Wax and tuning', 'Serwis i smary'], 'k.torby': ['Board bags', 'Pokrowce i torby'],
    s0: ['Park and freestyle', 'Park i freestyle'], s1: ['All-mountain', 'All-mountain'], s2: ['Freeride and powder', 'Freeride i puch'],
    s3: ['Street and jibbing', 'Street i jibbing'], s4: ['Carving', 'Carving'], s5: ['Splitboarding', 'Splitboard'],
    p0: ['Beginner', 'Początkujący'], p1: ['Intermediate', 'Średnio zaawansowany'], p2: ['Advanced', 'Zaawansowany'], p3: ['Instructor or pro', 'Instruktor lub zawodnik'],
    'toast.add': ['{x} added to your pick', '{x}: dodane do zgłoszenia'], 'toast.del': ['{x} removed from your pick', '{x}: usunięte ze zgłoszenia'],
    'toast.go': ['Go to form', 'Do formularza'],
    'link.ph': ['https://shop.com/board-…', 'https://sklep.pl/deska-…'], 'link.del': ['Remove link', 'Usuń link'],
    'link.bad': ['That doesn’t look like a link', 'To nie wygląda na link'], 'link.bad2': ['Paste the full address of the product page', 'Wklej pełny adres strony produktu'],
    'r.ok': ['✓ Recognised', '✓ Rozpoznano'], 'r.wait': ['Identifying the product…', 'Rozpoznaję produkt…'],
    'r.demo': ['Preview: read from the address. Full details (photo, price) work once the script is connected.', 'Podgląd: rozpoznanie z adresu. Pełne (zdjęcie, cena) działa po podłączeniu skryptu.'],
    'r.later': ['Read from the address for now. We’ll identify it properly after you send.', 'Wstępnie z adresu. Dokładnie rozpoznamy po wysłaniu.'],
    'r.nodetail': ['The shop didn’t share details. We’ll save the link and fill in the rest by hand.', 'Sklep nie pokazał szczegółów. Zapiszemy link, resztę uzupełnimy ręcznie.'],
    'r.fail': ['Couldn’t open the page. We’ll save the link anyway.', 'Nie udało się otworzyć strony. Link i tak zapiszemy.'],
    'sum.pre': ['Selected: ', 'Wybrano: '], 'sum.none': ['Nothing selected yet', 'Nic jeszcze nie zaznaczono'], 'mbar.def': ['Your pick', 'Twoje zgłoszenie'],
    'e.empty': ['Pick at least one category or brand, or paste a link.', 'Zaznacz chociaż jedną kategorię, markę albo wklej link.'],
    'e.mail': ['Please check your email address.', 'Sprawdź adres e-mail.'],
    'e.nomail': ["Add your email. We’ll send a link to confirm your pick.", "Podaj e-mail. Wyślemy na niego link potwierdzający zgłoszenie."],
    'e.soon': ['Submissions open very soon. Your answers are saved in this browser.', 'Wysyłka zgłoszeń ruszy za chwilę. Twoje odpowiedzi zostają zapisane w tej przeglądarce.'],
    'e.many': ["Too many picks from this address. Try again in an hour.", "Za dużo zgłoszeń z tego adresu. Spróbuj za godzinę."],
    'e.busy': ["Lots of picks at once. Try again in a minute.", "Dużo zgłoszeń naraz. Spróbuj za minutę."],
    'e.server': ["Server error. Please try again in a moment.", "Błąd serwera. Spróbuj ponownie za chwilę."],
    'e.mailfail': ["We couldn’t send the confirmation email. Check the address and try again.", "Nie udało się wysłać maila z potwierdzeniem. Sprawdź adres i spróbuj ponownie."],
    'r.busy': ["Lots of people at once. We’ll save the link anyway.", "Dużo osób naraz. Link i tak zapiszemy."],
    'r.nolink': ["This doesn’t look like a product page link.", "To nie wygląda na link do strony produktu."],
    'e.send': ['Couldn’t send. Please try again.', 'Nie udało się wysłać. Spróbuj ponownie.'],
    sending: ['Sending…', 'Wysyłam…'], 'demo.id': ['LAB-PREVIEW', 'LAB-PODGLĄD'],
    'share.text': ['Pick the gear Wojtek “Gniazdo” Pawlusiak should test:', 'Wskaż sprzęt, który Wojtek „Gniazdo” Pawlusiak ma przetestować:'],
    'share.ok': ['Link copied. Send it to your riding friends.', 'Link skopiowany. Wyślij go znajomym z deską.'],
    'mbar.thx': ["Confirm your pick in the email", "Potwierdź zgłoszenie w mailu"], 'mbar.send': ['Send', 'Wyślij'],
    'rank.empty': ['Waiting for the first picks.', 'Czekamy na pierwsze zgłoszenia.'],
    'rank.noprod': ['The first products appear here once people send links or models.', 'Pierwsze produkty pojawią się tu po zgłoszeniach z linkami lub modelami.'],
    'rank.note': ['The ranking refreshes every few minutes.', 'Ranking odświeża się co kilka minut.'],
    'rank.vote': ["Each confirmed submission counts as one vote.", "Liczymy każde potwierdzone zgłoszenie jako jeden głos."],
    demo: ['Preview: sample data', 'Podgląd: przykładowe dane']
  };
  // Strony pochodne (np. /bt/) dokładają lub podmieniają teksty przez window.LAB_S i window.LAB_A, wczytane przed tym plikiem.
  [[window.LAB_S, S], [window.LAB_A, A]].forEach(function (p) { if (p[0]) for (var k in p[0]) if (Object.prototype.hasOwnProperty.call(p[0], k)) p[1][k] = p[0][k]; });
  // Liczba mnoga: [angielski: 1, wiele], [polski: 1, 2–4, 5+].
  var N = {
    'u.kat': [['category', 'categories'], ['kategoria', 'kategorie', 'kategorii']],
    'u.mar': [['brand', 'brands'], ['marka', 'marki', 'marek']],
    'u.mod': [['model', 'models'], ['model', 'modele', 'modeli']],
    'u.link': [['link', 'links'], ['link', 'linki', 'linków']],
    'u.vote': [['vote', 'votes'], ['głos', 'głosy', 'głosów']]
  };

  var lang = window.LAB_LANG === 'pl' ? 'pl' : 'en';
  var i = function () { return lang === 'pl' ? 1 : 0; };
  function t(k) { var e = A[k] || S[k]; return e ? e[i()] : k; }
  function num(n) { return Number(n).toLocaleString(lang === 'pl' ? 'pl-PL' : 'en-GB'); }
  function n(x, k) {
    var f = N[k]; if (!f) return '';
    if (lang !== 'pl') return x === 1 ? f[0][0] : f[0][1];
    if (x === 1) return f[1][0];
    var a = x % 10, b = x % 100;
    return a >= 2 && a <= 4 && (b < 12 || b > 14) ? f[1][1] : f[1][2];
  }
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  function apply() {
    var x = i();
    d.lang = lang;
    document.title = S.title[x];
    var m = document.querySelector('meta[name="description"]'); if (m) m.setAttribute('content', S.desc[x]);
    $$('[data-t]').forEach(function (el) { var e = S[el.getAttribute('data-t')]; if (e) el.innerHTML = e[x]; });
    $$('[data-ta]').forEach(function (el) {
      el.getAttribute('data-ta').split('|').forEach(function (p) {
        var kv = p.split(':'), e = S[kv[1]];
        if (e) el.setAttribute(kv[0], e[x]);
      });
    });
    przyciski();
  }
  function przyciski() {
    $$('.lang button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-lang') === lang ? 'true' : 'false'); });
  }
  function set(l) {
    l = l === 'pl' ? 'pl' : 'en';
    try { localStorage.setItem(KEY, l); } catch (e) {}
    if (l === lang) return;
    lang = l;
    var run = function () {
      apply();
      var ev; try { ev = new CustomEvent('lab:lang', { detail: l }); } catch (e) { ev = document.createEvent('CustomEvent'); ev.initCustomEvent('lab:lang', false, false, l); }
      document.dispatchEvent(ev);
    };
    var cichy = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (document.startViewTransition && !cichy) document.startViewTransition(run); else run();
  }

  // Start: HTML jest po angielsku, więc tłumaczymy tylko, gdy wybrany jest polski.
  if (lang === 'pl') apply(); else przyciski();
  d.classList.remove('lw');
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.lang button');
    if (b) set(b.getAttribute('data-lang'));
  });

  window.LAB_I18N = { t: t, n: n, num: num, set: set, lang: function () { return lang; } };
})();
