# Wojtek Pawlusiak: snowboard lesson booking

A one-page site where people pick a lesson, a day and a start time, then send Wojtek a booking request.
Plain HTML, CSS and JavaScript: no build step and no dependencies.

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
| `js/config.js` | **The file to edit:** lessons, prices, season, working hours, taken slots, contact |
| `js/booking.js` | Calendar, schedule, summary and form sending |
| `assets/img/mountains.svg` | Placeholder picture on top of the calendar |

## Before going live

- [ ] **Mountain picture:** put the 3D mountain render in `assets/img/` (for example `mountains.png`) and change the `src` in `index.html` (search for `calendar__picture`).
- [ ] **Contact:** set the real `email`, `phone` and `instagram` in `js/config.js`.
- [ ] **Prices:** the numbers in `js/config.js` are placeholders.
- [ ] **Bio:** replace the "O mnie" text in `index.html` with Wojtek's own.
- [ ] **Schedule:** set `season`, `weekly`, `exceptions` and `booked` in `js/config.js`. The `booked` entries in the repo are sample data.
- [ ] **Where requests go:** see below.

## How booking requests are sent

- `formEndpoint` empty (the default): the visitor's email app opens with a ready-made message to `contact.email`.
- `formEndpoint` set: the form POSTs JSON to that URL. A form service such as Formspree works without any server code: create a form there and paste its endpoint URL.

Taken slots are not synced automatically. When Wojtek confirms a lesson, add the hours to `booked` in `js/config.js`. Two-way availability (for example a Google Calendar sync) would need a small backend.

## Design

- Colours: snow `#EEEFF6`, lime `#DCEB3C`, ink `#24245A`, lavender `#8D8BC6`.
- Type: Unbounded (headings) and Manrope (text), both from Google Fonts. Both include Polish characters.
- The calendar is modelled on a wall calendar: picture, month name, then the days. The hard ink offset edge, like the snow slab under the mountains, marks everything you can press.

## Deploy

Any static host works: Netlify, Vercel, Cloudflare Pages or GitHub Pages. Upload the folder as it is.
