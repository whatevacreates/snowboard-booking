/*
  The site's language. Polish first; English on the PL/EN switch (top right, next to "Zarezerwuj").
  The choice is kept in localStorage ('wp-lang'), and ?lang=en / ?lang=pl in the address wins.
  Switching reloads the page: the scroll story measures its text blocks once they are laid out,
  so the simplest safe switch is a fresh layout in the other language (the browser keeps the scroll position).
*/
export type Lang = 'pl' | 'en';
const KEY = 'wp-lang';

const detect = (): Lang => {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (q === 'en' || q === 'pl') { localStorage.setItem(KEY, q); return q; }
    return localStorage.getItem(KEY) === 'en' ? 'en' : 'pl';
  } catch { return 'pl'; }
};

export const LANG: Lang = detect();
export const EN = LANG === 'en';
/** pick the text for the current language */
export const t = <T,>(pl: T, en: T): T => (EN ? en : pl);

export function setLang(l: Lang) {
  if (l === LANG) return;
  try { localStorage.setItem(KEY, l); } catch { /* private mode: the URL carries it */ }
  const u = new URL(location.href);
  u.searchParams.set('lang', l);
  location.replace(u.toString());
}

// the page's own language, title and description follow the choice
document.documentElement.lang = LANG;
document.title = t('Wojtek Pawlusiak – treningi snowboardowe', 'Wojtek Pawlusiak – snowboard coaching');
document.querySelector('meta[name="description"]')?.setAttribute('content', t(
  'Więcej trików, więcej stylu, więcej funu. Indywidualne treningi snowboardowe z Wojtkiem Pawlusiakiem. Zarezerwuj termin.',
  'More tricks, more style, more fun. One-on-one snowboard coaching with Wojtek Pawlusiak. Book a session.',
));
