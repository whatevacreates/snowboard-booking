// Admin app for Wojtek: add / free-taken / delete slots, read booking requests.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js';
import {
  getFirestore, collection, query, where, orderBy, onSnapshot,
  addDoc, updateDoc, deleteDoc, doc, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { firebaseConfig } from './config.js';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
auth.languageCode = 'pl'; // reset e-mails in Polish
const db = getFirestore(app);
const $ = (id) => document.getElementById(id);

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

// ---------- helpers ----------
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const fmtDay = new Intl.DateTimeFormat('pl-PL', { weekday: 'short', day: 'numeric', month: 'short' });
const fmtStamp = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hoursLabel = (h) => `${String(h).replace('.', ',')} h`;
const todayKey = () => keyOf(new Date());

let unsubs = [];
const stopListening = () => { unsubs.forEach((u) => u()); unsubs = []; };

// ---------- auth ----------
onAuthStateChanged(auth, (user) => {
  stopListening();
  $('login-view').hidden = !!user;
  $('app-view').hidden = !user;
  if (user) start();
});

$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  if (!f.checkValidity()) { f.reportValidity(); return; }
  const btn = f.querySelector('button');
  btn.disabled = true;
  $('login-msg').textContent = '';
  $('login-msg').classList.remove('msg--ok');
  try {
    await signInWithEmailAndPassword(auth, f.email.value.trim(), f.password.value);
    f.reset();
  } catch (err) {
    $('login-msg').textContent = 'Zły e-mail albo hasło.';
  } finally {
    btn.disabled = false;
  }
});
$('logout').addEventListener('click', () => signOut(auth));

// Reset password: Firebase e-mails a link to set a new one.
$('forgot').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  const email = $('login-form').email;
  const msg = $('login-msg');
  msg.classList.remove('msg--ok');
  if (!email.value.trim() || !email.checkValidity()) {
    msg.textContent = 'Wpisz swój e-mail powyżej.';
    email.focus();
    return;
  }
  btn.disabled = true;
  try {
    await sendPasswordResetEmail(auth, email.value.trim());
    msg.textContent = 'Wysłaliśmy link do zmiany hasła. Sprawdź skrzynkę (i spam).';
    msg.classList.add('msg--ok');
  } catch (err) {
    msg.textContent = err.code === 'auth/too-many-requests'
      ? 'Za dużo prób. Spróbuj za chwilę.'
      : 'Nie udało się wysłać linku. Sprawdź e-mail.';
  } finally {
    btn.disabled = false;
  }
});

// ---------- tabs ----------
document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach((x) => {
    const on = x === t;
    x.classList.toggle('is-active', on);
    x.setAttribute('aria-selected', on);
  });
  $('panel-slots').hidden = t.dataset.tab !== 'slots';
  $('panel-requests').hidden = t.dataset.tab !== 'requests';
}));

// ---------- live data ----------
let slots = [];
let requests = [];

function start() {
  unsubs.push(onSnapshot(
    query(collection(db, 'slots'), where('date', '>=', todayKey()), orderBy('date')),
    (snap) => {
      slots = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99')));
      renderSlots();
    },
    (err) => showError('slot-list', err),
  ));
  unsubs.push(onSnapshot(
    query(collection(db, 'requests'), orderBy('createdAt', 'desc')),
    (snap) => {
      requests = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      renderRequests();
    },
    (err) => showError('request-list', err),
  ));
}

function showError(listId, err) {
  console.error(err);
  $(listId).innerHTML = `<li class="empty">Brak dostępu. To konto nie jest jeszcze dodane jako admin.</li>`;
}

// ---------- slots ----------
function renderSlots() {
  const places = [...new Set(['Czarna Góra', ...slots.map((s) => s.place)])];
  $('places').innerHTML = places.map((p) => `<option value="${esc(p)}">`).join('');

  if (!slots.length) {
    $('slot-list').innerHTML = '<li class="empty">Brak terminów. Dodaj pierwszy, pojawi się od razu na stronie.</li>';
    return;
  }
  $('slot-list').innerHTML = slots.map((s) => `
    <li class="item${s.taken ? ' is-taken' : ''}" data-id="${esc(s.id)}">
      <div class="item__main">
        <p class="item__date">${esc(fmtDay.format(parseKey(s.date)))}${s.time ? ` · ${esc(s.time)}` : ''}</p>
        <p class="item__title">${esc(s.place)} · ${hoursLabel(s.hours)}</p>
        ${s.note ? `<p class="item__note">${esc(s.note)}</p>` : ''}
      </div>
      <div class="item__actions">
        <button type="button" class="pill${s.taken ? ' pill--taken' : ''}" data-act="toggle" aria-pressed="${!!s.taken}">${s.taken ? 'Zajęty' : 'Wolny'}</button>
        <button type="button" class="icon-btn" data-act="delete" aria-label="Usuń termin">Usuń</button>
      </div>
    </li>`).join('');
}

$('slot-list').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const id = btn.closest('[data-id]').dataset.id;
  const s = slots.find((x) => x.id === id);
  if (!s) return;
  try {
    if (btn.dataset.act === 'toggle') {
      await updateDoc(doc(db, 'slots', id), { taken: !s.taken });
    } else if (btn.dataset.act === 'delete') {
      // Two taps: first arms the button, second deletes.
      if (btn.dataset.armed) {
        await deleteDoc(doc(db, 'slots', id));
      } else {
        btn.dataset.armed = '1';
        btn.textContent = 'Na pewno?';
        btn.classList.add('is-armed');
        setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; btn.textContent = 'Usuń'; btn.classList.remove('is-armed'); } }, 4000);
      }
    }
  } catch (err) {
    console.error(err);
    alertInline('Nie udało się zapisać zmiany.');
  }
});

const slotForm = $('slot-form');
$('add-toggle').addEventListener('click', () => {
  slotForm.hidden = false;
  $('add-toggle').hidden = true;
  if (!slotForm.date.value) slotForm.date.value = nextSaturday();
  slotForm.date.min = todayKey();
  slotForm.place.focus();
});
$('add-cancel').addEventListener('click', closeForm);
function closeForm() {
  slotForm.reset();
  slotForm.hidden = true;
  $('add-toggle').hidden = false;
  $('slot-msg').textContent = '';
}
function nextSaturday() {
  const d = new Date();
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7));
  return keyOf(d);
}

slotForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!slotForm.checkValidity()) { slotForm.reportValidity(); return; }
  const btn = slotForm.querySelector('button[type="submit"]');
  btn.disabled = true;
  try {
    await addDoc(collection(db, 'slots'), {
      date: slotForm.date.value,
      place: slotForm.place.value.trim(),
      hours: Number(slotForm.hours.value),
      time: slotForm.time.value || '',
      note: slotForm.note.value.trim(),
      taken: false,
      createdAt: serverTimestamp(),
    });
    closeForm();
  } catch (err) {
    console.error(err);
    $('slot-msg').textContent = 'Nie udało się zapisać terminu.';
  } finally {
    btn.disabled = false;
  }
});

function alertInline(text) {
  $('slot-msg').textContent = text;
  slotForm.hidden = false;
  $('add-toggle').hidden = true;
}

// ---------- requests ----------
function renderRequests() {
  const fresh = requests.filter((r) => r.status !== 'done').length;
  $('badge').hidden = !fresh;
  $('badge').textContent = fresh;

  if (!requests.length) {
    $('request-list').innerHTML = '<li class="empty">Nie ma jeszcze zapytań.</li>';
    return;
  }
  $('request-list').innerHTML = requests.map((r) => {
    const done = r.status === 'done';
    const when = r.createdAt?.toDate ? fmtStamp.format(r.createdAt.toDate()) : '';
    const tel = (r.phone || '').replace(/[^\d+]/g, '');
    const mail = encodeURIComponent((r.email || '').trim()).replace('%40', '@'); // only an address, nothing else gets into the link
    const what = [r.lesson, r.level, r.people > 1 && !r.lesson ? `${r.people} os.` : ''].filter(Boolean).join(' · ');
    return `
    <li class="item item--req${done ? ' is-done' : ''}" data-id="${esc(r.id)}">
      <div class="item__main">
        <p class="item__date">${esc(when)}</p>
        <p class="item__title">${esc(r.name)}</p>
        <p class="item__slot">${r.slotLabel ? esc(r.slotLabel.replace(/ h$/, '\u00a0h')) : 'Bez terminu (zwykła wiadomość)'}</p>
        <p class="item__note">${esc(what)}</p>
        ${r.notes ? `<p class="item__notes">${esc(r.notes)}</p>` : ''}
      </div>
      <div class="item__actions">
        <button type="button" class="pill${done ? ' pill--done' : ''}" data-act="done" aria-pressed="${done}">${done ? 'Zrobione ✓' : 'Zrobione?'}</button>
      </div>
      ${tel || mail ? `<div class="contact">
        ${tel ? `<p><span>Telefon</span><b>${esc(r.phone)}</b></p><a class="pill pill--link" href="tel:${esc(tel)}">Zadzwoń</a>` : ''}
        ${mail ? `<p><span>E-mail</span><b>${esc(r.email)}</b></p><a class="pill pill--link" href="mailto:${esc(mail)}">Napisz</a>` : ''}
      </div>` : ''}
    </li>`;
  }).join('');
}

$('request-list').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-act="done"]');
  if (!btn) return;
  const id = btn.closest('[data-id]').dataset.id;
  const r = requests.find((x) => x.id === id);
  if (!r) return;
  try {
    await updateDoc(doc(db, 'requests', id), { status: r.status === 'done' ? 'new' : 'done' });
  } catch (err) { console.error(err); }
});
