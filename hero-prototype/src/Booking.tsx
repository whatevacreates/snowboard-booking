import { useEffect, useMemo, useState } from 'react';
import { addDoc, collection, onSnapshot, orderBy, query, serverTimestamp, where } from 'firebase/firestore';
import { BOOKING as B } from './booking-config';
import { db, type Slot } from './firebase';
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
/** under the place: the weekday, worked out from the date, then Wojtek's note (not when the note only repeats the weekday) */
const dayLine = (s: Slot) => {
  const n = fromKey(s.date).getDay();
  const wd = DAYS[n];
  const note = (s.note || '').trim();
  const repeats = [wd, DAYS_PL[n]].some((w) => w.toLowerCase() === note.toLowerCase());
  return note && !repeats ? `${wd}\u00a0· ${note}` : wd;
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
const optPeople = (o: Opt) => (EN ? o.peopleEn : o.people);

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

export default function Booking() {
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
    const q = query(collection(db, 'slots'), where('date', '>=', todayKey), orderBy('date'));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Slot, 'id'>) }))
          .sort((a, b) => (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99')));
        setSlots(list);
        setLoaded(true);
      },
      (err) => { console.error(err); setLoaded(true); },
    );
  }, [todayKey]);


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
  const priceText = (o: (typeof B.options)[number]) => {
    if (!slot) return t(`od ${o.prices[1]} zł / h`, `from ${o.prices[1]} zł / h`);
    const p = priceOf(o, slot.hours);
    return p ? `${p} zł` : t('wycena u Wojtka', 'price from Wojtek');
  };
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

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      setError(t('Podaj imię i poprawny adres e-mail.', 'Please enter your name and a valid email address.'));
      return;
    }
    setError('');
    setStatus('sending');
    const request = {
      slotId: slot ? slot.id : null,
      slotLabel: slot ? slotLabelPl(slot) : '',
      // in Polish for Wojtek; "· EN" tells him to answer in English
      lesson: `${opt.name} (${opt.people})${slot ? ` · ${priceOf(opt, slot.hours) ? `${priceOf(opt, slot.hours)} zł` : 'wycena u Wojtka'}` : ''}${EN ? ' · EN' : ''}`,
      name: form.name.trim().slice(0, 100),
      phone: form.phone.trim().slice(0, 40),
      email: form.email.trim().slice(0, 120),
      level: '',
      people: opt.count,
      notes: form.note.trim().slice(0, 2000),
      createdAt: serverTimestamp(),
      status: 'new',
    };
    try {
      await addDoc(collection(db, 'requests'), request);
      // the message is saved; now the e-mails: one to Wojtek, a copy to the sender (EmailJS)
      setMailed(await mailBoth({
        name: request.name,
        email: request.email,
        phone: request.phone || '–',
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

  const price = <b>{priceText(opt)}</b>;

  return (
    <div className={`bk${open ? ' bk--day' : ''}`}>
      {/* Wojtek with his board, standing in the bottom right corner of the screen, behind the panel */}
      <img className="bk__wojtek" src="./images/wojtek-board.webp" width={1375} height={1659} alt={t('Wojtek z deską', 'Wojtek with his board')} decoding="async" />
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
            <div className="cal__head">
              <button type="button" onClick={close} aria-label={t('Wróć do terminów', 'Back to the dates')}><Chevron dir="left" /></button>
              <strong>{day ? `${DAYS[day.getDay()]}, ${day.getDate()} ${MONTHS_OF[day.getMonth()]}` : t('Wiadomość do Wojtka', 'Message to Wojtek')}</strong>
              <span />
            </div>

            {day && (
              <fieldset>
                <legend>{t('Termin', 'Date')}</legend>
                <div className="chips">
                  {daySlots.map((s) => (
                    <button key={s.id} type="button" aria-pressed={slotId === s.id} disabled={s.taken} onClick={() => setSlotId(s.id)}>
                      {s.taken ? `${t('Zajęte', 'Taken')} · ${s.place}` : `${s.time || TBC} · ${s.place} · ${hoursLabel(s.hours)}`}
                    </button>
                  ))}
                </div>
                {slot?.note && <p className="slot__note">{slot.note}</p>}
              </fieldset>
            )}

            <fieldset>
              <legend>{t('Trening', 'Session')}</legend>
              <div className="opts">
                {B.options.map((o) => (
                  <button key={o.id} type="button" aria-pressed={option === o.id} onClick={() => setOption(o.id)}>
                    <b>{optName(o)}</b>
                    <span>{optPeople(o)}</span>
                    <em>{priceText(o)}</em>
                  </button>
                ))}
              </div>
              <p className="opts__pack">{EN ? B.packEn : B.pack}</p>
            </fieldset>

            <div className="fields">
              <label><span>{t('Imię', 'Name')}</span><input type="text" autoComplete="given-name" required {...field('name')} /></label>
              <label><span>E-mail</span><input type="email" autoComplete="email" required {...field('email')} /></label>
              <label><span>{t('Telefon', 'Phone')} <small>{t('(opcjonalnie)', '(optional)')}</small></span><input type="tel" autoComplete="tel" {...field('phone')} /></label>
              <label className="wide"><span>{day ? t('Co chcesz ogarnąć?', 'What do you want to work on?') : t('Kiedy, gdzie i co chcesz ogarnąć?', 'When, where and what do you want to work on?')}</span><textarea rows={2} placeholder={t('np. pierwsze 180, buttery, boxy', 'e.g. first 180, butters, boxes')} {...field('note')} /></label>
            </div>

            {error && <p className="bk__error" role="alert">{error}</p>}

            <div className="sum">
              <p>
                {slot ? <>{slot.time || TBC} · {slot.place} · {hoursLabel(slot.hours)} · </> : <>{t('Bez terminu', 'No date')} · </>}
                {optName(opt)} · {price}
              </p>
              <button type="submit" className="bk__send" disabled={status === 'sending' || (!!day && !slot)}>
                {status === 'sending' ? t('Wysyłam…', 'Sending…') : t('Wyślij do Wojtka', 'Send to Wojtek')}
                <svg viewBox="0 0 40 24" aria-hidden="true"><path d="M0 12h37M27 2l10 10-10 10" /></svg>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
