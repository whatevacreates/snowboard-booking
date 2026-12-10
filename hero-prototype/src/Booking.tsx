import { useMemo, useState } from 'react';
import { BOOKING as B } from './booking-config';

/*
  The booking panel at the end of the scroll. Landing on the snow you see only the
  title and one month: round days, long arrows at the sides to change the month.
  Picking a day opens that day on a frosted card: start time, solo or duo,
  contact details, send. (Practical facts stay in booking-config.ts.)
*/

const MONTHS = ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'];
const MONTHS_OF = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
const DAYS = ['Niedziela', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota'];
const WEEK = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'];

const pad = (n: number) => String(n).padStart(2, '0');
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const monthStart = (s: string) => new Date(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, 1);

/** hourly calendar slots one session takes up */
const SLOTS = Math.ceil(B.sessionMinutes / 60);
/** when a session that starts at `hour` ends, e.g. 10 -> "11:15" */
const endOf = (hour: number) => {
  const m = hour * 60 + B.sessionMinutes;
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
};

/** start hours that are still free for a full session on that day */
function startsOn(d: Date): number[] {
  const k = key(d);
  if (k < B.season.start || k > B.season.end) return [];
  const base = k in B.exceptions ? B.exceptions[k] : B.weekly[d.getDay()] ?? [];
  const taken = B.booked[k] ?? [];
  const free = base.filter((h) => !taken.includes(h));
  const earliest = Date.now() + B.minNoticeHours * 3600e3;
  return free.filter((h) => {
    for (let i = 0; i < SLOTS; i++) if (!free.includes(h + i)) return false;
    if (h * 60 + B.sessionMinutes > B.day.to * 60) return false;
    const t = new Date(d);
    t.setHours(h, 0, 0, 0);
    return t.getTime() >= earliest;
  });
}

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

type Status = 'idle' | 'sending' | 'sent' | 'mail' | 'error';

export default function Booking() {
  const first = monthStart(B.season.start);
  const last = monthStart(B.season.end);
  const [month, setMonth] = useState(() => {
    const now = new Date();
    const m = new Date(now.getFullYear(), now.getMonth(), 1);
    return m < first ? first : m > last ? last : m;
  });
  const [day, setDay] = useState<Date | null>(null);
  const [slide, setSlide] = useState<'next' | 'prev'>('next');
  const [hour, setHour] = useState<number | null>(null);
  const [option, setOption] = useState(B.options[0].id);
  const [form, setForm] = useState({ name: '', email: '', phone: '', note: '' });
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');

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
    setSlide(by > 0 ? 'next' : 'prev');
    setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));
  };
  const opt = B.options.find((o) => o.id === option)!;
  const hours = day ? startsOn(day) : [];
  const todayKey = key(new Date());

  const pick = (d: Date) => {
    const s = startsOn(d);
    setDay(d);
    setHour(s[0] ?? null);
    setStatus('idle');
    setError('');
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!day || hour === null) return;
    if (!form.name.trim() || !/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      setError('Podaj imię i poprawny adres e-mail.');
      return;
    }
    setError('');
    const when = `${DAYS[day.getDay()]}, ${day.getDate()} ${MONTHS_OF[day.getMonth()]} ${day.getFullYear()}, ${hour}:00–${endOf(hour)}`;
    const subject = `Rezerwacja treningu: ${when}`;
    const body = [`Termin: ${when}`, `Trening: ${opt.name} (${opt.people}), ${opt.price} zł`, `Imię: ${form.name}`, `E-mail: ${form.email}`, form.phone && `Telefon: ${form.phone}`, form.note && `Wiadomość: ${form.note}`].filter(Boolean).join('\n');
    if (!B.formEndpoint) {
      window.location.href = `mailto:${B.contact.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      setStatus('mail');
      return;
    }
    setStatus('sending');
    try {
      const res = await fetch(B.formEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ subject, date: key(day), hour, minutes: B.sessionMinutes, option: opt.id, price: opt.price, ...form }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setStatus('sent');
    } catch {
      setStatus('error');
      setError(`Nie udało się wysłać. Spróbuj jeszcze raz albo napisz na ${B.contact.email}.`);
    }
  };

  const field = (name: keyof typeof form) => ({
    value: form[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [name]: e.target.value }),
  });

  return (
    <div className={`bk${day ? ' bk--day' : ''}`}>
      {!day && (
        <div className="cal">
          <h2 className="cal__title">Zarezerwuj trening</h2>
          <div className="cal__body">
            <button type="button" className="cal__arrow" onClick={() => shift(-1)} disabled={month <= first} aria-label="Poprzedni miesiąc"><Arrow dir="left" /></button>
            <div className="cal__month" key={key(month)} data-slide={slide}>
              <strong className="cal__name" aria-live="polite">{MONTHS[month.getMonth()]} {month.getFullYear()}</strong>
              <div className="cal__grid" role="grid">
                {WEEK.map((w) => <span key={w} className="cal__wd">{w}</span>)}
                {cells.map((d, i) => {
                  if (!d) return <span key={`e${i}`} />;
                  const free = startsOn(d).length > 0;
                  return (
                    <button key={i} type="button" className="cal__day" disabled={!free} data-today={key(d) === todayKey || undefined}
                      onClick={() => pick(d)} aria-label={`${d.getDate()} ${MONTHS_OF[d.getMonth()]}${free ? ', wolne terminy' : ', brak terminów'}`}>
                      {d.getDate()}
                    </button>
                  );
                })}
              </div>
            </div>
            <button type="button" className="cal__arrow" onClick={() => shift(1)} disabled={month >= last} aria-label="Następny miesiąc"><Arrow dir="right" /></button>
          </div>
        </div>
      )}

      <div className="bk__card">
        {day && (status === 'sent' || status === 'mail') && (
          <div className="done">
            <h2>
              <span>Mamy to. </span>
              <span>Do zobaczenia na stoku.</span>
            </h2>
            <p>
              {status === 'sent'
                ? 'Prośba poszła do Wojtka. Potwierdzenie przyjdzie na Twojego maila w ciągu 24 godzin.'
                : 'Otworzyła się Twoja poczta z gotową wiadomością. Wyślij ją, a potwierdzenie przyjdzie w ciągu 24 godzin.'}
            </p>
            <button type="button" className="bk__back" onClick={() => { setDay(null); setStatus('idle'); }}>Wybierz kolejny termin</button>
          </div>
        )}

        {day && status !== 'sent' && status !== 'mail' && (
          <form className="dayview" onSubmit={send} noValidate>
            <div className="cal__head">
              <button type="button" onClick={() => setDay(null)} aria-label="Wróć do kalendarza"><Chevron dir="left" /></button>
              <strong>{DAYS[day.getDay()]}, {day.getDate()} {MONTHS_OF[day.getMonth()]}</strong>
              <span />
            </div>

            <fieldset>
              <legend>Start</legend>
              <div className="chips">
                {hours.map((h) => (
                  <button key={h} type="button" aria-pressed={hour === h} onClick={() => setHour(h)}>{h}:00</button>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend>Trening</legend>
              <div className="opts">
                {B.options.map((o) => (
                  <button key={o.id} type="button" aria-pressed={option === o.id} onClick={() => setOption(o.id)}>
                    <b>{o.name}</b>
                    <span>{o.people}</span>
                    <em>{o.price} zł</em>
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="fields">
              <label><span>Imię</span><input type="text" autoComplete="given-name" required {...field('name')} /></label>
              <label><span>E-mail</span><input type="email" autoComplete="email" required {...field('email')} /></label>
              <label><span>Telefon <small>(opcjonalnie)</small></span><input type="tel" autoComplete="tel" {...field('phone')} /></label>
              <label className="wide"><span>Co chcesz ogarnąć?</span><textarea rows={2} placeholder="np. pierwsze 180, buttery, boxy" {...field('note')} /></label>
            </div>

            {error && <p className="bk__error" role="alert">{error}</p>}

            <div className="sum">
              <p>
                {hour !== null && <>{hour}:00–{endOf(hour)} · </>}
                {opt.name} · <b>{opt.price} zł</b>
              </p>
              <button type="submit" className="bk__send" disabled={status === 'sending' || hour === null}>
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
