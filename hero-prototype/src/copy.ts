/*
  All the words on the page, in one place. Polish is the default;
  add ?lang=en to the address for English.
  Prices, place and session length are placeholders until Wojtek confirms them.
*/
export type Lang = 'pl' | 'en';

export const COPY = {
  pl: {
    hero: {
      lines: ['Więcej trików.', 'Więcej stylu.', 'Więcej funu.'],
      sub: 'Indywidualne treningi snowboardowe z Wojtkiem Pawlusiakiem. Pro rider, 25 lat na desce.',
      cta: 'Zarezerwuj trening',
      hint: 'Zjedź niżej ↓',
    },
    pill: 'Zarezerwuj',
    beats: [
      {
        title: 'Profesjonalny progres.',
        text: 'Ollie, nollie, butter, switch, obroty, skoki i triki na przeszkodach. Nauczysz się ich krok po kroku, moimi sprawdzonymi metodami.',
      },
      {
        title: '25 lat na desce. Do\u00a0Twojej dyspozycji.',
        text: 'Pokażę Ci, jak szybciej robić postępy, zyskać pełną kontrolę nad deską i wypracować własny styl.',
      },
      {
        title: 'Każdy stok może być Twoim snowparkiem.',
        text: 'Baw się terenem, odkrywaj nowe linie i miej jeszcze więcej frajdy z jazdy.',
      },
    ],
    final: {
      title: 'Wybierz termin.',
      text: 'Nie potrzebujesz doświadczenia we freestyle’u. Wystarczą solidne podstawy i chęć rozwoju.',
      meta: 'Szczyrk · 2 godziny · od 590 zł',
      cta: 'Zarezerwuj trening',
    },
  },
  en: {
    hero: {
      lines: ['More tricks.', 'More style.', 'More fun.'],
      sub: 'One-on-one snowboard sessions with pro rider Wojtek Pawlusiak. 25 years on a board.',
      cta: 'Book a session',
      hint: 'Drop in ↓',
    },
    pill: 'Book',
    beats: [
      {
        title: 'Pro progression.',
        text: 'Ollies, nollies, butters, switch, spins, jumps and jibs. You’ll learn them step by step, with methods I’ve tested over a whole career.',
      },
      {
        title: '25 years on a board. All\u00a0yours.',
        text: 'I’ll show you how to progress faster, take full control of your board and find your own style.',
      },
      {
        title: 'Every slope can be your snowpark.',
        text: 'Play with the terrain, spot new lines and get even more out of every run.',
      },
    ],
    final: {
      title: 'Pick a date.',
      text: 'No freestyle experience needed. Solid basics and the will to progress are enough.',
      meta: 'Szczyrk · 2 hours · from 590 PLN',
      cta: 'Book a session',
    },
  },
} as const;

export const LANG: Lang =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('lang') === 'en' ? 'en' : 'pl';

// where the booking calendar lives (the original booking page, published next to the hero)
export const BOOKING_URL = './rezerwacja/';
