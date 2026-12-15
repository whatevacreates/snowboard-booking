// Booking page: Wojtek's own slots, live from Firestore. People send requests,
// Wojtek confirms or changes the date himself. No self-service calendar booking.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js';
import {
  getFirestore, collection, query, where, orderBy, onSnapshot,
  addDoc, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { firebaseConfig, SITE_CONFIG as C } from './config.js';

const db = getFirestore(initializeApp(firebaseConfig));
const $ = (id) => document.getElementById(id);

// ---------- dates ----------
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1);

const fmtMonth = new Intl.DateTimeFormat('pl-PL', { month: 'long' });
const fmtLong = new Intl.DateTimeFormat('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' });
const fmtAria = new Intl.DateTimeFormat('pl-PL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fmtPrice = new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN', maximumFractionDigits: 0 });

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const smooth = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
const hoursLabel = (h) => `${String(h).replace('.', ',')} h`;

const today = new Date(); today.setHours(0, 0, 0, 0);
const todayKey = keyOf(today);
const firstMonth = startOfMonth(today);
const lastMonth = addMonths(firstMonth, 12);

// ---------- state ----------
const state = {
  lessonId: C.lessons[0].id,
  slots: [],          // [{id, date, place, hours, time, note, taken}]
  loaded: false,
  date: null,         // 'YYYY-MM-DD'
  slotId: null,       // chosen slot id, or null = plain inquiry
  month: firstMonth,
  monthTouched: false,
};
const lesson = () => C.lessons.find((l) => l.id === state.lessonId);
const slot = () => state.slots.find((s) => s.id === state.slotId) || null;
const slotsOn = (key) => state.slots.filter((s) => s.date === key);

function slotLabel(s) {
  if (!s) return '';
  return `${cap(fmtLong.format(parseKey(s.date)))}, ${s.time || 'godzina do ustalenia'}, ${s.place}, ${hoursLabel(s.hours)}`;
}

// ---------- live slots ----------
onSnapshot(
  query(collection(db, 'slots'), where('date', '>=', todayKey), orderBy('date')),
  (snap) => {
    state.slots = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99')));
    state.loaded = true;

    // Picked slot disappeared or got taken: drop the choice.
    const s = slot();
    if (state.slotId && (!s || s.taken)) state.slotId = null;
    if (state.date && !slotsOn(state.date).length) state.date = null;

    // Open the calendar on the first month that has a slot (until the visitor navigates).
    if (!state.monthTouched) {
      const first = state.slots.find((x) => !x.taken) || state.slots[0];
      state.month = first ? startOfMonth(parseKey(first.date)) : firstMonth;
      if (!state.date && first) state.date = first.date;
    }
    renderAll();
  },
  (err) => {
    console.error(err);
    state.loaded = true;
    $('hours-date').textContent = 'Nie udało się wczytać terminów. Możesz i tak wysłać wiadomość do Wojtka.';
  },
);

// ---------- lessons ----------
function renderLessons() {
  $('lessons').innerHTML = C.lessons.map((l) => `
    <label class="lesson">
      <input type="radio" name="lesson" value="${l.id}" ${l.id === state.lessonId ? 'checked' : ''}>
      <span class="lesson__body">
        <span class="lesson__name">${esc(l.name)}</span>
        <span class="lesson__desc">${esc(l.description)}</span>
      </span>
      <span class="lesson__price">${fmtPrice.format(l.pricePerHour)}<small> / h</small></span>
    </label>`).join('');
}
$('lessons').addEventListener('change', (e) => {
  state.lessonId = e.target.value;
  renderPeople();
  renderSummary();
});

function renderPeople() {
  const g = lesson().group;
  $('people-field').hidden = !g;
  if (!g) return;
  const opts = [];
  for (let n = g.min; n <= g.max; n++) opts.push(`<option value="${n}">${n}</option>`);
  $('people').innerHTML = opts.join('');
}

// ---------- calendar ----------
function renderCalendar() {
  const m = state.month;
  $('cal-month').textContent = fmtMonth.format(m);
  $('cal-year').textContent = m.getFullYear();
  $('cal-prev').disabled = m <= firstMonth;
  $('cal-next').disabled = m >= lastMonth;

  const offset = (m.getDay() + 6) % 7; // Monday first
  const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < offset; i++) cells.push('<span class="day day--blank" aria-hidden="true"></span>');

  for (let d = 1; d <= days; d++) {
    const date = new Date(m.getFullYear(), m.getMonth(), d);
    const key = keyOf(date);
    const list = slotsOn(key);
    const free = list.some((s) => !s.taken);
    const has = list.length > 0;
    const cls = ['day',
      has ? (free ? 'day--open' : 'day--full') : 'day--closed',
      state.date === key ? 'is-selected' : '',
      key === todayKey ? 'is-today' : ''].filter(Boolean).join(' ');
    const aria = `${fmtAria.format(date)}${has ? (free ? ', jest termin' : ', zajęte') : ''}`;
    cells.push(`<button type="button" class="${cls}" data-date="${key}" aria-label="${aria}" aria-pressed="${state.date === key}" ${has ? '' : 'disabled'}>${d}</button>`);
  }
  $('cal-days').innerHTML = cells.join('');
}

$('cal-days').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-date]');
  if (!btn) return;
  state.date = btn.dataset.date;
  const s = slot();
  if (s && s.date !== state.date) state.slotId = null;
  renderAll();
  $('cal-days').querySelector(`[data-date="${state.date}"]`)?.focus();
  if (matchMedia('(max-width: 900px)').matches) $('hours-title').scrollIntoView({ behavior: smooth(), block: 'start' });
});
$('cal-prev').addEventListener('click', () => { state.monthTouched = true; state.month = addMonths(state.month, -1); renderCalendar(); });
$('cal-next').addEventListener('click', () => { state.monthTouched = true; state.month = addMonths(state.month, 1); renderCalendar(); });

// ---------- slot cards ----------
function renderSlots() {
  const box = $('slots');
  const hint = $('hours-date');
  if (!state.loaded) return;

  if (!state.slots.length) {
    hint.textContent = 'Wojtek nie dodał jeszcze terminów. Napisz do niego, a ustalicie dzień i miejsce.';
    box.innerHTML = '';
  } else if (!state.date) {
    hint.textContent = 'Wybierz podświetlony dzień w kalendarzu albo wyślij wiadomość bez terminu.';
    box.innerHTML = '';
  } else {
    hint.textContent = cap(fmtLong.format(parseKey(state.date)));
    box.innerHTML = slotsOn(state.date).map((s) => `
      <label class="slot-card${s.taken ? ' is-taken' : ''}">
        <input type="radio" name="slot" value="${esc(s.id)}" ${s.id === state.slotId ? 'checked' : ''} ${s.taken ? 'disabled' : ''}>
        <span class="slot-card__body">
          <span class="slot-card__place">${esc(s.place)}</span>
          <span class="slot-card__meta">${s.time ? `od ${esc(s.time)}` : 'godzina do ustalenia'} · ${hoursLabel(s.hours)}</span>
          ${s.note ? `<span class="slot-card__note">${esc(s.note)}</span>` : ''}
        </span>
        <span class="slot-card__tag">${s.taken ? 'Zajęte' : hoursLabel(s.hours)}</span>
      </label>`).join('');
  }
  $('slot-none').checked = state.slotId === null;
}

$('booking-form').addEventListener('change', (e) => {
  if (e.target.name !== 'slot') return;
  state.slotId = e.target.value || null;
  renderSummary();
});

// ---------- summary ----------
function renderSummary() {
  const l = lesson();
  const s = slot();
  $('summary').innerHTML = s
    ? `<div>
         <p class="summary__what">${esc(l.name)}, ${hoursLabel(s.hours)}</p>
         <p class="summary__when">${esc(slotLabel(s))}</p>
       </div>
       <p class="summary__price">${fmtPrice.format(l.pricePerHour * Number(s.hours))}</p>`
    : `<div>
         <p class="summary__what">${esc(l.name)}</p>
         <p class="summary__when is-missing">Bez terminu, Wojtek zaproponuje dzień</p>
       </div>
       <p class="summary__price">${fmtPrice.format(l.pricePerHour)}<small> / h</small></p>`;
}

function renderAll() { renderCalendar(); renderSlots(); renderSummary(); }

// ---------- submit ----------
const form = $('booking-form');
const msg = $('form-message');
const setMessage = (text, kind) => { msg.textContent = text; msg.dataset.kind = kind || ''; };

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  setMessage('');
  if (!form.checkValidity()) { form.reportValidity(); return; }

  const data = Object.fromEntries(new FormData(form));
  const s = slot();
  const request = {
    slotId: s ? s.id : null,
    slotLabel: s ? slotLabel(s) : '',
    lesson: lesson().name,
    name: data.name.trim().slice(0, 100),
    phone: data.phone.trim().slice(0, 40),
    email: data.email.trim().slice(0, 120),
    level: (data.level || '').slice(0, 80),
    people: lesson().group ? Number(data.people) : 1,
    notes: (data.notes || '').trim().slice(0, 2000),
    createdAt: serverTimestamp(),
    status: 'new',
  };

  const btn = $('submit');
  btn.disabled = true;
  btn.textContent = 'Wysyłanie…';
  try {
    await addDoc(collection(db, 'requests'), request);
    if (C.web3formsKey) notifyByEmail(request, s).catch((err) => console.warn('Email not sent', err));
    form.reset();
    state.slotId = null;
    state.lessonId = C.lessons[0].id;
    renderLessons();
    renderPeople();
    renderAll();
    setMessage('Zapytanie wysłane. Wojtek odezwie się, żeby potwierdzić termin.', 'ok');
  } catch (err) {
    console.error(err);
    setMessage(`Nie udało się wysłać. Spróbuj jeszcze raz${C.contact.email ? ` albo napisz na ${C.contact.email}` : ''}.`, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Wyślij zapytanie';
  }
});

// Optional copy of the request to Wojtek's inbox (Web3Forms, free).
async function notifyByEmail(r, s) {
  const res = await fetch('https://api.web3forms.com/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      access_key: C.web3formsKey,
      subject: `Zapytanie: ${r.lesson}${s ? `, ${s.date} ${s.place}` : ''}`,
      from_name: 'Strona Wojtka',
      replyto: r.email,
      Termin: r.slotLabel || 'bez terminu',
      Lekcja: r.lesson,
      Cena: s ? fmtPrice.format(lesson().pricePerHour * Number(s.hours)) : '',
      Imie: r.name, Telefon: r.phone, Email: r.email,
      Poziom: r.level, Osoby: r.people, Uwagi: r.notes,
    }),
  });
  if (!res.ok) throw new Error(res.status);
}

// ---------- contact ----------
function renderContact() {
  const items = [];
  if (C.contact.email) items.push(`<li><a href="mailto:${esc(C.contact.email)}">${esc(C.contact.email)}</a></li>`);
  if (C.contact.phone) items.push(`<li><a href="tel:${esc(C.contact.phone.replace(/\s/g, ''))}">${esc(C.contact.phone)}</a></li>`);
  if (C.contact.instagram) items.push(`<li><a href="${esc(C.contact.instagram)}" rel="noopener">Instagram</a></li>`);
  $('contact').innerHTML = items.join('');
  $('year').textContent = new Date().getFullYear();
}

// ---------- init ----------
renderLessons();
renderPeople();
renderAll();
renderContact();
