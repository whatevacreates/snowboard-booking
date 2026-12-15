# Wojtek Pawlusiak: snowboard lesson booking

A one-page site where people see the training slots Wojtek has added himself (day, place, length) and send him a request for one, or just a message. Wojtek confirms or changes the date himself: there is no self-service calendar booking.
Plain HTML, CSS and JavaScript, no build step. Data lives in Firebase (project `wojtek-pawlusiak`, free Spark plan): Firestore for slots and requests, Firebase Auth for the admin login.

## Run it

Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000
# http://localhost:8000
```

## Files

| Path | What it is |
| --- | --- |
| `index.html` | Page content (Polish) |
| `css/styles.css` | All styles; colours and type are tokens at the top |
| `js/config.js` | Firebase config, lessons and prices, contact, optional Web3Forms key |
| `js/booking.js` | Live slots (Firestore), calendar, slot cards, summary, sending requests |
| `admin/` | Wojtek's phone app (PWA) at `/admin/`: log in, add / mark taken / delete slots, read requests |
| `firestore.rules` | Security rules, published in the Firebase console (Firestore → Rules) |
| `assets/img/mountains.svg` | Placeholder picture on top of the calendar |

## Before going live

- [ ] **Mountain picture:** put the 3D mountain render in `assets/img/` (for example `mountains.png`) and change the `src` in `index.html` (search for `calendar__picture`).
- [ ] **Contact:** set the real `email`, `phone` and `instagram` in `js/config.js`.
- [ ] **Prices:** the numbers in `js/config.js` are placeholders.
- [ ] **Bio:** replace the "O mnie" text in `index.html` with Wojtek's own.
- [ ] **Email copies:** create a free Web3Forms access key for Wojtek's email and put it in `web3formsKey` in `js/config.js`. Until then requests only show in the admin app.
- [ ] **Wojtek's login:** create his user in Firebase → Authentication → Users and add his UID to `isAdmin()` in `firestore.rules`, then publish the rules.

## Data

- `slots`: `{ date 'YYYY-MM-DD', place, hours, time 'HH:MM' or '' (= to be agreed), note, taken, createdAt }`. Anyone can read; only admins write.
- `requests`: `{ slotId|null, slotLabel, lesson, name, phone, email, level, people, notes, createdAt, status }`. Anyone can create (checked keys and sizes); only admins read, mark done or delete.

## Design

- Colours: snow `#EEEFF6`, lime `#DCEB3C`, ink `#24245A`, lavender `#8D8BC6`.
- Type: Unbounded (headings) and Manrope (text), both from Google Fonts. Both include Polish characters.
- The calendar is modelled on a wall calendar: picture, month name, then the days. The hard ink offset edge, like the snow slab under the mountains, marks everything you can press.

## Deploy

GitHub Pages serves the `gh-pages` branch: the built cover at `/`, this booking page at `/rezerwacja/` (root `index.html`, `css/`, `js/`, `assets/`) and `admin/` at `/admin/`. The domain must be in Firebase → Authentication → Settings → Authorised domains.
