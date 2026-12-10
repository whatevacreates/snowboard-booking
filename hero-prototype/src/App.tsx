import { useEffect, useMemo, useRef } from 'react';
import { hillFn, hillPath, scatter, type Tree } from './pines';
import { startSnow } from './snow';
import JUMP_META from './rider11-meta.json';
import { BEATS, BOOKING_URL } from './copy';
import Booking from './Booking';

/*
  Hero: the W mountain on the site's snow-white ground with a headline.
  Scrolling (wheel, trackpad, touch, keys) zooms into the middle of the W.
  The headline sits in the same "plane" as the W, so it grows and flies past
  with it. Then come cloud and wind, and we land in a snowy valley with the
  W's own spruces, drifting cloud banks and blowing snow.

  Timeline, p = scroll progress 0..1:
    0.00 – 0.62  zoom into the middle of the W (headline grows and leaves)
    0.00 – 0.42  Wojtek rides towards the W with us (the camera follows him), jumps
                 over it and drops behind it; scrubbed frame by frame with the scroll
    0.34 – 0.75  clouds rush past, mist whites out the screen
    0.56 – 1.00  winter valley: layers grow towards the viewer, wind and snow

  Text along the way (words in copy.ts, timings in BEAT_T below). Every block uses
  the same type rules as the first screen:
    0.00 – 0.28  the first screen's headline and text stay fully visible (no fade);
                 Wojtek jumps in front of them. They switch off in one go when he
                 is almost behind the W (COPY_OFF)
    Each block gets the same stretch of scroll and hands over to the next with no gap
    (BEAT_T below):
    0.28 – 0.485 "Profesjonalny progres" (starts the moment the headline is gone), one line across
                 the screen at the height of the W's face
    0.485 – 0.69 "25 lat doświadczenia", while we zoom into the mountain and the clouds
    0.69 – 0.895 "Dla kogo?", in the valley
    0.895 – 1.00 "Każdy stok..." and the booking link, in the valley
    after 1.00   one more stretch of scroll swaps that block for the booking panel
                 (Booking.tsx, data in booking-config.ts); the valley stays
*/

const JUMP = [0.0, 0.42];
// text blocks: fade in from a to b, stay, fade out from c to d (the last one stays).
// Filled in below, once COPY_OFF is known: one even rhythm with no gap between blocks
const BEAT_T: number[][] = [];
const BEAT_FADE = 0.035; // length of a fade, in scroll progress
const BEAT_LAST_IN = 0.93; // the last block is fully in here
// After the hero's own scroll there is one more stretch: the last text block
// makes way for the booking panel while the valley stays as it is.
const HERO_SHARE = 540 / 700; // part of the whole scroll that drives the hero (p = 0..1)
const JUMP_FRAMES = 61; // frame 0 is the portrait cutout, 1-60 the riding clip
// per frame, in fractions of the clip frame: board contact (bx, by), head (top),
// body centre (cx) and whether he is on the snow (g)
type FrameMeta = { ox: number; oy: number; sx: number; sw: number; bx: number; by: number; top: number; cx: number; g: number };
const META = JUMP_META as FrameMeta[];
const TAKEOFF = META.findIndex((m, i) => i > 5 && !m.g); // first airborne frame
const APEX = META.reduce((best, m, i) => (m.top < META[best].top ? i : best), 0);
// on wide screens Wojtek is drawn smaller and stands higher than his clip's own framing,
// as in the sketch: the foot of the first screen belongs to the text and the arrow
const RIDER_WIDE = 0.95;
// the first frame (portrait) on wide screens: its size next to the riding frames, how far
// further right it stands (px, capped by width) and how far below the W's base its board
// rests (share of the W's height): big, in front of the W and the headline
const FIRST_WIDE = { size: 1.14, right: 420, ground: 0.17 };
// wide screens, first screen: the W's shadow lies this far down the W box (share of the W's
// height), so the W floats well above it
const SHADOW_AT = 1.02;
// the first screen's vertical grid on wide screens, in units of a 30th of the screen height
const GRID = { margin: 2.5, gap: 1.5, small: 1 };
// the W image: where its peaks start and its base ends, as shares of its height
const W_PEAKS = 0.0854;
const W_BASE = 0.874;
const SECOND_SCALE = 0.84; // size of the first riding frame next to the portrait (1 = same size)
// the first screen's headline and text switch off (no fade) when Wojtek is almost behind the W
const COPY_OFF = (JUMP[1] * (APEX + 3)) / (JUMP_FRAMES - 1);
// "Profesjonalny progres" may only start once that headline is gone, wherever COPY_OFF lands
{
  // the first block starts the moment the cover headline is gone; every block then gets the
  // same stretch of scroll, and each one fades out just as the next fades in
  const n = BEATS.length;
  const step = (BEAT_LAST_IN - BEAT_FADE - COPY_OFF) / (n - 1);
  for (let i = 0; i < n; i++) {
    const a = COPY_OFF + i * step;
    const next = a + step;
    BEAT_T.push(i < n - 1 ? [a, a + BEAT_FADE, next - BEAT_FADE, next] : [a, a + BEAT_FADE, 2, 3]);
  }
}
// ---- "Dla kogo?": Wojtek bursts through the powder and through the headline
// (frames cut from IMG_3179 with tools/cut_powder.py, public/images/powder)
const POW_FRAMES = 44;
const POW_BEAT = BEATS.findIndex((b) => b.title[0] === 'Dla kogo?');
const POW_ASPECT = 974 / 1068; // width / height of a powder frame
const POW_ANCHOR = { x: 0.56, y: 0.45 }; // this point of the frame sits on the middle of the screen
// within the block's stretch of scroll (0..1): he rides from RIDE[0] to RIDE[1]; the text
// bursts while he passes through it; the whiteout is full at WHITE[1]
const POW_T = { ride: [0.22, 0.88], burst: [0.68, 0.86], white: [0.8, 0.96], clear: 0.2 };
// cloud that hides where he comes from, and the banks that burst out of the text
const POW_VEIL = [
  { img: 'mist-2', x: 0.04, y: -0.34, w: 0.6 }, // behind him
  { img: 'mist-4', x: -0.02, y: -0.185, w: 0.46 }, // in front, below him: over where the drift cuts his legs
  { img: 'mist-6', x: 0.12, y: -0.2, w: 0.4 },
  { img: 'mist-1', x: -0.17, y: -0.2, w: 0.42 },
];
const POW_BURST = [
  { img: 'mist-3', dir: [-1, -0.25], w: 0.9 },
  { img: 'mist-1', dir: [1, -0.15], w: 0.95 },
  { img: 'mist-5', dir: [-0.5, 0.7], w: 1.0 },
  { img: 'mist-6', dir: [0.6, 0.6], w: 1.0 },
  { img: 'mist-3', dir: [0.05, -0.8], w: 1.1 },
  { img: 'mist-1', dir: [0, 0.1], w: 1.3 },
];

// the tree pictures' own sizes, and the transparent margin of their pre-blurred versions
const TREE_SIZE = [[176, 156], [96, 152], [140, 152], [100, 132], [116, 128], [136, 128]];
const TREE_PAD = { near: 8, front: 6 };

const CX_AVG = META.reduce((s, m) => s + m.cx, 0) / META.length;

const IMG_W = 1199;
const IMG_H = 1312;
const FOCUS = { x: 0.5, y: 0.46 }; // the middle of the W
const MAX_ZOOM = 9;

const VB_W = 1600;
const VB_H = 900;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ramp = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);
const easeIn = (t: number) => t * t * t;
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const bell = (p: number, c: number, w: number) => Math.exp(-(((p - c) / w) ** 2));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function mixColor(a: number[], b: number[], t: number) {
  return `rgb(${a.map((v, i) => Math.round(mix(v, b[i], t))).join(',')})`;
}

const GROUND = [255, 255, 255]; // white, so the snow at Wojtek's feet blends into the page
const MIST = [228, 233, 242];

// mountain cloud we fly through on the way from the W into the valley: thin, wispy
// banks of vapour (made with tools/mist.py), layered so they read as real mist
const CLOUDS = [
  { img: 'mist-3', x: -0.34, y: 0.14, w: 0.9, start: 0.4, dir: [-1, 0.2] },
  { img: 'mist-1', x: 0.32, y: 0.2, w: 0.85, start: 0.415, dir: [1, 0.3] },
  { img: 'mist-5', x: 0.02, y: 0.34, w: 1.1, start: 0.43, dir: [0, 1] },
  { img: 'mist-6', x: 0.26, y: -0.2, w: 0.8, start: 0.445, dir: [0.8, -0.6] },
  { img: 'mist-1', x: -0.28, y: -0.16, w: 0.85, start: 0.46, dir: [-0.9, -0.4] },
  { img: 'mist-3', x: 0.4, y: 0.02, w: 1.0, start: 0.475, dir: [1, 0.1] },
  { img: 'mist-5', x: -0.42, y: 0.3, w: 1.0, start: 0.49, dir: [-1, 0.5] },
  { img: 'mist-6', x: 0.05, y: 0.05, w: 1.3, start: 0.5, dir: [0.1, 0.2] },
  { img: 'mist-3', x: -0.2, y: 0.12, w: 1.3, start: 0.58, dir: [-1, 0.4] },
  { img: 'mist-1', x: 0.22, y: -0.1, w: 1.35, start: 0.59, dir: [1, -0.3] },
  { img: 'mist-6', x: 0.0, y: 0.3, w: 1.4, start: 0.6, dir: [0.1, 1] },
  { img: 'mist-5', x: -0.05, y: -0.25, w: 1.3, start: 0.61, dir: [-0.2, -1] },
];

// cloud banks that drift across the valley with the wind (continuous, not scroll)
const BANKS = [
  { img: 'mist-2', top: 18, w: 70, dur: 70, delay: -10, op: 0.75 },
  { img: 'mist-4', top: 30, w: 90, dur: 95, delay: -60, op: 0.6 },
  { img: 'mist-6', top: 8, w: 60, dur: 80, delay: -35, op: 0.55 },
  { img: 'mist-1', top: 50, w: 120, dur: 45, delay: -20, op: 0.9 },
  { img: 'mist-4', top: 58, w: 100, dur: 34, delay: -5, op: 0.85 },
];

const WORLD_LAYERS = ['peaks', 'far', 'mid', 'near', 'front'] as const;
const DEPTH: Record<(typeof WORLD_LAYERS)[number], number> = {
  peaks: 0.12,
  far: 0.3,
  mid: 0.6,
  near: 1.1,
  front: 2.2,
};

export default function App() {
  const stage = useRef<HTMLDivElement>(null);
  const wImg = useRef<HTMLImageElement>(null);
  const wCanvas = useRef<HTMLCanvasElement>(null);
  const wShadow = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const intro = useRef<HTMLParagraphElement>(null);
  const hint = useRef<HTMLParagraphElement>(null);
  const cloudEls = useRef<(HTMLImageElement | null)[]>([]);
  const mist = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const layerEls = useRef<Record<string, HTMLDivElement | null>>({});
  const snowCanvas = useRef<HTMLCanvasElement>(null);
  const riderEl = useRef<HTMLDivElement>(null);
  const riderCanvas = useRef<HTMLCanvasElement>(null);
  const shadowEl = useRef<HTMLDivElement>(null);
  const beatEls = useRef<(HTMLElement | null)[]>([]);
  const bookingEl = useRef<HTMLDivElement>(null);
  const powEl = useRef<HTMLDivElement>(null);
  const powCanvas = useRef<HTMLCanvasElement>(null);
  const powVeil = useRef<(HTMLImageElement | null)[]>([]);
  const powBurst = useRef<(HTMLImageElement | null)[]>([]);



  const scene = useMemo(() => {
    const far = hillFn([590, 560, 585, 600, 570, 590, 575], VB_W);
    const mid = hillFn([690, 660, 700, 680, 650, 690, 700], VB_W);
    const near = hillFn([800, 770, 790, 820, 800, 765, 790], VB_W);
    const keepMiddleOpen = (x: number) => x > VB_W * 0.38 && x < VB_W * 0.62;
    return {
      farPath: hillPath(far, VB_W, VB_H),
      midPath: hillPath(mid, VB_W, VB_H),
      nearPath: hillPath(near, VB_W, VB_H),
      farTrees: scatter(46, 11, far, [18, 34], VB_W),
      midTrees: scatter(26, 23, mid, [44, 80], VB_W),
      // clusters flank the centre: visible on desktop and on a narrow phone
      nearTrees: [
        ...scatter(5, 37, near, [95, 150], VB_W, [0.3, 0.43]),
        ...scatter(5, 41, near, [95, 150], VB_W, [0.57, 0.7]),
        ...scatter(5, 43, near, [80, 130], VB_W, [0, 1], keepMiddleOpen),
      ],
      frontTrees: [
        ...scatter(1, 51, () => 1010, [620, 700], VB_W, [0.0, 0.08]),
        ...scatter(1, 53, () => 1010, [620, 700], VB_W, [0.92, 1.0]),
      ],
    };
  }, []);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let target = 0;
    let cur = 0;
    let mx = 0;
    let my = 0;
    let cmx = 0;
    let cmy = 0;
    let raf = 0;
    let wKey = ''; // what the W canvas shows now
    let layKey = ''; // window size the text layout was measured for
    let lay = { cx: 0, cy: 0, ix: 0, iy: 0 };
    let fontsReady = 0;
    document.fonts?.ready.then(() => { fontsReady = 1; });
    let snow: ReturnType<typeof startSnow> | null = null;

    // preload the jump frames; draw the current one onto a canvas (no decode hitches)
    const frames: HTMLImageElement[] = [];
    for (let i = 0; i < JUMP_FRAMES; i++) {
      const im = new Image();
      im.src = `./images/rider11/f-${String(i).padStart(2, '0')}.webp`;
      im.decode?.().catch(() => {});
      frames.push(im);
    }
    let drawn = -1;
    const drawFrame = (i: number) => {
      const cv = riderCanvas.current;
      const im = frames[i];
      if (!cv || i === drawn || !im.complete || !im.naturalWidth) return;
      const ctx = cv.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(im, META[i].ox, META[i].oy); // frames are cropped to the rider; ox/oy place them on the 1440x2560 stage
      drawn = i;
    };

    // the powder frames for "Dla kogo?", loaded once the page is up (they are needed late)
    const powFrames: HTMLImageElement[] = [];
    const loadPowder = () => {
      for (let i = 0; i < POW_FRAMES; i++) {
        const im = new Image();
        im.src = `./images/powder/p-${String(i).padStart(2, '0')}.webp`;
        im.decode?.().catch(() => {});
        powFrames.push(im);
      }
    };
    const powTimer = window.setTimeout(loadPowder, 1200);
    let powDrawn = -1;
    const drawPowder = (i: number) => {
      const cv = powCanvas.current;
      const im = powFrames[i];
      if (!cv || i === powDrawn || !im || !im.complete || !im.naturalWidth) return;
      const ctx = cv.getContext('2d')!;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(im, 0, 0, cv.width, cv.height);
      powDrawn = i;
    };

    const readScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      target = max > 0 ? clamp(window.scrollY / (max * HERO_SHARE), 0, 1 / HERO_SHARE) : 0;
    };
    const onMove = (e: PointerEvent) => {
      mx = (e.clientX / window.innerWidth) * 2 - 1;
      my = (e.clientY / window.innerHeight) * 2 - 1;
    };

    const render = (t: number) => {
      const p = Math.min(1, t); // the hero's own progress
      const bk = clamp((t - 1) / (1 / HERO_SHARE - 1)); // 0..1 through the booking stretch
      const raw = p;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const narrow = vw < 700;

      // ---- the W: a little above the middle, headline above it, Wojtek and his
      // signature at its foot (layout from the sketch)
      // wide screens: the W takes the height the grid leaves after headline, text and arrow
      const u = vh / 30;
      const arrowH = clamp(vh * 0.056, 29, 58); // the arrow's height (CSS)
      const fitW = (h: number) => {
        const fs = Math.min((h / 0.9) * 0.189, vw * 0.0674); // headline size (CSS)
        const ifs = Math.max(12, Math.min((h / 0.9) * 0.0388, vw * 0.01385)); // text size (CSS)
        return { fs, ifs, rest: 3.27 * ifs + arrowH + (2 * GRID.margin + GRID.gap + GRID.small) * u };
      };
      let Hw = vh * 0.5;
      for (let k = 0; k < 4; k++) Hw = (vh - fitW(Hw).rest) / (W_BASE - W_PEAKS);
      const H = narrow
        ? Math.min(vh * 0.45, (vw * 0.774 * IMG_H) / IMG_W)
        : Math.min((vw * 0.42 * IMG_H) / IMG_W, vh * 0.6); // the W big, with room around the whole group
      const fitted = fitW(H);
      // if the W was capped, the spare height goes to the two margins equally
      const marginTop = GRID.margin * u + Math.max(0, vh - fitted.rest - H * (W_BASE - W_PEAKS)) / 2;
      const W = (H * IMG_W) / IMG_H;
      const left = (vw - W) / 2;
      const W_DROP = 20; // phone: px the W sits lower than the sketch position; the headline stays put
      const top = narrow
        ? vh * 0.52 - H / 2 + W_DROP
        : (() => {
            // the group (W, its shadow, the text, the arrow) sits in the middle of the screen
            // with the same white space above and below it
            const group = (SHADOW_AT - W_PEAKS) * H + 2 * GRID.small * u + 3.27 * fitted.ifs + arrowH;
            return (vh - group) / 2 - W_PEAKS * H;
          })();
      const z = ramp(p, 0, 0.62);
      const s = Math.exp(Math.log(MAX_ZOOM) * (easeIn(z) * 0.65 + smooth(z) * 0.35));
      const centre = smooth(ramp(p, 0.02, 0.4));
      const f0x = left + FOCUS.x * W; // focus on screen at rest
      const f0y = top + FOCUS.y * H;
      const fcx = mix(f0x, vw / 2, centre); // focus on screen now
      const fcy = mix(f0y, vh / 2, centre);
      const par = reduce ? 0 : 1 - z;
      const tx = fcx - left - s * FOCUS.x * W + cmx * -8 * par;
      const ty = fcy - top - s * FOCUS.y * H + cmy * -6 * par;
      // The W is drawn into one canvas a little larger than the screen. (It used to be an <img>
      // resized up to 9x: a layer far bigger than the screen that the browser had to repaint
      // on every frame, which showed as white rectangles and flicker.) Drawn from the full
      // picture every time, it stays sharp at any zoom.
      const img = wImg.current!;
      const wcv = wCanvas.current!;
      const wOpacity = 1 - smooth(ramp(p, 0.5, 0.64));
      const WPAD = 40; // the canvas reaches past the screen so its blur has no soft border
      // same on-screen blur as before (it used to be 2px before the 9x scale)
      const wb = ramp(p, 0.42, 0.62) * 2 * s;
      // once it is blurred it does not need retina pixels
      const dpr = wb > 3 ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.round((vw + 2 * WPAD) * dpr);
      const ch = Math.round((vh + 2 * WPAD) * dpr);
      if (wcv.width !== cw || wcv.height !== ch) {
        wcv.width = cw;
        wcv.height = ch;
        wcv.style.width = `${vw + 2 * WPAD}px`;
        wcv.style.height = `${vh + 2 * WPAD}px`;
        wcv.style.left = `${-WPAD}px`;
        wcv.style.top = `${-WPAD}px`;
        wKey = '';
      }
      if (wOpacity <= 0.001) {
        if (wcv.style.visibility !== 'hidden') wcv.style.visibility = 'hidden';
      } else {
        wcv.style.visibility = 'visible';
        wcv.style.opacity = String(wOpacity);
        const dx = (left + tx + WPAD) * dpr;
        const dy = (top + ty + WPAD) * dpr;
        const k = `${dx.toFixed(1)},${dy.toFixed(1)},${(W * s).toFixed(1)},${cw}`;
        if (k !== wKey && img.complete && img.naturalWidth) {
          const ctx = wcv.getContext('2d')!;
          ctx.clearRect(0, 0, cw, ch);
          ctx.imageSmoothingQuality = W * s * dpr < img.naturalWidth ? 'high' : 'low'; // careful sampling only when shrinking
          ctx.drawImage(img, dx, dy, W * s * dpr, H * s * dpr);
          wKey = k;
        }
        const wf = wb > 0.05 ? `blur(${wb.toFixed(1)}px)` : 'none';
        if (wcv.style.filter !== wf) wcv.style.filter = wf;
      }
      // the W's shadow lies on the ground in the same plane: it follows the zoom but
      // not the W's floating up and down (that is a CSS animation on the image alone)
      const wsh = wShadow.current!;
      wsh.style.width = `${W}px`;
      wsh.style.height = `${H}px`;
      wsh.style.left = '0';
      wsh.style.top = '0';
      wsh.style.transform = `translate3d(${left + tx}px, ${top + ty}px, 0) scale(${s})`;
      wsh.style.visibility = p < 0.46 ? 'visible' : 'hidden';
      wsh.style.opacity = String(1 - smooth(ramp(p, 0.3, 0.45)));

      // ---- headline lives in the same plane: it grows with the zoom and flies off
      const c = copy.current!;
      // type sizes follow the W; the last line of the block ends just inside the top of
      // the W image, between its two outer peaks (as in the sketch)
      // Everything here is measured from the page, so it is done once per window size (and
      // once more when the fonts are in), not on every frame
      const it = intro.current!;
      const layNow = `${vw}x${vh}x${fontsReady}`;
      const relayout = layNow !== layKey;
      if (relayout) {
        layKey = layNow;
        stage.current!.style.setProperty('--h', `${H / 0.9}px`);
        c.style.setProperty('--h', `${H / 0.9}px`); // the type keeps its size from before the W was made 10% smaller
        if (narrow) {
          // phone: the headline in the middle of the screen, the text just above the arrow
          c.style.top = `${vh / 2 - c.offsetHeight / 2}px`;
          hint.current!.style.top = '';
          hint.current!.style.bottom = '';
          it.style.top = `${Math.max(vh / 2 + c.offsetHeight / 2, top + W_BASE * H + H * 0.06) + vw * 0.05}px`;
        } else {
          // the headline runs across the middle of the W, in front of it; the text's first
          // cap line is one small gap below the W's shadow, the arrow one small gap below the text
          c.style.top = `${top + ((W_PEAKS + W_BASE) / 2) * H - c.offsetHeight / 2}px`;
          const below = top + SHADOW_AT * H;
          const ifsNow = parseFloat(getComputedStyle(it).fontSize);
          const textTop = below + GRID.small * u; // where the caps of the first line start
          it.style.top = `${textTop - 0.22 * ifsNow}px`;
          const hn = hint.current!;
          hn.style.bottom = 'auto';
          hn.style.top = `${textTop + 3.27 * ifsNow + GRID.small * u}px`;
        }
        lay = {
          cx: c.offsetLeft + c.offsetWidth / 2,
          cy: c.offsetTop + c.offsetHeight / 2,
          ix: intro.current!.offsetLeft + intro.current!.offsetWidth / 2,
          iy: intro.current!.offsetTop + intro.current!.offsetHeight / 2,
        };
        beatEls.current.forEach((el) => {
          const h2 = el?.firstElementChild as HTMLElement | null;
          if (el && h2) el.style.top = `${vh / 2 - h2.offsetHeight / 2}px`;
        });
      }
      const { cx, cy, ix, iy } = lay;
      const ts = Math.pow(s, 0.85);
      const ncx = fcx + (cx - f0x) * ts;
      const ncy = fcy + (cy - f0y) * ts;
      c.style.transform = `translate3d(${ncx - cx + cmx * -4 * par}px, ${ncy - cy + cmy * -3 * par}px, 0) scale(${ts})`;
      c.style.opacity = p < COPY_OFF ? '1' : '0';
      c.style.visibility = p < COPY_OFF ? 'visible' : 'hidden';
      // the text lives in the same plane as the headline
      it.style.transform = `translate3d(${fcx + (ix - f0x) * ts - ix + cmx * -4 * par}px, ${fcy + (iy - f0y) * ts - iy + cmy * -3 * par}px, 0) scale(${ts})`;
      it.style.opacity = c.style.opacity;
      it.style.visibility = c.style.visibility;
      hint.current!.style.opacity = String(1 - smooth(ramp(p, 0, 0.06)));

      // ---- text blocks along the scroll
      BEAT_T.forEach(([a, b, c2, d], i) => {
        const el = beatEls.current[i];
        if (!el) return;
        const tin = smooth(ramp(p, a, b));
        const tout = smooth(ramp(p, c2, d));
        // the last block leaves when the booking panel comes in
        const o = tin * (1 - tout) * (i === BEAT_T.length - 1 ? 1 - smooth(ramp(bk, 0, 0.4)) : 1);
        if (i === POW_BEAT && !reduce) {
          // this one does not fade out: it bursts into snow as Wojtek rides through it
          const tb = smooth(ramp((p - a) / (d - a), POW_T.burst[0], POW_T.burst[1]));
          const ob = tin * (1 - tb);
          el.style.opacity = String(ob);
          el.style.visibility = ob < 0.01 ? 'hidden' : 'visible';
          el.style.transform = `scale(${1 + tb * tb * 0.9})`;
          el.style.filter = tb > 0.001 ? `blur(${tb * 18}px)` : '';
          el.style.letterSpacing = `${tb * 0.12}em`;
          return;
        }
        el.style.opacity = String(o);
        el.style.visibility = o < 0.01 ? 'hidden' : 'visible';
        // every block sits at the same height (see .beat in styles.css) and never moves:
        // it only fades in and out
      });
      const bo = smooth(ramp(bk, 0.35, 0.85));
      const be = bookingEl.current!;
      be.style.opacity = String(bo);
      be.style.visibility = bo < 0.01 ? 'hidden' : 'visible';
      be.style.pointerEvents = bo > 0.6 ? 'auto' : 'none';
      be.style.transform = `translate3d(0, ${reduce ? 0 : (1 - bo) * 40}px, 0)`;

      // ---- ground: snow white -> mist
      stage.current!.style.backgroundColor = mixColor(GROUND, MIST, smooth(ramp(p, 0.3, 0.6)));

      // ---- clouds flying past
      CLOUDS.forEach((cl, i) => {
        const el = cloudEls.current[i];
        if (!el) return;
        const u = ramp(p, cl.start, cl.start + 0.17);
        if (u <= 0 || u >= 1) {
          if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden';
          return;
        }
        el.style.visibility = 'visible';
        const sc = 0.8 + u * u * 4.2; // vapour swells as it comes at us
        const spread = easeIn(u) * vw * 0.9;
        const x = vw / 2 + cl.x * vw * (0.4 + u) + cl.dir[0] * spread + u * vw * 0.3; // pushed by the wind
        const y = vh * 0.5 + cl.y * vh * (0.4 + u) + cl.dir[1] * spread * 0.6;
        el.style.width = `${cl.w * Math.max(vw, 760) * 0.6}px`; // on a phone they keep a cloud's size
        el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${sc})`;
        el.style.opacity = String(u > 0 && u < 1 ? Math.min(1, Math.sin(Math.PI * u) ** 0.6 * 1.15) : 0);
      });
      // ---- "Dla kogo?": Wojtek through the powder, the burst and the whiteout
      let powWhite = 0;
      let powSnow = 0;
      if (POW_BEAT >= 0 && powEl.current) {
        const [pa, , , pd] = BEAT_T[POW_BEAT];
        const t = (p - pa) / (pd - pa); // 0..1 along the block, past 1 while the next one arrives
        const u = ramp(t, POW_T.ride[0], POW_T.ride[1]);
        const white = smooth(ramp(t, POW_T.white[0], POW_T.white[1])) * (1 - smooth(ramp(t, 1.04, 1.04 + POW_T.clear)));
        const on = !reduce && t > 0 && t < 1.04 + POW_T.clear;
        const pw = powEl.current;
        pw.style.visibility = on ? 'visible' : 'hidden';
        if (on) {
          if (!powFrames.length) loadPowder();
          drawPowder(Math.min(POW_FRAMES - 1, Math.floor(u * POW_FRAMES)));
          // the frame: its anchor on the middle of the screen, growing a little as he comes at us
          const ph = Math.min(vh * 1.3, (vw * 1.7) / POW_ASPECT);
          const pwid = ph * POW_ASPECT;
          const cv = powCanvas.current!;
          cv.style.width = `${pwid}px`;
          cv.style.height = `${ph}px`;
          cv.style.left = `${vw / 2 - POW_ANCHOR.x * pwid}px`;
          cv.style.top = `${vh / 2 - POW_ANCHOR.y * ph}px`;
          cv.style.transformOrigin = `${POW_ANCHOR.x * 100}% ${POW_ANCHOR.y * 100}%`;
          cv.style.transform = `scale(${0.9 + 0.25 * u + smooth(ramp(t, POW_T.white[0], 1)) * 0.5})`;
          // he comes out of the cloud, and is lost in the whiteout at the end
          // he is never see-through: he is simply there, inside the cloud, until the whiteout takes him
          cv.style.opacity = String((t > POW_T.ride[0] - 0.06 ? 1 : 0) * (1 - smooth(ramp(t, POW_T.white[0] + 0.06, POW_T.white[1]))));
          // the cloud he comes out of: there with the block, thinning once he is through
          // the cloud is thick before he shows, opens as he rides out of it, and stays as haze
          const veil = smooth(ramp(t, 0.02, POW_T.ride[0] - 0.06)) * (1 - 0.45 * smooth(ramp(u, 0.02, 0.3))) * (1 - smooth(ramp(t, POW_T.white[1], 1.04 + POW_T.clear)));
          POW_VEIL.forEach((v, k) => {
            const el = powVeil.current[k];
            if (!el) return;
            const w = v.w * Math.max(vw, 760);
            el.style.width = `${w}px`;
            el.style.transform = `translate3d(${vw / 2 + v.x * ph - w / 2}px, ${vh / 2 + v.y * ph - (w * 0.625) / 2}px, 0)`;
            el.style.opacity = String(Math.min(1, veil * (k === 0 ? 1 : 1.15)));
          });
          // banks of snow-mist burst out of the headline and swell over the whole screen
          const b = ramp(t, POW_T.burst[0], 1.04 + POW_T.clear);
          POW_BURST.forEach((bk2, k) => {
            const el = powBurst.current[k];
            if (!el) return;
            const bu = clamp(b * 1.6 - k * 0.05);
            const w = bk2.w * Math.max(vw, 760) * 0.55;
            const far = easeOut(bu) * Math.max(vw, vh) * 0.42;
            el.style.width = `${w}px`;
            el.style.transform = `translate3d(${vw / 2 + bk2.dir[0] * far - w / 2}px, ${vh / 2 + bk2.dir[1] * far * 0.7 - (w * 0.625) / 2}px, 0) scale(${0.35 + easeOut(bu) * 3.4})`;
            el.style.opacity = String(bu > 0 ? Math.min(1, Math.sin(Math.PI * Math.min(1, bu * 1.02)) ** 0.5 * 1.2) : 0);
          });
        }
        powWhite = reduce ? 0 : white;
        // snow thickens as soon as he is on his way, and storms at the burst
        powSnow = reduce ? 0 : (0.35 * smooth(ramp(t, POW_T.ride[0] - 0.1, POW_T.ride[0] + 0.1)) + 0.65 * smooth(ramp(t, POW_T.burst[0] - 0.1, POW_T.white[1]))) * (1 - smooth(ramp(t, 1.04, 1.04 + POW_T.clear)));
      }
      mist.current!.style.opacity = String(Math.min(1, Math.max(bell(p, 0.605, 0.05) * 1.15, powWhite * 1.05)));

      // ---- winter valley
      const q = ramp(p, 0.56, 1);
      const qe = easeOut(q);
      world.current!.style.opacity = String(smooth(ramp(p, 0.55, 0.62)));
      world.current!.style.visibility = p < 0.54 ? 'hidden' : 'visible';
      for (const k of WORLD_LAYERS) {
        const el = layerEls.current[k];
        if (!el) continue;
        const d = DEPTH[k];
        const sc = mix(1 / (1 + d * 0.9), 1, qe);
        const pp = d * (reduce ? 0 : 1);
        el.style.transform = `translate3d(${cmx * -14 * pp}px, ${cmy * -6 * pp + (1 - qe) * d * 40}px, 0) scale(${sc})`;
      }
      // a little snow already in the clouds, full snowfall in the valley
      if (snow) {
        // it snows over the whole scene: light from the first screen, heavier in the valley
        snow.setIntensity(Math.max(0.6, smooth(ramp(p, 0.36, 0.5)) * 0.6, smooth(ramp(p, 0.58, 0.78))) + powSnow * 1.6);
        snow.setTint(1 - smooth(ramp(p, 0.3, 0.55)));
      }

      // ---- Wojtek: the whole clip frame is a layer that rides with us. The camera
      // in the footage is already following him, so we keep that motion and only
      // steer the layer: big in the foreground at first, over the W at the apex,
      // then he drops behind the W and is gone.
      const j = ramp(p, JUMP[0], JUMP[1]);
      const rider = riderEl.current!;
      const visible = p < JUMP[1] + 0.01;
      rider.style.visibility = visible ? 'visible' : 'hidden';
      if (visible) {
        const fi = Math.min(JUMP_FRAMES - 1, Math.round(j * (JUMP_FRAMES - 1)));
        drawFrame(fi);
        const m = META[fi];
        // he gets smaller as we zoom in: riding away from us into the W
        // frame 0 is the portrait at full size; the riding frames start smaller (SECOND_SCALE)
        const shrink = fi === 0 ? (narrow ? 1 : FIRST_WIDE.size) : mix(SECOND_SCALE, 0.64, smooth(clamp((fi - 1) / (APEX + 1))));
        const Lh = vh * (narrow ? 1.55 : 2.05 * RIDER_WIDE) * shrink;
        const Lw = Lh * (9 / 16);
        // where his body should sit on screen: in front of the middle of the W while he rides in,
        // the middle of the W at the top of the jump, then a little left as he drops
        const ja = clamp(fi / APEX);
        const sx = mix(narrow ? 0.53 : 0.525, 0.5, smooth(ja)) - (fi > APEX ? (fi - APEX) * 0.006 : 0);
        const cxBlend = mix(CX_AVG, m.cx, 0.35); // keep a bit of the footage's own sway
        // at rest he stands 100px to the right; the offset eases out as he heads for the jump
        const left = sx * vw - cxBlend * Lw + Math.min(100, vw * 0.1) * (1 - smooth(ja)) + (fi === 0 && !narrow ? Math.min(FIRST_WIDE.right, vw * 0.155) : 0);
        // vertical: his board rides along a ground line in the foreground (the footage
        // camera tilts, so we pin the board); in the air the clip's own rise plus a
        // bigger arc carries him clear over the W
        // wide screens: riding, his board follows the line of the W's base; standing (first frame)
        // he is on the snow in front of it
        const groundY = narrow ? vh * 0.9 : top + W_BASE * H + H * (fi === 0 ? FIRST_WIDE.ground : 0.03);
        const tk = META[Math.max(0, TAKEOFF - 1)];
        let boardY: number;
        let extra = 0;
        if (fi < TAKEOFF) {
          boardY = groundY;
        } else {
          boardY = groundY + (m.by - tk.by) * Lh;
          const air = clamp((fi - TAKEOFF + 1) / ((APEX - TAKEOFF + 1) * 2));
          // the arc starts from a higher ground line now, so it is lower by the same amount: same apex over the W
          // the arc's height depends on where the ground line is, so the apex stays over the W
          extra = Math.sin(Math.PI * air) * (narrow ? vh * 0.36 : groundY - vh * 0.325) + (air > 0.5 ? 0 : 0);
          if (air >= 1) extra = -(fi - TAKEOFF - (APEX - TAKEOFF + 1) * 2) * vh * 0.03;
        }
        const topY = boardY - m.by * Lh;
        rider.style.width = `${Lw}px`;
        rider.style.height = `${Lh}px`;
        rider.style.transform = `translate3d(${left + cmx * -16}px, ${topY - extra + cmy * -8}px, 0)`;
        // contact shadow on the snow: under the board while he rides,
        // left behind and fading as he takes off
        const sh = shadowEl.current!;
        const air0 = fi - TAKEOFF + 1;
        const sm = fi < TAKEOFF ? m : tk;
        sh.style.left = `${sm.sx * 100}%`;
        sh.style.width = `${sm.sw * 115}%`;
        sh.style.top = `${(fi < TAKEOFF ? m.by : tk.by + air0 * 0.02) * 100}%`;
        sh.style.opacity = String(fi < TAKEOFF ? 1 : Math.max(0, 1 - air0 / 4));
        sh.style.transform = `translate(-50%, -50%) scale(${fi < TAKEOFF ? 1 : 1 + air0 * 0.15})`;

        // after the top of the jump he falls behind the W
        rider.style.zIndex = fi > APEX + 1 ? '1' : '3';
        // gone while he is still hidden behind the peaks
        rider.style.opacity = String(1 - smooth(clamp((fi - (APEX + 4)) / 4)));

      }
    };

    const frame = () => {
      cur += (target - cur) * (reduce ? 1 : 0.09);
      if (Math.abs(target - cur) < 0.0002) cur = target;
      cmx += (mx - cmx) * 0.05;
      cmy += (my - cmy) * 0.05;
      render(cur);
      raf = requestAnimationFrame(frame);
    };

    readScroll();
    cur = target;
    if (!reduce && snowCanvas.current) snow = startSnow(snowCanvas.current);
    window.addEventListener('scroll', readScroll, { passive: true });
    window.addEventListener('resize', readScroll);
    window.addEventListener('pointermove', onMove, { passive: true });
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(powTimer);
      snow?.stop();
      window.removeEventListener('scroll', readScroll);
      window.removeEventListener('resize', readScroll);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  // "Zarezerwuj trening" and scrolling on lead to the same place: the end of the page
  const toBooking = (e: { preventDefault(): void }) => {
    e.preventDefault();
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: calm ? 'auto' : 'smooth' });
  };

  const soft = (key: string, t: Tree) => {
    if (key === 'peaks') return t;
    const pad = key === 'near' ? TREE_PAD.near : key === 'front' ? TREE_PAD.front : 0; // far and mid: only the haze is baked in
    const n = Number(t.src.match(/tree-(\d)/)![1]);
    const [w0, h0] = TREE_SIZE[n - 1];
    const px = (t.w * pad) / w0;
    const py = (t.h * pad) / h0;
    return { ...t, src: t.src.replace('.webp', `-${key}.webp`), x: t.x - px, y: t.y - py, w: t.w + 2 * px, h: t.h + 2 * py };
  };
  const treeLayer = (key: (typeof WORLD_LAYERS)[number], hill: string | null, hillFill: string, trees0: Tree[], trees = trees0.map((t) => soft(key, t))) => (
    <div className={`layer layer--${key}`} ref={(el) => { layerEls.current[key] = el; }}>
      <svg viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        {hill && <path d={hill} fill={hillFill} />}
        {trees.map((t, i) => (
          <image
            key={i}
            href={t.src}
            x={t.x.toFixed(1)}
            y={t.y.toFixed(1)}
            width={t.w.toFixed(1)}
            height={t.h.toFixed(1)}
            preserveAspectRatio="none"
            transform={t.flip ? `translate(${(2 * t.x + t.w).toFixed(1)} 0) scale(-1 1)` : undefined}
          />
        ))}
      </svg>
    </div>
  );

  return (
    <>
      <div className="stage" ref={stage}>
        <div className="world" ref={world} aria-hidden="true">
          <div className="sky" />
          <div className="layer layer--peaks" ref={(el) => { layerEls.current.peaks = el; }}>
            <img src="./images/peaks.webp" alt="" />
            <div className="haze" />
          </div>
          <div className="banks banks--high">
            {BANKS.slice(0, 3).map((b, i) => (
              <img key={i} src={`./images/${b.img}.webp`} alt=""
                style={{ top: `${b.top}%`, width: `${b.w}vw`, opacity: b.op, animationDuration: `${b.dur}s`, animationDelay: `${b.delay}s` }} />
            ))}
          </div>
          {treeLayer('far', scene.farPath, 'url(#g)', scene.farTrees)}
          {treeLayer('mid', scene.midPath, 'url(#gm)', scene.midTrees)}
          <div className="banks banks--low">
            {BANKS.slice(3).map((b, i) => (
              <img key={i} src={`./images/${b.img}.webp`} alt=""
                style={{ top: `${b.top}%`, width: `${b.w}vw`, opacity: b.op, animationDuration: `${b.dur}s`, animationDelay: `${b.delay}s` }} />
            ))}
          </div>
          {treeLayer('near', scene.nearPath, 'url(#gn)', scene.nearTrees)}
          {treeLayer('front', null, '', scene.frontTrees)}
          <svg width="0" height="0" style={{ position: 'absolute' }}>
            <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#dde1e7" />
              <stop offset="0.4" stopColor="#e8ebee" />
            </linearGradient>
            <linearGradient id="gm" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#e9ecf2" />
              <stop offset="0.5" stopColor="#dce2ec" />
            </linearGradient>
            <linearGradient id="gn" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#f8fafc" />
              <stop offset="0.35" stopColor="#eaeff6" />
              <stop offset="1" stopColor="#d3dce8" />
            </linearGradient>
          </svg>
        </div>

        {/* first screen, from sketch-wojtek_2.psd: one line of Schabo across the top,
            the short text at the bottom, right above the arrow */}
        <div className="copy" ref={copy}>
          <h1>
            <span>Więcej trików. </span>
            <span>Więcej stylu. </span>
            <span>Więcej funu</span>
          </h1>
        </div>
        <p className="intro" ref={intro}>
          Odkryj nowy wymiar snowboardu<br />
          podczas indywidualnego treningu<br />
          z&nbsp;<strong>Wojtkiem Pawlusiakiem</strong>
        </p>

        <div className="w-shadow" ref={wShadow} aria-hidden="true"><i /><b /></div>

        {/* the W picture is only the source; it is drawn into the canvas (see the scroll loop) */}
        <img ref={wImg} className="w-src" src="./images/w-float.webp" alt="" width={IMG_W} height={IMG_H} fetchPriority="high" />
        <canvas ref={wCanvas} className="w" role="img" aria-label="Góry w kształcie litery W" />


        <div className="rider" ref={riderEl} aria-hidden="true">
          <div className="contact" ref={shadowEl} style={{ display: "none" }} />
          <canvas ref={riderCanvas} width={1440} height={2560} />

        </div>

        {BEATS.map((b, i) => (
          <section key={i} className={`beat beat--${b.where}${b.onRock ? ' beat--rock' : ''}`} ref={(el) => { beatEls.current[i] = el; }}>
            <h2 className={b.oneLine ? 'one' : undefined}>
              {b.title.map((l) => (
                <span key={l}>{l} </span>
              ))}
            </h2>
            {b.text.map((lines, k) => (
              <p key={k}>
                {lines.map((l, n) => (
                  <span key={n}>
                    {/* a line that starts a new sentence keeps its break on a phone too, now that there are no full stops */}
                    {n > 0 && <br className={/^\p{Lu}/u.test(l) ? 'keep' : undefined} />}
                    {l}{' '}
                  </span>
                ))}
              </p>
            ))}
            {b.cta && (
              <a className="cta" href={BOOKING_URL} onClick={toBooking}>
                {b.cta}
                <svg viewBox="0 0 40 24" aria-hidden="true">
                  <path d="M0 12h37M27 2l10 10-10 10" />
                </svg>
              </a>
            )}
          </section>
        ))}

        {CLOUDS.map((c, i) => (
          <img key={i} ref={(el) => { cloudEls.current[i] = el; }} className="cloud"
            src={`./images/${c.img}.webp`} alt="" aria-hidden="true" />
        ))}
        <div className="mist" ref={mist} />
        {/* "Dla kogo?": Wojtek in the powder, the cloud he comes out of, the bursting banks */}
        <div className="powder" ref={powEl} aria-hidden="true">
          {POW_VEIL.slice(0, 1).map((v, i) => (
            <img key={i} ref={(el) => { powVeil.current[i] = el; }} src={`./images/${v.img}.webp`} alt="" />
          ))}
          {POW_BURST.map((b, i) => (
            <img key={i} ref={(el) => { powBurst.current[i] = el; }} src={`./images/${b.img}.webp`} alt="" />
          ))}
          <canvas ref={powCanvas} width={820} height={899} />
          {POW_VEIL.slice(1).map((v, i) => (
            <img key={i} ref={(el) => { powVeil.current[i + 1] = el; }} src={`./images/${v.img}.webp`} alt="" />
          ))}
        </div>
        <canvas className="snow" ref={snowCanvas} aria-hidden="true" />
        <div className="booking" ref={bookingEl} id="rezerwacja">
          <Booking />
        </div>
        <p className="hint" ref={hint} aria-hidden="true">
          {/* the arrow from Eva's sketch, in the headline colour */}
          <svg className="arrow" viewBox="0 0 412 466" fill="none" stroke="currentColor" strokeWidth="16" strokeLinejoin="miter" strokeMiterlimit="10">
            <path d="M206 0V452" />
            <path d="M6 252l200 200 200-200" />
          </svg>
        </p>
      </div>
      <div className="scroll-track" />
    </>
  );
}
