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

  // E-mails through EmailJS (free: 200 e-mails a month = about 100 messages, each sends two).
  // Empty -> messages only land in the admin app (/admin/).
  // Filled -> each message is e-mailed to Wojtek AND a copy goes to the person who wrote it.
  // Setup and the two template texts: hero-prototype/EMAILS.md
  // Where the booking e-mails go (template 1's "To Email" is {{to_email}}).
  // TEST: Eva's address until Wojtek's is set up – then put his e-mail here.
  wojtekEmail: 'whatevacreates@gmail.com',

  emailjs: {
    publicKey: 'Y3Qqml7x2tlqWocWw',       // Account > General > Public Key
    serviceId: 'service_tjzbi6n',       // Email Services > the Gmail service, e.g. 'service_xxxxxxx'
    toWojtek: 'template_zy76emh',        // template id of "Nowa wiadomość ze strony" (sent to Wojtek)
    toSender: 'template_bpskajh',        // template id of "Kopia Twojej wiadomości" (sent to the visitor)
  },

  // Wojtek's price list (Instagram, 8 Dec 2026): total price by group size and length in hours.
  // A slot of another length (e.g. 1.5 h) shows "wycena u Wojtka".
  options: [
    // name/people: Polish (also what Wojtek receives); nameEn/peopleEn: shown on the English site
    { id: '1', name: 'Solo', people: '1 osoba', nameEn: 'Solo', peopleEn: '1 person', count: 1, prices: { 1: 300, 2: 550, 3: 750 } },
    { id: '2', name: 'Duo', people: '2 osoby', nameEn: 'Duo', peopleEn: '2 people', count: 2, prices: { 1: 400, 2: 750, 3: 1050 } },
    { id: '3', name: 'Trio', people: '3 osoby', nameEn: 'Trio', peopleEn: '3 people', count: 3, prices: { 1: 480, 2: 900, 3: 1250 } },
    // four is the most Wojtek takes in one group
    { id: '4', name: '4 osoby', people: '4 osoby', nameEn: '4 people', peopleEn: '4 people', count: 4, prices: { 1: 560, 2: 1050, 3: 1450 } },
  ] as { id: string; name: string; people: string; nameEn: string; peopleEn: string; count: number; prices: Record<number, number> }[],

  // several sessions in one go: not a single slot, so it is asked for in the message
  // the package under the price list, in a block of its own
  pack: { name: 'Progress Pack', price: 1450, pl: '3 sesje po 2 h, plan rozwoju i analiza nagrań wideo. Napisz o nim w wiadomości.', en: '3 sessions of 2 h, a progression plan and video analysis. Mention it in your message.' },

  // The dates, places and lengths are NOT here: Wojtek adds his own slots in the
  // admin app and they load live from Firebase (see firebase.ts).
};

/** The four facts people need before they pick a day. Always visible. */
export const FACTS = [
  { label: 'Gdzie', value: 'Tam, gdzie akurat trenuje Wojtek. Miejsce widzisz przy każdym terminie.' },
  { label: 'Czas', value: 'Tyle, ile podaje termin, zwykle 1–2 godziny.' },
  { label: 'Cena', value: '2 godziny: 550 zł solo, 750 zł we dwoje, grupy do 6 osób.' },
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
