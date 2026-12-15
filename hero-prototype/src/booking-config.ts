/*
  What Wojtek may want to change about the offer: contact, prices and the
  practical answers. His training slots (when, where, how long) are not here:
  he adds them himself in /admin/ and they come live from Firebase.

  PLACEHOLDERS: what is included, trips, payment and the rescheduling rule were
  filled in so the page is complete. Confirm each one with Wojtek.
*/
export const BOOKING = {
  // TODO: real contact details
  contact: { email: '', phone: '', instagram: '' },

  // Web3Forms access key (free). Empty -> requests only land in the admin app (/admin/).
  // Filled -> every request is also emailed to Wojtek.
  web3formsKey: '',

  // price per hour; a slot's price = price x the slot's hours (Wojtek sets the hours per slot)
  options: [
    { id: 'solo', name: 'Solo', people: '1 osoba', price: 300 },
    { id: 'duo', name: 'Duo', people: '2 osoby na podobnym poziomie', price: 450 },
  ],

  // The dates, places and lengths are NOT here: Wojtek adds his own slots in the
  // admin app and they load live from Firebase (see firebase.ts).
};

/** The four facts people need before they pick a day. Always visible. */
export const FACTS = [
  { label: 'Gdzie', value: 'Tam, gdzie akurat trenuje Wojtek. Miejsce widzisz przy każdym terminie.' },
  { label: 'Czas', value: 'Tyle, ile podaje termin, zwykle 1–2 godziny.' },
  { label: 'Cena', value: '300 zł za godzinę solo, 450 zł za godzinę we dwoje.' },
  { label: 'W cenie', value: 'Trening, analiza wideo Twojej jazdy i lista ćwiczeń na kolejne wyjazdy.' },
];

/** The rest, behind "Więcej informacji". */
export const MORE = [
  { q: 'Stok czy snowpark?', a: 'Jedno i drugie. Zaczynamy na stoku, a do parku wchodzimy wtedy, gdy podstawy trików masz już w nogach. Teren dobieram do Twojego poziomu.' },
  { q: 'Co zabrać?', a: 'Deskę, buty i kask. Kask jest obowiązkowy. Skipass i sprzęt są poza ceną treningu.' },
  { q: 'Wyjazdy i kilka dni z rzędu', a: 'Planujesz wyjazd z ekipą albo chcesz trenować kilka dni pod rząd? Napisz w wiadomości, ułożę plan i cenę pod Was.' },
  { q: 'Zmiana terminu i pogoda', a: 'Termin zmienisz bezpłatnie do 48 godzin przed treningiem. Zła pogoda albo zamknięty stok? Przekładamy bez kosztów.' },
  { q: 'Płatność', a: 'Na miejscu, BLIK-iem lub gotówką. Rezerwacja online nic nie kosztuje.' },
  { q: 'Język', a: 'Trenuję po polsku i po angielsku.' },
];
