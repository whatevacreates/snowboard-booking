/*
 * Everything Wojtek may want to change lives in this file:
 * lessons and prices, the season, working hours, taken slots, and contact details.
 *
 * Dates are written as 'YYYY-MM-DD'. Hours are full hours (9 = 9:00).
 */
window.SITE_CONFIG = {
  // TODO: real contact details.
  contact: {
    email: 'rezerwacje@example.com',
    phone: '',            // e.g. '+48 600 000 000'
    instagram: '',        // e.g. 'https://instagram.com/…'
  },

  // Where booking requests go.
  // Empty  -> the visitor's email app opens with a ready-made message to contact.email.
  // Filled -> the form POSTs JSON here (works with Formspree, Getform, your own API, …).
  formEndpoint: '',

  // TODO: prices are placeholders, confirm them with Wojtek.
  lessons: [
    {
      id: 'start',
      name: 'Pierwsze kroki',
      description: 'Pierwszy raz na desce: postawa, hamowanie i pierwsze skręty.',
      pricePerHour: 250,
    },
    {
      id: 'technika',
      name: 'Technika i carving',
      description: 'Już jeździsz. Czysta krawędź, kontrola prędkości, każdy stok.',
      pricePerHour: 280,
    },
    {
      id: 'freestyle',
      name: 'Freestyle i park',
      description: 'Skoki, boxy, raile i pierwsze triki, krok po kroku i bezpiecznie.',
      pricePerHour: 320,
    },
    {
      id: 'grupa',
      name: 'Lekcja w grupie',
      description: 'Od 2 do 4 osób na podobnym poziomie. Cena za całą grupę.',
      pricePerHour: 450,
      group: { min: 2, max: 4 },
    },
  ],

  durations: [1, 2, 3],
  defaultDuration: 2,

  season: { start: '2026-12-12', end: '2027-04-11' },

  // The day grid shown in the schedule: first lesson can start at `from`,
  // the last one has to end by `to`.
  day: { from: 9, to: 16 },

  // Requests closer than this many hours from now are not offered.
  minNoticeHours: 12,

  // Usual working hours per weekday. 0 = Sunday, 1 = Monday … 6 = Saturday.
  weekly: {
    0: [9, 10, 11, 12, 13, 14, 15],
    1: [],
    2: [13, 14, 15],
    3: [9, 10, 11, 12, 13, 14, 15],
    4: [13, 14, 15],
    5: [9, 10, 11, 12, 13, 14, 15],
    6: [9, 10, 11, 12, 13, 14, 15],
  },

  // Days that differ from the usual week. [] = day off.
  exceptions: {
    '2026-12-24': [],
    '2026-12-25': [],
    '2026-12-26': [],
    '2026-12-31': [9, 10, 11],
    '2027-01-01': [],
    '2027-01-06': [],
  },

  // Hours that are already taken.
  booked: {
    '2026-12-12': [9, 10, 13, 14],
    '2026-12-13': [11, 12],
    '2026-12-19': [9, 10, 11],
    '2026-12-20': [13, 14, 15],
    '2027-01-02': [9, 10, 11, 12],
    '2027-02-13': [10, 11, 14, 15],
    '2027-02-14': [9, 10],
  },
};
