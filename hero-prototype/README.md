# Hero: zoom into the W

The opening of the new Wojtek site. The W mountain sits on the site's snow-white ground with
the headline. Scrolling (wheel, trackpad, swipe or keys) zooms into the middle of the W.
Wojtek rides in from the foreground (the camera follows him), jumps over the W and drops
behind it. Then we fly through wind-torn cloud and land in a snowy valley with the W's own
spruces, drifting cloud banks and blowing snow.

No 3D library: cut-out images, cloud sprites and SVG layers, animated with CSS transforms and
two canvases (Wojtek's frames, falling snow) from one `requestAnimationFrame` loop.

## Run

```sh
cd hero-prototype
npm install
npm run dev
```

In VS Code you can also use Run and Debug > "Hero prototype (localhost:5391)".
`npm run build` writes a static site to `dist/` (relative paths, any static host).

## Deploy

`.github/workflows/deploy.yml` (repo root) builds this folder and publishes it to GitHub
Pages on every push to `main`; the original booking page goes to `/rezerwacja/`.
One-time setup on GitHub: Settings > Pages > Source: "GitHub Actions".

## Files

| Path | What it is |
| --- | --- |
| `src/App.tsx` | Layers and the scroll timeline (timings at the top of the file) |
| `src/copy.ts` | Every word on the page, Polish and English (`?lang=en`); text timings are `BEATS` in `App.tsx` |
| `src/rider5-meta.json` | Per frame of the jump: board position and width, head, on snow or in the air |
| `src/pines.ts` | Tree placement and snow hills in the valley |
| `src/snow.ts` | Wind-driven snowfall with gusts and blowing snow |
| `public/images/w-ground.webp` | The W, background removed, with a short grounded shadow |
| `public/images/rider5/f-*.webp` | Wojtek's jump: 60 cut-out frames with board, a thin strip of real snow under the board, colour-graded to the W |
| `public/images/trees/` | Spruces cut from the W image |
| `public/images/peaks.webp` | Top of the W, used as the far peaks in the valley |
| `public/images/puff-*.webp`, `scud-*.webp` | Generated winter clouds and wind-torn scud |

## Tuning

- `FOCUS` in `App.tsx`: the point in the W the camera dives into.
- `JUMP` and `riderPath`/`shrink` in `App.tsx`: when he rides and jumps, how big he is, how high he flies.
- `.scroll-track` height in `styles.css`: longer = slower scroll.
- With "reduce motion" on, snowfall, wind and parallax are off.
