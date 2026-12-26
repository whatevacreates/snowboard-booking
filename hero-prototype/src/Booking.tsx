import { useEffect, useMemo, useState } from 'react';
import { BOOKING as B } from './booking-config';
import type { Slot } from './firebase'; // the type only: the code itself loads on demand
import './booking-slots.css';
import { EN, t } from './lang';

/*
  The booking panel at the end of the scroll: the list of dates Wojtek announced
  (where, when, how long; he adds them in /admin/ and they arrive live from Firebase).
  No month calendar: people can't block time themselves. Picking a date opens a
  frosted card with a message to Wojtek (group size, contact, what they want to learn).
  People can also skip the dates and just write. Wojtek confirms or moves the date himself.
*/

const MONTHS_OF_PL = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
const DAYS_PL = ['Niedziela', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota'];
const MONTHS_OF = EN ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] : MONTHS_OF_PL;
const DAYS = EN ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] : DAYS_PL;
const TBC = t('godz. do ustalenia', 'time TBC');

const pad = (n: number) => String(n).padStart(2, '0');
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (k: string) => new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10)));
const hoursLabel = (h: number) => `${EN ? String(h) : String(h).replace('.', ',')} h`;
/** under the hours: the start time, on its own. Without a time there is nothing there (the line stays, empty) */
const startLabel = (s: Slot) => (s.time ? s.time.replace(/^0(\d:)/, '$1') : '');
/** under the place: the weekday, worked out from the date, then Wojtek's note on the next line (not when the note only repeats the weekday) */
const dayLine = (s: Slot) => {
  const n = fromKey(s.date).getDay();
  const wd = DAYS[n];
  const note = (s.note || '').trim();
  const repeats = [wd, DAYS_PL[n]].some((w) => w.toLowerCase() === note.toLowerCase());
  // the note starts a line of its own under the weekday
  return note && !repeats ? <>{wd}<br />{note}</> : wd;
};
/** the slot in words, on the page */
const slotLabel = (s: Slot) => {
  const d = fromKey(s.date);
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS_OF[d.getMonth()]}, ${s.time || t('godzina do ustalenia', 'time to be agreed')}, ${s.place}, ${hoursLabel(s.hours)}`;
};
/** the slot in words for Wojtek (his admin app and e-mails stay Polish) */
const slotLabelPl = (s: Slot) => {
  const d = fromKey(s.date);
  return `${DAYS_PL[d.getDay()]}, ${d.getDate()} ${MONTHS_OF_PL[d.getMonth()]}, ${s.time || 'godzina do ustalenia'}, ${s.place}, ${String(s.hours).replace('.', ',')} h`;
};
type Opt = (typeof B.options)[number];
const optName = (o: Opt) => (EN ? o.nameEn : o.name);

const Chevron = ({ dir }: { dir: 'left' | 'right' }) => (
  <svg viewBox="0 0 30 52" aria-hidden="true">
    <path d={dir === 'left' ? 'M26 3 4 26l22 23' : 'M4 3l22 23L4 49'} />
  </svg>
);

type Status = 'idle' | 'sending' | 'sent' | 'error';

/** Sends one EmailJS template; true if it went out. */
const mail = (template: string, params: Record<string, string>) =>
  fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ service_id: B.emailjs.serviceId, template_id: template, user_id: B.emailjs.publicKey, template_params: params }),
  }).then((r) => r.ok, () => false);

/** The message to Wojtek and the copy to the sender. Off until EmailJS is set up in booking-config.ts. */
const mailBoth = async (params: Record<string, string>) => {
  const { publicKey, serviceId, toWojtek, toSender } = B.emailjs;
  if (!publicKey || !serviceId || !toWojtek) return false;
  const [, copy] = await Promise.all([mail(toWojtek, params), toSender ? mail(toSender, params) : Promise.resolve(false)]);
  return copy;
};

/** ready: the first screen is in, so the photo and the dates may load */
export default function Booking({ ready, photo }: { ready: boolean; photo: string }) {
  const todayKey = key(new Date());

  const [slots, setSlots] = useState<Slot[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [day, setDay] = useState<Date | null>(null);
  const [inquiry, setInquiry] = useState(false); // writing without a slot
  const [slotId, setSlotId] = useState<string | null>(null);
  const [option, setOption] = useState(B.options[0].id);
  const [form, setForm] = useState({ name: '', email: '', phone: '', note: '' });
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');
  const [mailed, setMailed] = useState(false); // the sender got a copy by e-mail

  // Wojtek's upcoming slots, live
  useEffect(() => {
    // only on the dev server: ?demo shows sample dates, so the cards can be checked when Wojtek has none
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('demo')) {
      // ?demo=long: ten dates with long place names, to see how the list holds up
      const places = ['Szklarska Poręba – Szrenica', 'Białka Tatrzańska – Kotelnica', 'Zakopane – Kasprowy Wierch', 'Karpacz – Biały Jar', 'Świeradów-Zdrój – Stóg Izerski', 'Bukowina Tatrzańska – Rusiński', 'Czarna Góra – Żmija', 'Szczyrk – Skrzyczne', 'Krynica-Zdrój – Jaworzyna Krynicka', 'Zieleniec – Nartorama'];
      const times = ['08:45', '', '10:00', '13:30', '', '09:00', '11:15', '', '14:00', '08:00'];
      const notes = ['', 'Spotkanie przy dolnej stacji kolei', '', '', 'Tylko freestyle', '', '', '', 'Zbiórka pod wypożyczalnią', ''];
      const long: Slot[] = places.map((place, i) => ({
        id: `long${i}`, date: key(new Date(2026, 11, 27 + i * 2)), time: times[i], place, hours: i % 4 === 1 ? 1.5 : 2, note: notes[i], taken: i === 3 || i === 7,
      } as Slot));
      setSlots(new URLSearchParams(location.search).get('demo') === 'long' ? long : [
        { id: 'demo1', date: '2026-12-27', time: '08:45', place: 'Białka Tatrzańska', hours: 2, note: '', taken: false },
        { id: 'demo2', date: '2026-12-29', time: '', place: 'Szklarska Poręba – Szrenica', hours: 1.5, note: 'Spotkanie przy dolnej stacji', taken: false },
        { id: 'demo3', date: '2027-01-03', time: '13:30', place: 'Zieleniec', hours: 2, note: '', taken: true },
      ] as Slot[]);
      setLoaded(true);
      return;
    }
    if (!ready) return;
    let stop = () => {};
    let gone = false;
    const failed = (err: unknown) => { console.error(err); setLoaded(true); };
    import('./firebase').then(({ watchSlots }) => {
      if (gone) return;
      stop = watchSlots(todayKey, (list) => {
        setSlots(list.sort((a, b) => (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99'))));
        setLoaded(true);
      }, failed);
    }).catch(failed);
    return () => { gone = true; stop(); };
  }, [todayKey, ready]);


  // a picked slot that got taken or deleted meanwhile is dropped
  useEffect(() => {
    if (slotId && !slots.some((s) => s.id === slotId && !s.taken)) setSlotId(null);
  }, [slots, slotId]);

  const byDay = useMemo(() => {
    const m = new Map<string, Slot[]>();
    for (const s of slots) m.set(s.date, [...(m.get(s.date) ?? []), s]);
    return m;
  }, [slots]);


  // the dates he announced, soonest first (a list, not a month calendar: Wojtek posts where and when he rides)
  const upcoming = slots;
  const pickSlot = (s: Slot) => {
    setDay(fromKey(s.date));
    setInquiry(false);
    setSlotId(s.id);
    setStatus('idle');
    setError('');
  };
  const opt = B.options.find((o) => o.id === option)!;
  // total for a group and a length, from Wojtek's price list; null if the length isn't on it
  const priceOf = (o: (typeof B.options)[number], hours?: number) => (hours ? o.prices[Number(hours)] ?? null : null);
  // the total for the picked length; with no date, or a length not on the list, the price of one hour
  const priceShow = (o: (typeof B.options)[number]) => {
    const p = priceOf(o, slot?.hours);
    return p ? { n: p, unit: 'zł' } : { n: o.prices[1], unit: 'zł/h' };
  };
  const priceText = (o: (typeof B.options)[number]) => { const s = priceShow(o); return `${s.n} ${s.unit}`; };
  const daySlots = day ? byDay.get(key(day)) ?? [] : [];
  const slot = slots.find((s) => s.id === slotId) ?? null;
  const open = !!day || inquiry;

  const writeOnly = () => {
    setDay(null);
    setInquiry(true);
    setSlotId(null);
    setStatus('idle');
    setError('');
  };
  const close = () => { setDay(null); setInquiry(false); setStatus('idle'); };
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !/^\S+@\S+\.\S+$/.test(form.email.trim()) || form.phone.replace(/\D/g, '').length < 7) {
      setError(t('Podaj imię, poprawny adres e-mail i numer telefonu.', 'Please enter your name, a valid email address and your phone number.'));
      return;
    }
    setError('');
    setStatus('sending');
    const request = {
      slotId: slot ? slot.id : null,
      slotLabel: slot ? slotLabelPl(slot) : '',
      // in Polish for Wojtek; "· EN" tells him to answer in English
      lesson: `${opt.name === opt.people ? opt.name : `${opt.name} (${opt.people})`} · ${priceText(opt)}${EN ? ' · EN' : ''}`,
      name: form.name.trim().slice(0, 100),
      phone: form.phone.trim().slice(0, 40),
      email: form.email.trim().slice(0, 120),
      level: '',
      people: opt.count,
      notes: form.note.trim().slice(0, 2000),
      status: 'new',
    };
    try {
      const { sendRequest } = await import('./firebase');
      await sendRequest(request); // (it adds the time)
      // the message is saved; now the e-mails: one to Wojtek, a copy to the sender (EmailJS)
      setMailed(await mailBoth({
        to_email: B.wojtekEmail,     // template 1 goes here (Wojtek)
        wojtek_email: B.wojtekEmail, // template 2's Reply To: the sender's answer reaches Wojtek
        name: request.name,
        email: request.email,
        phone: request.phone,
        termin: request.slotLabel || 'bez terminu (napisz, kiedy pasuje)',
        trening: request.lesson,
        wiadomosc: request.notes || '–',
      }));
      setForm({ name: '', email: '', phone: '', note: '' });
      setStatus('sent');
    } catch (err) {
      console.error(err);
      setStatus('error');
      const reach = [B.contact.phone && `${t('zadzwoń', 'call')}: ${B.contact.phone}`, B.contact.email && `${t('napisz', 'email')}: ${B.contact.email}`].filter(Boolean).join(t(' albo ', ' or '));
      setError(t(`Nie udało się wysłać. Sprawdź internet i spróbuj jeszcze raz${reach ? `, albo ${reach}` : ''}.`,
        `Couldn't send. Check your connection and try again${reach ? `, or ${reach}` : ''}.`));
    }
  };

  const field = (name: keyof typeof form) => ({
    value: form[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [name]: e.target.value }),
  });

  return (
    // the form closes with the little cross, a click outside the card, or Esc
    <div className={`bk${open ? ' bk--day' : ''}`} onClick={(e) => { if (open && !(e.target as Element).closest('.bk__card')) close(); }}>
      {/* Wojtek with his board, standing in the bottom right corner of the screen, behind the panel */}
      <img className="bk__wojtek" src={ready ? photo : undefined} width={1375} height={1659} alt={t('Wojtek z deską', 'Wojtek with his board')} decoding="async" />
      {/* the way over to Gniazdo LAB (published next to this page at /lab/): on its own, at the very bottom of the screen */}
      {!open && (
        <p className="bk__lab">
          <span>{t('Wybierasz sprzęt?', 'Choosing gear?')} </span><a href={`./lab/?lang=${EN ? 'en' : 'pl'}`}>Gniazdo LAB</a>
        </p>
      )}
      {!open && (
        <div className="cal">
          <h2 className="cal__title">{EN ? <><span>Wojtek’s</span> <span>dates</span></> : <><span>Terminy</span> <span>Wojtka</span></>}</h2>
          {/* the facts as labels, like the ones printed on a can: 2 h, the two prices, the group size */}
          <ul className="cal__facts">
            <li>{t('Trening 2 h', '2 h session')}</li>
            <li>Solo {B.options[0].prices[2]} zł</li>
            <li>Duo {B.options[1].prices[2]} zł</li>
            <li>{t('Grupy do 6 osób', 'Groups up to 6')}</li>
          </ul>
          <p className="cal__lead">{t(<>Wojtek wpisuje, gdzie i kiedy jeździ.<br />Wybierz termin i napisz do niego.</>, <>Wojtek posts where and when he rides.<br />Pick a date and write to him.</>)}</p>
          {!loaded && <p className="dates__empty">{t('Ładuję terminy…', 'Loading dates…')}</p>}
          {loaded && upcoming.length === 0 && <p className="dates__empty">{t('Wojtek nie dodał jeszcze terminów.', 'Wojtek hasn’t added any dates yet.')}</p>}
          {upcoming.length > 0 && (
            <ul className="dates">
              {upcoming.map((s) => {
                const d = fromKey(s.date);
                return (
                  <li key={s.id}>
                    <button type="button" className="date" disabled={s.taken} onClick={() => pickSlot(s)}
                      aria-label={`${slotLabel(s)}${s.taken ? t(', zajęte', ', taken') : t(', napisz do Wojtka', ', write to Wojtek')}`}>
                      {/* a ticket: the day, how long, and the place as the biggest word */}
                      <span className="date__day"><b>{d.getDate()}</b><span>{MONTHS_OF[d.getMonth()].slice(0, 3)}</span></span>
                      <span className="date__dur"><b>{hoursLabel(s.hours).replace(' ', '')}</b><span>{startLabel(s)}</span></span>
                      <span className="date__place"><b className={s.place.length > 30 ? 'is-xlong' : s.place.length > 24 ? 'is-long' : undefined}>{s.place}</b><span>{dayLine(s)}</span></span>
                      {/* a white circle with an arrow; a taken date says so in words (the button's label carries the full sentence) */}
                      <span className="date__go">
                        {s.taken ? t('Zajęte', 'Taken') : <svg viewBox="0 0 44 24" aria-hidden="true"><path d="M2 12h38M30 3l10 9-10 9" /></svg>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="cal__note">
            <button type="button" className="bk__back" onClick={writeOnly}>
              {/* the question is plain text; only the way out is underlined */}
              {!(loaded && upcoming.length === 0) && <>{t('Nie pasuje żaden termin?', 'None of the dates work?')} </>}
              <u>{loaded && upcoming.length === 0 ? t('Napisz do niego', 'Write to him') : t('Napisz do Wojtka', 'Write to Wojtek')}</u>
            </button>
          </p>
        </div>
      )}

      <div className="bk__card">
        {open && status === 'sent' && (
          <div className="done">
            <h2>
              <span>{t('Mamy to. ', 'Got it. ')}</span>
              <span>{t('Do zobaczenia na stoku.', 'See you on the slope.')}</span>
            </h2>
            <p>{t('Wiadomość poszła do Wojtka. Odezwie się, żeby potwierdzić termin albo zaproponować inny.', 'Your message went to Wojtek. He’ll get back to you to confirm the date or suggest another one.')}</p>
            {mailed && <p>{t('Kopię wiadomości wysłaliśmy na Twój e-mail.', 'We’ve sent a copy of your message to your email.')}</p>}
            <button type="button" className="bk__back" onClick={close}>{t('Wróć do terminów', 'Back to the dates')}</button>
          </div>
        )}

        {open && status !== 'sent' && (
          <form className="dayview" onSubmit={send} noValidate>
            {/* poster layout: blocks with white gutters. The head block: the way back, the place with the
                day and date under it (one size, one font), the start time with the length under it on the right */}
            <button type="button" className="dv__close" onClick={close} aria-label={t('Zamknij', 'Close')}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg>
            </button>
            <header className="dv__head">
              <h2 className="dv__title">
                <span>{slot ? slot.place : t('Wiadomość do Wojtka', 'Message to Wojtek')}</span>
                {day && <span className="dv__date">{DAYS[day.getDay()]}, {day.getDate()} {MONTHS_OF[day.getMonth()]}</span>}
              </h2>
              {slot && <p className="dv__time">{slot.time && <b>{slot.time.replace(/^0(\d:)/, '$1')}</b>}<b>{hoursLabel(slot.hours)}</b></p>}
            </header>

            {/* more than one date that day: pick one */}
            {day && daySlots.length > 1 && (
              <div className="dv__slots" role="group" aria-label={t('Termin', 'Date')}>
                {daySlots.map((s) => (
                  <button key={s.id} type="button" className="dv__slot" aria-pressed={slotId === s.id} disabled={s.taken} onClick={() => setSlotId(s.id)}>
                    <b>{s.place}</b>
                    <span>{s.taken ? t('Zajęte', 'Taken') : `${hoursLabel(s.hours)} · ${s.time || TBC}`}</span>
                  </button>
                ))}
              </div>
            )}

            <div className="dv__sec">
              <div className="opts" role="group" aria-label={t('Ile osób', 'How many people')}>
                {B.options.map((o) => {
                  const p = priceShow(o);
                  return (
                    <button key={o.id} type="button" aria-pressed={option === o.id} onClick={() => setOption(o.id)}>
                      <b>{optName(o)}</b>
                      <em>{p.n} {p.unit}</em>
                    </button>
                  );
                })}
              </div>
              <div className="pack">
                <b className="pack__name">{B.pack.name}</b>
                <p>{EN ? B.pack.en : B.pack.pl}</p>
                <b className="pack__price">{B.pack.price} zł</b>
              </div>
            </div>

            <div className="dv__sec fields">
              <label><span>{t('Imię', 'Name')}</span><input type="text" autoComplete="given-name" required {...field('name')} /></label>
              <label><span>{t('Telefon', 'Phone')}</span><input type="tel" autoComplete="tel" required {...field('phone')} /></label>
              {/* an e-mail address can be long: a row of its own */}
              <label className="wide"><span>E-mail</span><input type="email" autoComplete="email" required {...field('email')} /></label>
              <label className="wide"><span>{day ? t('Co chcesz ogarnąć?', 'What do you want to work on?') : t('Kiedy, gdzie i co chcesz ogarnąć?', 'When, where and what do you want to work on?')}</span><span className="grow" data-text={`${form.note} `}><textarea rows={1} {...field('note')} /></span></label>
            </div>

            {error && <p className="bk__error" role="alert">{error}</p>}

            {/* the end: only the button (where, when and the price are already above) */}
            <div className="sum">
              <button type="submit" className="bk__send" disabled={status === 'sending' || (!!day && !slot)}>
                <span>{status === 'sending' ? t('Wysyłam…', 'Sending…') : t('Wyślij do Wojtka', 'Send to Wojtek')}</span>
                <i aria-hidden="true"><svg viewBox="0 0 44 24"><path d="M2 12h38M30 3l10 9-10 9" /></svg></i>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
