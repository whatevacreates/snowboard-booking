import { useEffect, useMemo, useState } from 'react';
import { addDoc, collection, onSnapshot, orderBy, query, serverTimestamp, where } from 'firebase/firestore';
import { BOOKING as B } from './booking-config';
import { db, type Slot } from './firebase';
import './booking-slots.css';

/*
  The booking panel at the end of the scroll. Landing on the snow you see only the
  title and one month: round days, long arrows at the sides to change the month.
  Only the days Wojtek added a slot to can be picked (he adds them in /admin/,
  they arrive live from Firebase). Picking a day opens it on a frosted card:
  his slot(s) that day, solo or duo, contact details, send. People can also skip
  the slots and just write to him. Wojtek confirms or changes the date himself.
*/

const MONTHS = ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'];
const MONTHS_OF = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
const DAYS = ['Niedziela', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota'];
const WEEK = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'];

const pad = (n: number) => String(n).padStart(2, '0');
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (k: string) => new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10)));
const monthOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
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

/** the month arrows: the same long line ending in a chevron as the scroll arrow, turned sideways */
const Arrow = ({ dir }: { dir: 'left' | 'right' }) => (
  <svg viewBox="0 0 120 64" aria-hidden="true">
    <path d={dir === 'left' ? 'M118 32H4M34 2 4 32l30 30' : 'M2 32h114M86 2l30 30-30 30'} />
  </svg>
);

type Status = 'idle' | 'sending' | 'sent' | 'error';

export default function Booking() {
  const todayKey = key(new Date());
  const first = monthOf(new Date());
  const last = new Date(first.getFullYear(), first.getMonth() + 12, 1);

  const [slots, setSlots] = useState<Slot[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [month, setMonth] = useState(first);
  const [moved, setMoved] = useState(false);
  const [day, setDay] = useState<Date | null>(null);
  const [inquiry, setInquiry] = useState(false); // writing without a slot
  const [slide, setSlide] = useState<'next' | 'prev'>('next');
  const [slotId, setSlotId] = useState<string | null>(null);
  const [option, setOption] = useState(B.options[0].id);
  const [form, setForm] = useState({ name: '', email: '', phone: '', note: '' });
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');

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

  // open the calendar on the month of the first free slot, until the visitor moves it
  useEffect(() => {
    if (moved) return;
    const next = slots.find((s) => !s.taken);
    if (next) setMonth(monthOf(fromKey(next.date)));
  }, [slots, moved]);

  // a picked slot that got taken or deleted meanwhile is dropped
  useEffect(() => {
    if (slotId && !slots.some((s) => s.id === slotId && !s.taken)) setSlotId(null);
  }, [slots, slotId]);

  const byDay = useMemo(() => {
    const m = new Map<string, Slot[]>();
    for (const s of slots) m.set(s.date, [...(m.get(s.date) ?? []), s]);
    return m;
  }, [slots]);

  const cells = useMemo(() => {
    const y = month.getFullYear();
    const m = month.getMonth();
    const lead = (new Date(y, m, 1).getDay() + 6) % 7; // Monday first
    const count = new Date(y, m + 1, 0).getDate();
    const out: (Date | null)[] = Array(lead).fill(null);
    for (let d = 1; d <= count; d++) out.push(new Date(y, m, d));
    return out;
  }, [month]);

  const shift = (by: number) => {
    setMoved(true);
    setSlide(by > 0 ? 'next' : 'prev');
    setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));
  };
  const opt = B.options.find((o) => o.id === option)!;
  const daySlots = day ? byDay.get(key(day)) ?? [] : [];
  const slot = slots.find((s) => s.id === slotId) ?? null;
  const open = !!day || inquiry;

  const pick = (d: Date) => {
    const free = (byDay.get(key(d)) ?? []).filter((s) => !s.taken);
    setDay(d);
    setInquiry(false);
    setSlotId(free[0]?.id ?? null);
    setStatus('idle');
    setError('');
  };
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
      lesson: `${opt.name} (${opt.people})`,
      name: form.name.trim().slice(0, 100),
      phone: form.phone.trim().slice(0, 40),
      email: form.email.trim().slice(0, 120),
      level: '',
      people: opt.id === 'duo' ? 2 : 1,
      notes: form.note.trim().slice(0, 2000),
      createdAt: serverTimestamp(),
      status: 'new',
    };
    try {
      await addDoc(collection(db, 'requests'), request);
      if (B.web3formsKey) {
        // optional copy to Wojtek's inbox (Web3Forms, free); the request is already saved
        fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            access_key: B.web3formsKey,
            subject: `Prośba o trening: ${request.slotLabel || 'bez terminu'}`,
            from_name: 'Strona Wojtka',
            replyto: request.email,
            Termin: request.slotLabel || 'bez terminu',
            Trening: request.lesson,
            Imie: request.name, Email: request.email, Telefon: request.phone, Wiadomosc: request.notes,
          }),
        }).catch(() => {});
      }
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

  const price = slot ? <b>{opt.price * Number(slot.hours)} zł</b> : <b>{opt.price} zł / h</b>;

  return (
    <div className={`bk${open ? ' bk--day' : ''}`}>
      {!open && (
        <div className="cal">
          <h2 className="cal__title">Zarezerwuj trening</h2>
          <p className="cal__facts">
            {B.options.map((o) => <span key={o.id}><b>{o.name}</b> {o.price} zł / h</span>)}
            <span>Miejsce i czas przy każdym terminie</span>
          </p>
          <div className="cal__body">
            <button type="button" className="cal__arrow" onClick={() => shift(-1)} disabled={month <= first} aria-label="Poprzedni miesiąc"><Arrow dir="left" /></button>
            <div className="cal__month" key={key(month)} data-slide={slide}>
              <strong className="cal__name" aria-live="polite">{MONTHS[month.getMonth()]} {month.getFullYear()}</strong>
              <div className="cal__grid">
                {WEEK.map((w) => <span key={w} className="cal__wd">{w}</span>)}
                {cells.map((d, i) => {
                  if (!d) return <span key={`e${i}`} />;
                  const list = byDay.get(key(d)) ?? [];
                  const free = list.some((s) => !s.taken);
                  return (
                    <button key={i} type="button" className="cal__day" disabled={!free} data-today={key(d) === todayKey || undefined}
                      data-full={(list.length > 0 && !free) || undefined}
                      onClick={() => pick(d)} aria-label={`${d.getDate()} ${MONTHS_OF[d.getMonth()]}${free ? ', jest termin Wojtka' : list.length ? ', zajęte' : ', brak terminów'}`}>
                      {d.getDate()}
                    </button>
                  );
                })}
              </div>
            </div>
            <button type="button" className="cal__arrow" onClick={() => shift(1)} disabled={month >= last} aria-label="Następny miesiąc"><Arrow dir="right" /></button>
          </div>
          <p className="cal__note">
            {loaded && !slots.some((s) => !s.taken) && <>Wojtek nie dodał jeszcze wolnych terminów. </>}
            <button type="button" className="bk__back" onClick={writeOnly}>
              {loaded && !slots.some((s) => !s.taken) ? 'Napisz do niego' : 'Nie pasuje żaden termin? Napisz do Wojtka'}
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
            <p>Prośba poszła do Wojtka. Wojtek odezwie się, żeby potwierdzić termin.</p>
            <button type="button" className="bk__back" onClick={close}>Wróć do kalendarza</button>
          </div>
        )}

        {open && status !== 'sent' && (
          <form className="dayview" onSubmit={send} noValidate>
            <div className="cal__head">
              <button type="button" onClick={close} aria-label="Wróć do kalendarza"><Chevron dir="left" /></button>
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
                    <em>{slot ? `${o.price * Number(slot.hours)} zł` : `${o.price} zł / h`}</em>
                  </button>
                ))}
              </div>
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
                {status === 'sending' ? 'Wysyłam…' : 'Wyślij prośbę'}
                <svg viewBox="0 0 40 24" aria-hidden="true"><path d="M0 12h37M27 2l10 10-10 10" /></svg>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
