import { useEffect, useMemo, useState } from 'react';
import { addDoc, collection, onSnapshot, orderBy, query, serverTimestamp, where } from 'firebase/firestore';
import { BOOKING as B } from './booking-config';
import { db, type Slot } from './firebase';
import './booking-slots.css';

/*
  The booking panel at the end of the scroll: the list of dates Wojtek announced
  (where, when, how long; he adds them in /admin/ and they arrive live from Firebase).
  No month calendar: people can't block time themselves. Picking a date opens a
  frosted card with a message to Wojtek (group size, contact, what they want to learn).
  People can also skip the dates and just write. Wojtek confirms or moves the date himself.
*/

const MONTHS_OF = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
const DAYS = ['Niedziela', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota'];

const pad = (n: number) => String(n).padStart(2, '0');
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (k: string) => new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10)));
const hoursLabel = (h: number) => `${String(h).replace('.', ',')} h`;
const slotLabel = (s: Slot) => {
  const d = fromKey(s.date);
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS_OF[d.getMonth()]}, ${s.time || 'godzina do ustalenia'}, ${s.place}, ${hoursLabel(s.hours)}`;
};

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
    if (!slot) return `od ${o.prices[1]} zł / h`;
    const p = priceOf(o, slot.hours);
    return p ? `${p} zł` : 'wycena u Wojtka';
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
      setError('Podaj imię i poprawny adres e-mail.');
      return;
    }
    setError('');
    setStatus('sending');
    const request = {
      slotId: slot ? slot.id : null,
      slotLabel: slot ? slotLabel(slot) : '',
      lesson: `${opt.name} (${opt.people})${slot ? ` · ${priceText(opt)}` : ''}`,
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
      const reach = [B.contact.phone && `zadzwoń: ${B.contact.phone}`, B.contact.email && `napisz: ${B.contact.email}`].filter(Boolean).join(' albo ');
      setError(`Nie udało się wysłać. Sprawdź internet i spróbuj jeszcze raz${reach ? `, albo ${reach}` : ''}.`);
    }
  };

  const field = (name: keyof typeof form) => ({
    value: form[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [name]: e.target.value }),
  });

  const price = <b>{priceText(opt)}</b>;

  return (
    <div className={`bk${open ? ' bk--day' : ''}`}>
      {!open && (
        <div className="cal">
          <h2 className="cal__title"><span>Terminy</span> <span>Wojtka</span></h2>
          {/* the facts as labels, like the ones printed on a can: 2 h, the two prices, the group size */}
          <ul className="cal__facts">
            <li>Trening 2 h</li>
            <li>Solo {B.options[0].prices[2]} zł</li>
            <li>Duo {B.options[1].prices[2]} zł</li>
            <li>Grupy do 6 osób</li>
          </ul>
          <p className="cal__lead">Wojtek wpisuje, gdzie i kiedy jeździ.<br />Wybierz termin i napisz do niego.</p>
          {!loaded && <p className="dates__empty">Ładuję terminy…</p>}
          {loaded && upcoming.length === 0 && <p className="dates__empty">Wojtek nie dodał jeszcze terminów.</p>}
          {upcoming.length > 0 && (
            <ul className="dates">
              {upcoming.map((s) => {
                const d = fromKey(s.date);
                return (
                  <li key={s.id}>
                    <button type="button" className="date" disabled={s.taken} onClick={() => pickSlot(s)}
                      aria-label={`${slotLabel(s)}${s.taken ? ', zajęte' : ', napisz do Wojtka'}`}>
                      <span className="date__day"><b>{d.getDate()}</b>{MONTHS_OF[d.getMonth()].slice(0, 3)}</span>
                      <span className="date__info">
                        {/* the dots stay with the word before them, "2 h" never splits */}
                        <strong>{DAYS[d.getDay()]}{'\u00a0· '}{s.place}</strong>
                        <span>{s.time || 'godz. do ustalenia'}{'\u00a0· '}{hoursLabel(s.hours).replace(' ', '\u00a0')}{s.note ? `\u00a0· ${s.note}` : ''}</span>
                      </span>
                      <span className="date__go">
                        {s.taken ? 'Zajęte' : 'Napisz'}
                        {!s.taken && <svg viewBox="0 0 44 24" aria-hidden="true"><path d="M2 12h38M30 3l10 9-10 9" /></svg>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="cal__note">
            <button type="button" className="bk__back" onClick={writeOnly}>
              {loaded && upcoming.length === 0 ? 'Napisz do niego' : 'Nie pasuje żaden termin? Napisz do Wojtka'}
            </button>
          </p>
        </div>
      )}

      <div className="bk__card">
        {open && status === 'sent' && (
          <div className="done">
            <h2>
              <span>Mamy to. </span>
              <span>Do zobaczenia na stoku.</span>
            </h2>
            <p>Wiadomość poszła do Wojtka. Odezwie się, żeby potwierdzić termin albo zaproponować inny.</p>
            {mailed && <p>Kopię wiadomości wysłaliśmy na Twój e-mail.</p>}
            <button type="button" className="bk__back" onClick={close}>Wróć do terminów</button>
          </div>
        )}

        {open && status !== 'sent' && (
          <form className="dayview" onSubmit={send} noValidate>
            <div className="cal__head">
              <button type="button" onClick={close} aria-label="Wróć do terminów"><Chevron dir="left" /></button>
              <strong>{day ? `${DAYS[day.getDay()]}, ${day.getDate()} ${MONTHS_OF[day.getMonth()]}` : 'Wiadomość do Wojtka'}</strong>
              <span />
            </div>

            {day && (
              <fieldset>
                <legend>Termin</legend>
                <div className="chips">
                  {daySlots.map((s) => (
                    <button key={s.id} type="button" aria-pressed={slotId === s.id} disabled={s.taken} onClick={() => setSlotId(s.id)}>
                      {s.taken ? `Zajęte · ${s.place}` : `${s.time || 'godz. do ustalenia'} · ${s.place} · ${hoursLabel(s.hours)}`}
                    </button>
                  ))}
                </div>
                {slot?.note && <p className="slot__note">{slot.note}</p>}
              </fieldset>
            )}

            <fieldset>
              <legend>Trening</legend>
              <div className="opts">
                {B.options.map((o) => (
                  <button key={o.id} type="button" aria-pressed={option === o.id} onClick={() => setOption(o.id)}>
                    <b>{o.name}</b>
                    <span>{o.people}</span>
                    <em>{priceText(o)}</em>
                  </button>
                ))}
              </div>
              <p className="opts__pack">{B.pack}</p>
            </fieldset>

            <div className="fields">
              <label><span>Imię</span><input type="text" autoComplete="given-name" required {...field('name')} /></label>
              <label><span>E-mail</span><input type="email" autoComplete="email" required {...field('email')} /></label>
              <label><span>Telefon <small>(opcjonalnie)</small></span><input type="tel" autoComplete="tel" {...field('phone')} /></label>
              <label className="wide"><span>{day ? 'Co chcesz ogarnąć?' : 'Kiedy, gdzie i co chcesz ogarnąć?'}</span><textarea rows={2} placeholder="np. pierwsze 180, buttery, boxy" {...field('note')} /></label>
            </div>

            {error && <p className="bk__error" role="alert">{error}</p>}

            <div className="sum">
              <p>
                {slot ? <>{slot.time || 'godz. do ustalenia'} · {slot.place} · {hoursLabel(slot.hours)} · </> : <>Bez terminu · </>}
                {opt.name} · {price}
              </p>
              <button type="submit" className="bk__send" disabled={status === 'sending' || (!!day && !slot)}>
                {status === 'sending' ? 'Wysyłam…' : 'Wyślij do Wojtka'}
                <svg viewBox="0 0 40 24" aria-hidden="true"><path d="M0 12h37M27 2l10 10-10 10" /></svg>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
