(function () {
  'use strict';

  const C = window.SITE_CONFIG;
  const $ = (id) => document.getElementById(id);

  // ---------- dates ----------
  const pad = (n) => String(n).padStart(2, '0');
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
  const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1);
  const sameMonth = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();

  const fmtMonth = new Intl.DateTimeFormat('pl-PL', { month: 'long' });
  const fmtLong = new Intl.DateTimeFormat('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' });
  const fmtAria = new Intl.DateTimeFormat('pl-PL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const fmtPrice = new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN', maximumFractionDigits: 0 });
  const hourLabel = (h) => `${h}:00`;

  const seasonStart = parseKey(C.season.start);
  const seasonEnd = parseKey(C.season.end);
  const booked = JSON.parse(JSON.stringify(C.booked || {}));

  // ---------- availability ----------
  function freeHours(date) {
    if (date < seasonStart || date > seasonEnd) return [];
    const key = keyOf(date);
    const base = key in C.exceptions ? C.exceptions[key] : (C.weekly[date.getDay()] || []);
    const taken = booked[key] || [];
    const earliest = Date.now() + C.minNoticeHours * 3600 * 1000;
    return base.filter((h) => {
      if (taken.includes(h)) return false;
      const at = new Date(date); at.setHours(h, 0, 0, 0);
      return at.getTime() >= earliest;
    });
  }

  function validStarts(date, hours) {
    const free = freeHours(date);
    return free.filter((h) => {
      if (h + hours > C.day.to) return false;
      for (let i = 0; i < hours; i++) if (!free.includes(h + i)) return false;
      return true;
    });
  }

  // ---------- state ----------
  const state = {
    lessonId: C.lessons[0].id,
    hours: C.defaultDuration,
    date: null,   // Date
    start: null,  // hour
    month: null,  // Date (1st of month)
  };
  const lesson = () => C.lessons.find((l) => l.id === state.lessonId);

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const firstMonth = startOfMonth(today > seasonStart ? today : seasonStart);
  const lastMonth = startOfMonth(seasonEnd);

  function firstOpenMonth() {
    for (let m = firstMonth; m <= lastMonth; m = addMonths(m, 1)) {
      const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
      for (let d = 1; d <= days; d++) {
        if (validStarts(new Date(m.getFullYear(), m.getMonth(), d), state.hours).length) return m;
      }
    }
    return firstMonth;
  }

  // Drop a picked date/hour if it no longer fits the chosen lesson length.
  function reconcile() {
    if (!state.date) return;
    const starts = validStarts(state.date, state.hours);
    if (!starts.length) { state.date = null; state.start = null; }
    else if (state.start !== null && !starts.includes(state.start)) state.start = null;
  }

  // ---------- lessons & durations ----------
  function renderLessons() {
    $('lessons').innerHTML = C.lessons.map((l) => `
      <label class="lesson">
        <input type="radio" name="lesson" value="${l.id}" ${l.id === state.lessonId ? 'checked' : ''}>
        <span class="lesson__body">
          <span class="lesson__name">${l.name}</span>
          <span class="lesson__desc">${l.description}</span>
        </span>
        <span class="lesson__price">${fmtPrice.format(l.pricePerHour)}<small> / h</small></span>
      </label>`).join('');
  }

  $('lessons').addEventListener('change', (e) => {
    state.lessonId = e.target.value;
    renderPeople();
    renderSummary();
  });

  function renderDurations() {
    $('durations').innerHTML = C.durations.map((h) => `
      <label class="chip">
        <input type="radio" name="hours" value="${h}" ${h === state.hours ? 'checked' : ''}>
        <span>${h} h</span>
      </label>`).join('');
  }

  $('durations').addEventListener('change', (e) => {
    state.hours = Number(e.target.value);
    reconcile();
    renderCalendar();
    renderSchedule();
    renderSummary();
  });

  function renderPeople() {
    const g = lesson().group;
    const field = $('people-field');
    field.hidden = !g;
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
      const open = validStarts(date, state.hours).length > 0;
      const selected = state.date && keyOf(state.date) === keyOf(date);
      const isToday = keyOf(date) === keyOf(today);
      const cls = ['day', open ? 'day--open' : 'day--closed', selected ? 'is-selected' : '', isToday ? 'is-today' : '']
        .filter(Boolean).join(' ');
      const aria = `${fmtAria.format(date)}${open ? '' : ', brak wolnych godzin'}`;
      cells.push(`<button type="button" class="${cls}" data-date="${keyOf(date)}" aria-label="${aria}" aria-pressed="${selected}" ${open ? '' : 'disabled'}>${d}</button>`);
    }
    $('cal-days').innerHTML = cells.join('');
  }

  $('cal-days').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-date]');
    if (!btn) return;
    state.date = parseKey(btn.dataset.date);
    state.start = null;
    renderCalendar();
    renderSchedule();
    renderSummary();
    $('cal-days').querySelector(`[data-date="${btn.dataset.date}"]`).focus();
    // On narrow screens the hours are below the calendar: bring them into view.
    if (window.matchMedia('(max-width: 900px)').matches) {
      $('hours-title').scrollIntoView({ behavior: smooth(), block: 'start' });
    }
  });

  $('cal-prev').addEventListener('click', () => { state.month = addMonths(state.month, -1); renderCalendar(); });
  $('cal-next').addEventListener('click', () => { state.month = addMonths(state.month, 1); renderCalendar(); });

  // ---------- schedule (hours of the chosen day) ----------
  function renderSchedule() {
    const box = $('schedule');
    if (!state.date) {
      $('hours-date').textContent = 'Wybierz dzień w kalendarzu, a zobaczysz wolne godziny.';
      box.hidden = true;
      box.innerHTML = '';
      return;
    }

    const key = keyOf(state.date);
    const free = freeHours(state.date);
    const starts = validStarts(state.date, state.hours);
    const taken = booked[key] || [];
    const rows = C.day.to - C.day.from;

    $('hours-date').textContent = `${capitalize(fmtLong.format(state.date))}. Kliknij godzinę rozpoczęcia.`;
    box.hidden = false;
    box.style.setProperty('--hours', rows);

    const parts = [];
    for (let i = 0; i <= rows; i++) {
      parts.push(`<span class="schedule__time" style="grid-row:${i + 1}">${hourLabel(C.day.from + i)}</span>`);
    }

    // Merge consecutive taken hours into one block.
    let h = C.day.from;
    while (h < C.day.to) {
      const row = h - C.day.from + 1;
      if (taken.includes(h)) {
        let span = 1;
        while (taken.includes(h + span) && h + span < C.day.to) span++;
        parts.push(`<div class="slot slot--taken" style="grid-row:${row} / span ${span}">Zajęte</div>`);
        h += span;
        continue;
      }
      if (h === state.start) {
        parts.push(`<button type="button" class="slot slot--mine" style="grid-row:${row} / span ${state.hours}" data-hour="${h}" aria-pressed="true">
          <strong>Twoja lekcja</strong><span>${hourLabel(h)}–${hourLabel(h + state.hours)}</span></button>`);
        h += state.hours;
        continue;
      }
      if (free.includes(h)) {
        const ok = starts.includes(h);
        const label = ok
          ? `${hourLabel(h)}–${hourLabel(h + state.hours)}`
          : `${hourLabel(h)}, za mało czasu na ${state.hours} h`;
        parts.push(`<button type="button" class="slot slot--free" style="grid-row:${row}" data-hour="${h}" ${ok ? '' : 'disabled'} aria-pressed="false">${label}</button>`);
      }
      h++;
    }

    box.innerHTML = parts.join('');
  }

  $('schedule').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-hour]');
    if (!btn) return;
    state.start = Number(btn.dataset.hour);
    renderSchedule();
    renderSummary();
    $('schedule').querySelector(`[data-hour="${state.start}"]`).focus();
  });

  // ---------- summary ----------
  function price() { return lesson().pricePerHour * state.hours; }

  function renderSummary() {
    const l = lesson();
    const when = state.date && state.start !== null
      ? `${capitalize(fmtLong.format(state.date))}, ${hourLabel(state.start)}–${hourLabel(state.start + state.hours)}`
      : 'Wybierz dzień i godzinę';
    $('summary').innerHTML = `
      <div>
        <p class="summary__what">${l.name}, ${state.hours} h</p>
        <p class="summary__when${state.start === null ? ' is-missing' : ''}">${when}</p>
      </div>
      <p class="summary__price">${fmtPrice.format(price())}</p>`;
  }

  // ---------- submit ----------
  const form = $('booking-form');
  const msg = $('form-message');

  function setMessage(text, kind) {
    msg.textContent = text;
    msg.dataset.kind = kind || '';
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    setMessage('');

    if (!state.date || state.start === null) {
      setMessage('Wybierz dzień i godzinę, żeby wysłać rezerwację.', 'error');
      (state.date ? $('schedule') : $('cal-days')).scrollIntoView({ behavior: smooth(), block: 'center' });
      return;
    }
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const data = Object.fromEntries(new FormData(form));
    const payload = {
      lekcja: lesson().name,
      dzien: keyOf(state.date),
      godzina: `${hourLabel(state.start)}–${hourLabel(state.start + state.hours)}`,
      czas: `${state.hours} h`,
      cena: fmtPrice.format(price()),
      imie: data.name,
      telefon: data.phone,
      email: data.email,
      poziom: data.level,
      osoby: lesson().group ? data.people : '1',
      uwagi: data.notes || '',
    };

    if (!C.formEndpoint) {
      const body = Object.entries(payload).map(([k, v]) => `${k}: ${v}`).join('\n');
      const subject = `Rezerwacja: ${payload.lekcja}, ${payload.dzien} ${payload.godzina}`;
      window.location.href = `mailto:${C.contact.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      setMessage('Otworzyliśmy Twój program pocztowy z gotową wiadomością. Wyślij ją, żeby zarezerwować termin.', 'ok');
      return;
    }

    const btn = $('submit');
    btn.disabled = true;
    btn.textContent = 'Wysyłanie…';
    try {
      const res = await fetch(C.formEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(res.status);

      const key = keyOf(state.date);
      booked[key] = (booked[key] || []).concat(Array.from({ length: state.hours }, (_, i) => state.start + i));
      state.start = null;
      form.reset();
      state.lessonId = C.lessons[0].id;
      state.hours = C.defaultDuration;
      renderLessons();
      renderDurations();
      renderPeople();
      reconcile();
      renderCalendar();
      renderSchedule();
      renderSummary();
      setMessage(`Rezerwacja wysłana. Wojtek odezwie się, żeby potwierdzić termin.`, 'ok');
    } catch (err) {
      setMessage(`Nie udało się wysłać rezerwacji. Spróbuj jeszcze raz albo napisz na ${C.contact.email}.`, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Wyślij rezerwację';
    }
  });

  // ---------- contact ----------
  function renderContact() {
    const items = [];
    if (C.contact.email) items.push(`<li><a href="mailto:${C.contact.email}">${C.contact.email}</a></li>`);
    if (C.contact.phone) items.push(`<li><a href="tel:${C.contact.phone.replace(/\s/g, '')}">${C.contact.phone}</a></li>`);
    if (C.contact.instagram) items.push(`<li><a href="${C.contact.instagram}" rel="noopener">Instagram</a></li>`);
    $('contact').innerHTML = items.join('');
    $('year').textContent = new Date().getFullYear();
  }

  // ---------- helpers ----------
  function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function smooth() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'; }

  // ---------- init ----------
  state.month = firstOpenMonth();
  renderLessons();
  renderDurations();
  renderPeople();
  renderCalendar();
  renderSchedule();
  renderSummary();
  renderContact();
})();
