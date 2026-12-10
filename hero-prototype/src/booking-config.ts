/*
  Everything about the offer that Wojtek may want to change: where, how long,
  how much, when he is free, and the practical answers shown next to the calendar.

  PLACEHOLDERS: place, session length, prices, what is included, trips, payment
  and the rescheduling rule were filled in so the page is complete. Confirm each
  one with Wojtek. Dates are 'YYYY-MM-DD', hours are full hours (9 = 9:00).
*/
export const BOOKING = {
  // TODO: real contact details
  contact: { email: 'rezerwacje@example.com', phone: '', instagram: '' },

  // Empty  -> the visitor's email app opens with a ready-made message to contact.email.
  // Filled -> the form POSTs JSON here (Formspree, Getform, your own API, ...).
  formEndpoint: '',

  // one session in minutes; it takes up every started hour in the calendar (60 min = 1 hourly slot)
  sessionMinutes: 60,
  options: [
    { id: 'solo', name: 'Solo', people: '1 osoba', price: 300 },
    { id: 'duo', name: 'Duo', people: '2 osoby na podobnym poziomie', price: 450 },
  ],

  season: { start: '2026-12-12', end: '2027-04-11' },
  // the last session has to end by `to`
  day: { from: 9, to: 16 },
  // requests closer than this many hours from now are not offered
  minNoticeHours: 12,

  // usual hours per weekday, 0 = Sunday ... 6 = Saturday
  weekly: {
    0: [9, 10, 11, 12, 13, 14, 15],
    1: [],
    2: [13, 14, 15],
    3: [9, 10, 11, 12, 13, 14, 15],
    4: [13, 14, 15],
    5: [9, 10, 11, 12, 13, 14, 15],
    6: [9, 10, 11, 12, 13, 14, 15],
  } as Record<number, number[]>,

  // days that differ from the usual week; [] = day off
  exceptions: {
    '2026-12-24': [],
    '2026-12-25': [],
    '2026-12-26': [],
    '2026-12-31': [9, 10, 11],
    '2027-01-01': [],
    '2027-01-06': [],
  } as Record<string, number[]>,

  // hours already taken (sample data)
  booked: {
    '2026-12-12': [9, 10, 13, 14],
    '2026-12-13': [11, 12],
    '2026-12-19': [9, 10, 11],
    '2026-12-20': [13, 14, 15],
    '2027-01-02': [9, 10, 11, 12],
    '2027-02-13': [10, 11, 14, 15],
    '2027-02-14': [9, 10],
  } as Record<string, number[]>,
};

/** The four facts people need before they pick a day. Always visible. */
export const FACTS = [
  { label: 'Gdzie', value: 'Szczyrk. W wybrane dni Białka Tatrzańska.' },
  { label: 'Czas', value: '60 minut na stoku.' },
  { label: 'Cena', value: '300 zł solo, 450 zł za dwie osoby.' },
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
