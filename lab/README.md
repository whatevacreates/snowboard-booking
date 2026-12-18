# Gniazdo LAB

Wojtek's gear-testing page (people pick the gear, Wojtek tests it), redone in the style of the main site:
Schabo + HK Grotesk Wide, #2b445f, snow, the W and Wojtek's cut-outs. Plain HTML/CSS/JS, no build.

- Live: `/lab/` next to the main site (the deploy workflow copies this folder to `_site/lab`)
- Texts PL/EN: `i18n.js` (Polish first, `?lang=en` or the PL/EN switch)
- Form, queue, snow, hero wind: `lab.js`
- Hero: `gear.webp` (the flat-lay cut out of the blue photo, hotspots placed in % in index.html) on `snow-wide.webp` / `snow-tall.webp` (snow seen from above, rendered by `tools/snowtop.py`: wind-shaped drifts, spruces and rocks with long shadows). Re-render with `python3 tools/snowtop.py out.png 2400 1500 7` (needs numpy, opencv-python)
- Fonts and pictures come from the main site (`../fonts`, `../images`), so preview it from the built site,
  not by opening the file: `cd hero-prototype && npm run build && cp -r ../lab dist/lab && npx vite preview`, then open /lab/

## Not connected yet
`ENDPOINT` in `lab.js` is empty, as on the original page: the form checks everything but doesn't send
(answers stay in the browser), and the queue shows sample numbers marked "Podgląd: przykładowe dane".
To go live, point `ENDPOINT` at something that takes a JSON POST, sends the confirmation email and returns
`{ id }`, and answers `?ranking=1` with `{ subs, products, brands, kat, mar, prod }`.
