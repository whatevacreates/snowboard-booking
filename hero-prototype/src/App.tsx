import { useEffect, useMemo, useRef, useState } from 'react';
import { hillFn, hillPath, scatter, type Tree } from './pines';
import { startSnow } from './snow';
import JUMP_META from './rider11-meta.json';
import POW_META from './powder-meta.json';
import SLIDE_META from './slide-meta.json';
import { BEATS, BOOKING_URL } from './copy';
import { LANG, setLang, t } from './lang';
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
// Wojtek's size on wide screens, next to his clip's own framing (1.14 = 20% bigger than
// the 0.95 he had before)
const RIDER_WIDE = 1.14;
// wide screens: at the top of the jump his board clears the W's peaks by this share of the
// screen height
const JUMP_CLEAR = 0.04;
// wide screens: where he rides, as a share of the screen width (the white snow right of
// the W); he only crosses to the W's middle in the air
const RIDE_X = 0.655;
// the first frame (portrait) on wide screens: its size next to the riding frames, how far
// further right it stands (px, capped by width) and how far below the W's base its board
// rests (share of the W's height): big, in front of the W and the headline
const FIRST_WIDE = { size: 1.026, right: 0, ground: 0.3 }; // size: 1.14, then 10% smaller
// wide screens, first screen: the W's shadow lies this far down the W box (share of the W's
// height), so the W floats well above it
const SHADOW_AT = 1.02;
// the first screen's vertical grid on wide screens, in units of a 30th of the screen height
const GRID = { margin: 2.5, gap: 1.5, small: 1 };
// the W image: where its peaks start and its base ends, as shares of its height
const W_PEAKS = 0.0854;
const W_BASE = 0.874;
// how far the clip's own takeoff lifts his board by the top of the jump (share of the frame
// height; negative = up), so the extra arc only adds what is missing
const APEX_RISE = META[APEX].by - META[Math.max(0, TAKEOFF - 1)].by;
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
// ---- "Każdy stok może być Twoim snowparkiem": Wojtek ollies in from the left, boardslides
// along the top of the last line ("Twoim snowparkiem": flat, no dot of Ż or accent of Ć in his
// way) and drops off its end. He moves as he does in his own footage: 17 frames of IMG_7267
// (0.55 s: the ollie, the landing on the rail, the slide), played with the scroll.
// The frames are cut and prepared by tools/slide_sam2.py, slide_vitmatte.py and slide_frames.py: each is
// turned so that his board lies flat and brought to one size. slide-meta.json: for each file its
// size and the point under the middle of his board (cx, cy); land = the first frame on the rail;
// height = his height in that frame, the measure for his size on screen
const TAP_BEAT = BEATS.findIndex((b) => b.tap);
const TAP_T = [0.95, 1.17]; // in t: 1 is the end of the hero's scroll, the booking stretch follows
const TAP_S = [0.14, 0.82]; // along s = 0..1: he lands on the line, he leaves it
const TAP_SIZE = { wide: 0.4, phone: 0.52 }; // his size, as a part of the tallest he could be above the line he rides (a phone gets a little more, or he is a speck)
// the snow that comes off his board on the rail (after rail footage: a boardslide on a box).
// It is not a cloud. Snow from the run-in sticks to the base of the board; the edge of the rail
// scrapes it off where the board touches. So: fine grains, most at the landing, fewer with every
// bit he slides (the base is soon clean), none while he stands. A grain leaves with about the
// board's speed, a little fanned out, and then it is on its own: it falls, the air brakes it,
// it is gone in under half a second. The grains live in the page, not on him.
// Lengths are in his heights (H), times in seconds
const DUST = {
  land: 30, // grains knocked off at the landing
  rate: 110, // grains per H of slide right after the landing
  clean: 1, // after so many H of slide the base holds 1/e of its snow
  max: 140,
  carry: [0.75, 1.12], // part of his speed a grain leaves with: it was riding on the board
  fan: [0.3, 0.45], // scatter of that speed, along and across (H/s)
  g: 4, // gravity (H/s²): slowed, as the scroll slows him
  drag: 1.5, // air (1/s)
  life: [0.25, 0.55],
  size: [0.009, 0.02], // thickness of a grain
  blur: 0.016, // a grain is drawn as the way it went in this time (s)
  alpha: 0.95,
};
const POW_FRAMES = 44;
const POW_BEAT = BEATS.findIndex((b) => b.powder);
const POW_ASPECT = POW_META.w / POW_META.h; // width / height of a whole powder frame; each file is cropped to its snow (x, y, w, h)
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

// Phones load smaller copies of the big pictures (name-s.webp; the powder frames in powder-s/),
// made with tools/phone_images.sh. Decided once, when the page opens.
const PHONE = window.innerWidth < 700;
const pic4 = (name: string) => `./images/${name}${PHONE ? '-s' : ''}.webp`;

export default function App() {
  // the valley's pictures, the booking photo and Wojtek's dates wait until the first screen is in
  const [later, setLater] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const wImg = useRef<HTMLImageElement>(null);
  const wCanvas = useRef<HTMLCanvasElement>(null);
  const wShadow = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const intro = useRef<HTMLParagraphElement>(null);
  const hint = useRef<HTMLParagraphElement>(null);
  const hintLabel = useRef<HTMLSpanElement>(null);
  const nextRef = useRef<() => void>(() => {});
  const fxClouds = useRef<HTMLCanvasElement>(null);
  const mist = useRef<HTMLDivElement>(null);
  const ground = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const layerEls = useRef<Record<string, HTMLDivElement | null>>({});
  const snowCanvas = useRef<HTMLCanvasElement>(null);
  const riderEl = useRef<HTMLDivElement>(null);
  const riderCanvas = useRef<HTMLCanvasElement>(null);
  const shadowEl = useRef<HTMLDivElement>(null);
  const beatEls = useRef<(HTMLElement | null)[]>([]);
  const bookingEl = useRef<HTMLDivElement>(null);
  const bookNow = useRef<HTMLAnchorElement>(null);
  const stillBtn = useRef<HTMLButtonElement>(null);
  // the visitor can stop the snow and drifting mist (WCAG 2.2.2); remembered between visits
  const [still, setStill] = useState(() => { try { return localStorage.getItem('still') === '1'; } catch { return false; } });
  const stillRef = useRef(still);
  // with the system's reduce-motion setting there is no snow at all, so no pause button either
  const calmOS = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const snowRef = useRef<ReturnType<typeof startSnow> | null>(null);
  useEffect(() => {
    stillRef.current = still;
    document.documentElement.classList.toggle('is-still', still);
    snowRef.current?.setStill(still);
    try { localStorage.setItem('still', still ? '1' : '0'); } catch { /* private mode */ }
  }, [still]);
  const fxPowder = useRef<HTMLCanvasElement>(null);
  const fxTap = useRef<HTMLCanvasElement>(null);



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
    let phoneIntroH = 72; // phone: the height of the first screen's text, measured at layout
    let vOff = 0; // wide screens: moves the whole group (W, text, arrow) so it is centred top to bottom
    let lay = { cx: 0, cy: 0, ix: 0, iy: 0 };
    let fontsReady = 0;
    document.fonts?.ready.then(() => { fontsReady = 1; });
    let snow: ReturnType<typeof startSnow> | null = null;

    // Every picture that moves is decoded once and kept in memory as an ImageBitmap, then drawn
    // into a canvas. (As <img> layers the browser decodes them when it likes and may drop them
    // again while scrolling: a tile whose picture is not ready shows as an empty rectangle.)
    type Pic = ImageBitmap | HTMLImageElement;
    let alive = true;
    const loadPic = (src: string, done: (pic: Pic) => void) => {
      const viaImg = () => new Promise<void>((ok) => {
        const im = new Image();
        im.onload = () => { if (alive) done(im); ok(); };
        im.onerror = () => ok();
        im.src = src;
      });
      if (!('createImageBitmap' in window)) return viaImg();
      return fetch(src)
        .then((r) => { if (!r.ok) throw new Error(`${r.status} ${src}`); return r.blob(); })
        .then((b) => createImageBitmap(b))
        .then((bm) => { if (alive) done(bm); else bm.close(); })
        .catch(viaImg);
    };
    const num = (i: number) => String(i).padStart(2, '0');

    // The loading queue: pictures come a few at a time, in the order the scroll needs them, so the
    // first screen never shares a slow connection with pictures from further down. Someone who
    // scrolls ahead moves what they are about to see to the front (hurry).
    type Job = { group: string; run: () => Promise<void> };
    let jobs: Job[] = [];
    let running = 0;
    const pump = () => {
      while (alive && running < 6 && jobs.length) {
        running++;
        jobs.shift()!.run().catch(() => {}).finally(() => { running--; pump(); });
      }
    };
    const add = (group: string, src: string, done: (pic: Pic) => void) => { jobs.push({ group, run: () => loadPic(src, done) }); };
    let hurried = '';
    const hurry = (group: string) => {
      if (hurried === group) return;
      hurried = group;
      jobs = [...jobs.filter((j) => j.group === group), ...jobs.filter((j) => j.group !== group)];
    };
    // every 4th frame first, then the ones between: a rough animation is there early and fills in
    const coarse = (n: number) => Array.from({ length: n }, (_, i) => i).filter((i) => i % 4 === 0);
    const fine = (n: number) => Array.from({ length: n }, (_, i) => i).filter((i) => i % 4 !== 0);
    // the loaded frame closest to the wanted one (the wanted one itself if none is in yet)
    const nearest = (list: (Pic | undefined)[], i: number) => {
      for (let d = 0; d < list.length; d++) {
        if (list[i - d]) return i - d;
        if (list[i + d]) return i + d;
      }
      return i;
    };

    // Wojtek's jump
    const frames: (Pic | undefined)[] = new Array(JUMP_FRAMES);
    let drawn = -1;
    const addJump = (i: number) => add('jump', `./images/rider11/f-${num(i)}.webp`, (pic) => { frames[i] = pic; if (i === 0) drawn = -1; });
    const drawFrame = (i: number) => {
      const cv = riderCanvas.current;
      const im = frames[i];
      if (!cv || i === drawn || !im) return;
      const ctx = cv.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(im, META[i].ox, META[i].oy); // frames are cropped to the rider; ox/oy place them on the 1440x2560 stage
      drawn = i;
    };

    // the W and the six mist pictures
    let wPic: Pic | undefined;
    const addW = () => add('w', './images/w-float.webp', (pic) => { wPic = pic; wKey = ''; });
    const mistPics: Record<string, Pic> = {};
    const addMist = (i: number) => add('mist', pic4(`mist-${i}`), (pic) => { mistPics[`mist-${i}`] = pic; });
    const MIST_AR = 900 / 1440; // height / width of a mist picture

    // the powder frames for "Dla kogo?" (phones: half-size copies)
    const powFrames: (Pic | undefined)[] = new Array(POW_FRAMES);
    const addPowder = (i: number) => add('powder', `./images/powder${PHONE ? '-s' : ''}/p-${num(i)}.webp`, (pic) => { powFrames[i] = pic; });
    // Wojtek's boardslide on the last block
    const tapFrames: (Pic | undefined)[] = [];
    const addTap = (i: number) => add('tap', `./images/slide/s-${num(i)}.webp`, (pic) => { tapFrames[i] = pic; });

    // the order everything loads in. A phone starts with the small W (the <img> below) and gets
    // the full picture, for the zoom, once the jump is in
    if (!PHONE) addW();
    coarse(JUMP_FRAMES).forEach(addJump); // starts with frame 0, the first screen's Wojtek
    for (let i = 1; i <= 6; i++) addMist(i);
    jobs.push({ group: 'later', run: async () => { setLater(true); } });
    fine(JUMP_FRAMES).forEach(addJump);
    if (PHONE) addW();
    coarse(POW_FRAMES).forEach(addPowder);
    SLIDE_META.frames.forEach((_, i) => addTap(i));
    fine(POW_FRAMES).forEach(addPowder);
    pump();
    let tapDirty = false;
    type Grain = { x: number; y: number; vx: number; vy: number; r: number; age: number; life: number; front: boolean };
    const dust: Grain[] = [];
    let dustAt: { x: number; y: number; t: number; s: number; vx: number; vy: number; owed: number } | null = null;
    // the top edge of the first line's letters, column by column (with the dot of Ż and the
    // accent of Ć), measured with the layout: top[i] is the page y of the highest ink at x0 + i*dx
    let tapLine = { left: 0, right: 0, fs: 0, x0: 0, dx: 1, top: new Float32Array(0) };
    // the highest point under a board that reaches from x - half to x + half
    const restOn = (x: number, half: number) => {
      const { x0, dx, top } = tapLine;
      const a = Math.max(0, Math.floor((x - half - x0) / dx));
      const b = Math.min(top.length - 1, Math.ceil((x + half - x0) / dx));
      let y = Infinity;
      for (let i = a; i <= b; i++) if (top[i] < y) y = top[i];
      if (y < Infinity) return y;
      // between two words: the board bridges the gap, from the letter before to the letter after
      let l = a; while (l > 0 && !(top[l] < Infinity)) l--;
      let r = b; while (r < top.length - 1 && !(top[r] < Infinity)) r++;
      const yl = top[l] < Infinity ? top[l] : top[r];
      const yr = top[r] < Infinity ? top[r] : top[l];
      return r > l ? mix(yl, yr, ((x - x0) / dx - l) / (r - l)) : yl;
    };
    let cloudsDirty = false; // something is drawn on the cloud canvas
    let powderDirty = false;
    // a canvas the size of the screen (k = canvas pixels per CSS pixel), cleared, ready to draw
    const fresh = (cv: HTMLCanvasElement, vw: number, vh: number, k: number) => {
      const w = Math.round(vw * k);
      const h = Math.round(vh * k);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      const ctx = cv.getContext('2d')!;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.clearRect(0, 0, vw, vh);
      ctx.globalAlpha = 1;
      return ctx;
    };

    // ---- the arrow: a click glides to the next stop (each headline fully on screen, then the
    // booking). After a click the arrow stays, so people who click can go on clicking; it goes
    // back to its old self (gone after the first bit of scroll) once they scroll by themselves.
    const STOPS = [
      // "Dla kogo?" stops before Wojtek bursts through it: the next click plays the burst
      ...BEAT_T.slice(0, -1).map(([a, b, c2, d], i) => (i === POW_BEAT ? Math.max(b, a + (d - a) * 0.12) : (b + c2) / 2)),
      BEAT_T[BEAT_T.length - 1][1],
      1 / HERO_SHARE, // the booking: the end of the page
    ];
    let guided = false;
    let glide = 0; // the running animation frame, 0 when none
    const scrollMax = () => document.documentElement.scrollHeight - window.innerHeight;
    const stopGlide = () => { if (glide) cancelAnimationFrame(glide); glide = 0; };
    const glideTo = (t1: number) => {
      stopGlide();
      const max = scrollMax();
      const y0 = window.scrollY;
      const y1 = Math.min(max, t1 * max * HERO_SHARE);
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { window.scrollTo(0, y1); return; }
      // slow enough to watch what happens on the way (his jump, the powder)
      const dur = clamp(Math.abs(y1 - y0) / Math.max(1, max * HERO_SHARE) * 7.5, 1.4, 5.5) * 1000;
      const start = performance.now();
      const step = (now: number) => {
        const k = clamp((now - start) / dur);
        // a soft ease in and out (sine): its fastest moment is half as fast as the old cubic one,
        // so the jump in the middle of the glide does not flash past
        const e = 0.5 - Math.cos(Math.PI * k) / 2;
        window.scrollTo(0, mix(y0, y1, e));
        glide = k < 1 ? requestAnimationFrame(step) : 0;
      };
      glide = requestAnimationFrame(step);
    };
    const next = () => {
      guided = true;
      const max = scrollMax();
      const now = max > 0 ? window.scrollY / (max * HERO_SHARE) : 0;
      const to = STOPS.find((s2) => s2 > now + 0.01);
      if (to !== undefined) glideTo(to);
    };
    nextRef.current = next;
    // their own scrolling takes over from the arrow
    const own = () => { stopGlide(); guided = false; };
    const ownKey = (e: KeyboardEvent) => {
      if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(e.key) && !(e.target as HTMLElement)?.closest?.('button')) own();
    };
    window.addEventListener('wheel', own, { passive: true });
    window.addEventListener('touchmove', own, { passive: true }); // a swipe, not a tap on the arrow
    window.addEventListener('keydown', ownKey);

    const readScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      target = max > 0 ? clamp(window.scrollY / (max * HERO_SHARE), 0, 1 / HERO_SHARE) : 0;
      if (target > 0.1) setLater(true); // already on the way down: the valley and the dates are next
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
      const W_GROW = 0.945; // the W's size against the layout it was drawn for (5% up, then 10% down); the type keeps its size
      // phone: one column, top to bottom: the headline (big, flush left), the text, then the
      // picture: the W with Wojtek in front of it, on the right. The W gets what is left
      // between the text and the arrow
      const pFs = Math.min(vw * 0.175, vh * 0.078); // the headline's size
      const pHead = Math.max(vh * 0.095, 70); // its top: clear of the button
      const pText = pHead + 2.8 * pFs + vw * 0.02; // (three lines at --lh-head) // the text's top
      const pZone = pText + phoneIntroH + vw * 0.035; // the picture starts here
      const pBase = Math.min(vh * 0.85, vh - 112); // the W's base at the lowest: above the arrow (a phone shows the arrow without the word SCROLL)
      const H = W_GROW * (narrow
        ? Math.min((pBase - pZone) / (W_BASE - W_PEAKS) / W_GROW, (vw * 0.98 * IMG_H) / IMG_W)
        : Math.min((vw * 0.42 * IMG_H) / IMG_W, vh * 0.6)); // the W big, with room around the whole group
      const fitted = fitW(H);
      // if the W was capped, the spare height goes to the two margins equally
      const marginTop = GRID.margin * u + Math.max(0, vh - fitted.rest - H * (W_BASE - W_PEAKS)) / 2;
      const W = (H * IMG_W) / IMG_H;
      const left = (vw - W) / 2; // the W is always in the horizontal middle
      const top = narrow
        ? (pZone + pBase) / 2 - ((W_PEAKS + W_BASE) / 2) * H // in the middle of its room
        : (() => {
            // the group (W, its shadow, the text, the arrow) sits in the middle of the screen
            // with the same white space above and below it
            const group = (SHADOW_AT - W_PEAKS) * H + 2 * GRID.small * u + 3.27 * fitted.ifs + arrowH;
            // + the correction measured from the real layout (text and arrow), see below
            return (vh - group) / 2 - W_PEAKS * H + vOff;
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
        // the W picture alone stands 25px lower on the first screen (its shadow, the text and
        // Wojtek stay put); the offset fades out as the zoom starts
        const dy = (top + ty + WPAD + 25 * (1 - z)) * dpr;
        const k = `${dx.toFixed(1)},${dy.toFixed(1)},${(W * s).toFixed(1)},${cw}`;
        const wsrc = wPic ?? (img.complete && img.naturalWidth ? img : undefined);
        if (k !== wKey && wsrc) {
          const ctx = wcv.getContext('2d')!;
          ctx.clearRect(0, 0, cw, ch);
          ctx.imageSmoothingQuality = W * s * dpr < IMG_W ? 'high' : 'low'; // careful sampling only when shrinking
          ctx.drawImage(wsrc, dx, dy, W * s * dpr, H * s * dpr);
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
      wsh.style.opacity = String(0.7 * (1 - smooth(ramp(p, 0.3, 0.45)))); // 30% lighter than drawn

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
        stage.current!.style.setProperty('--h', `${H / W_GROW / 0.9}px`);
        c.style.setProperty('--h', `${H / W_GROW / 0.9}px`); // the type keeps its size from before the W was made 10% smaller
        const h1 = c.querySelector('h1');
        if (narrow) {
          // phone: headline at the top, flush left, the text right under it (see pFs above)
          if (h1) {
            h1.style.fontSize = `${pFs}px`;
            h1.style.marginLeft = `${vw * 0.07 - c.offsetLeft}px`;
          }
          it.style.fontSize = '';
          c.style.top = `${pHead}px`;
          hint.current!.style.top = '';
          hint.current!.style.bottom = '';
          it.style.top = `${pText}px`;
          if (Math.abs(it.offsetHeight - phoneIntroH) > 1) { phoneIntroH = it.offsetHeight; layKey = ''; } // once more with the real height
        } else {
          // the headline block starts left of the W (a quarter of the W's width out) and runs
          // across its left half; the text sits right under it on the same left edge, and the
          // arrow one small gap below the text
          if (h1) h1.style.fontSize = '';
          if (h1) h1.style.marginLeft = `${Math.max(vw * 0.04, left - W * 0.23) - c.offsetLeft}px`;
          c.style.top = `${top + ((W_PEAKS + W_BASE) / 2) * H - c.offsetHeight / 2}px`;
          // the text is sized so its longest line is as wide as the headline block (never under 16px)
          it.style.fontSize = '';
          if (h1) {
            const was = it.style.width;
            it.style.width = 'max-content';
            it.style.paddingLeft = '0px';
            const natural = it.offsetWidth;
            it.style.width = was;
            const base = parseFloat(getComputedStyle(it).fontSize);
            if (natural > 0) it.style.fontSize = `${Math.max(16, Math.min(22, (base * h1.offsetWidth * 0.8) / natural))}px`;
          }
          const ifsNow = parseFloat(getComputedStyle(it).fontSize);
          const hfs = h1 ? parseFloat(getComputedStyle(h1).fontSize) : ifsNow * 4;
          // the text's first caps sit just below the W's base; the headline stands a short gap
          // above them, so it rests on the lower part of the W and the two read as one block
          const textTop = top + W_BASE * H + GRID.small * u;
          c.style.top = `${textTop - hfs * 0.3 - c.offsetHeight}px`;
          // the text box starts half a line gap and the font's ascent above the caps
          const ilh = parseFloat(getComputedStyle(it).lineHeight) / ifsNow || 1.19;
          it.style.top = `${textTop - ((ilh - 1) / 2 + 0.125) * ifsNow}px`;
          const iLines = Math.max(1, Math.round(it.offsetHeight / (ilh * ifsNow)));
          // SCROLL and the arrow sit at the bottom, on one line with the snow ring (CSS, .hint)
          const hn = hint.current!;
          hn.style.top = '';
          hn.style.bottom = '';
          // the W, headline and text keep the place they had when the arrow still stood under
          // the text (2.5 grid units below it): the group is centred as if it were there.
          // Measure, move, and lay out once more (this settles in one step)
          const groupTop = top + W_PEAKS * H;
          const groupBottom = textTop + ((iLines - 1) * ilh + 0.89) * ifsNow + 2.5 * GRID.small * u + hn.offsetHeight;
          const want = (vh - (groupBottom - groupTop)) / 2;
          if (Math.abs(want - groupTop) > 1) {
            vOff += want - groupTop;
            layKey = '';
          }
        }
        // the text below lines up with the headline's left edge (both boxes are the same width)
        it.style.paddingLeft = h1 ? `${h1.offsetLeft}px` : '';
        lay = {
          cx: c.offsetLeft + c.offsetWidth / 2,
          cy: c.offsetTop + c.offsetHeight / 2,
          ix: intro.current!.offsetLeft + intro.current!.offsetWidth / 2,
          iy: intro.current!.offsetTop + intro.current!.offsetHeight / 2,
        };
        // every headline along the scroll starts at the same height: where the tallest one
        // starts when it stands in the middle of the screen (shorter ones simply end sooner)
        const h2s = beatEls.current.map((el) => el?.firstElementChild as HTMLElement | null);
        const tallest = Math.max(0, ...h2s.map((h2) => h2?.offsetHeight ?? 0));
        beatEls.current.forEach((el) => { if (el) el.style.top = `${vh / 2 - tallest / 2}px`; });
        // where the letters he slides on stand (the block never moves, so once per layout is enough):
        // the last line is drawn once more into a canvas with the same font, and its top edge read
        const tb = TAP_BEAT >= 0 ? beatEls.current[TAP_BEAT] : null;
        const line0 = tb?.querySelector('h2 > span:last-child') as HTMLElement | null; // the last line: "Twoim snowparkiem", flat on top, no dots or accents
        const txt = line0?.firstChild;
        if (line0 && txt && txt.nodeType === Node.TEXT_NODE) {
          const cs = getComputedStyle(line0);
          const fsT = parseFloat(cs.fontSize);
          // only the first line as it is shown (on a phone the title wraps into more lines)
          const rg = document.createRange();
          const full = txt.textContent || '';
          let n = full.length;
          let firstTop = NaN;
          for (let c = 0; c < full.length; c++) {
            rg.setStart(txt, c);
            rg.setEnd(txt, c + 1);
            const r = rg.getBoundingClientRect();
            if (Number.isNaN(firstTop)) firstTop = r.top;
            else if (r.top > firstTop + fsT * 0.5) { n = c; break; }
          }
          const vis = full.slice(0, n).replace(/\s+$/, '');
          rg.setStart(txt, 0);
          rg.setEnd(txt, vis.length);
          const lr = rg.getBoundingClientRect();
          const shown = cs.textTransform === 'uppercase' ? vis.toLocaleUpperCase('pl') : vis;
          const pad = Math.ceil(fsT * 0.3);
          const cv = document.createElement('canvas');
          cv.width = Math.ceil(lr.width + pad * 2);
          cv.height = Math.ceil(fsT * 1.6);
          const g = cv.getContext('2d', { willReadFrequently: true })!;
          g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
          const ls = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
          if ('letterSpacing' in g) (g as unknown as { letterSpacing: string }).letterSpacing = ls;
          const m = g.measureText(shown);
          const base = Math.ceil(fsT * 1.25);
          g.fillText(shown, pad, base);
          const px = g.getImageData(0, 0, cv.width, cv.height).data;
          const k = m.width > 0 ? lr.width / m.width : 1; // the page's own word widths
          const pageBase = lr.top + m.fontBoundingBoxAscent; // the text box starts at the font's ascent above the baseline
          const top = new Float32Array(cv.width).fill(Infinity);
          for (let xx = 0; xx < cv.width; xx++) {
            for (let yy = 0; yy < cv.height; yy++) {
              if (px[(yy * cv.width + xx) * 4 + 3] > 110) { top[xx] = pageBase - (base - yy); break; }
            }
          }
          tapLine = { left: lr.left, right: lr.right, fs: fsT, x0: lr.left - pad * k, dx: k, top };
        }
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
      {
        // the arrow: gone after the first bit of scroll, unless they are clicking their way
        // through; it leaves for good at the booking
        const atEnd = t > STOPS[STOPS.length - 1] - 0.02;
        const show = atEnd ? 0 : guided ? (glide ? 0.35 : 1) : 1 - smooth(ramp(p, 0, 0.06));
        const hn = hint.current!;
        hn.style.opacity = String(show);
        hn.classList.toggle('is-off', show < 0.2);
        // past the cover the arrow sits at the foot of the screen, clear of the headlines' text
        hn.classList.toggle('is-low', guided && p > COPY_OFF * 0.6);
      }

      // ---- text blocks along the scroll
      // the blocks are centred, so a long one can reach down to the word SCROLL above the arrow
      // (also centred): while it does, the word steps aside and the arrow alone points on
      const labelTop = hintLabel.current ? hintLabel.current.getBoundingClientRect().top : Infinity;
      let underLabel = false;
      BEAT_T.forEach(([a, b, c2, d], i) => {
        const el = beatEls.current[i];
        if (!el) return;
        if (p > a && p < d && el.getBoundingClientRect().bottom > labelTop - 14) underLabel = true;
        const tin = smooth(ramp(p, a, b));
        const tout = smooth(ramp(p, c2, d));
        // the last block leaves when the booking panel comes in
        const o = tin * (1 - tout) * (i === BEAT_T.length - 1 ? 1 - smooth(ramp(bk, 0.55, 0.75)) : 1);
        if (i === POW_BEAT && !reduce) {
          // this one does not fade out: it bursts into snow as Wojtek rides through it
          const tb = smooth(ramp((p - a) / (d - a), POW_T.burst[0], POW_T.burst[1]));
          const ob = tin * (1 - tb);
          el.style.opacity = String(ob);
          el.style.visibility = ob < 0.01 ? 'hidden' : 'visible';
          el.style.transform = `scale(${1 + tb * tb * 0.9})`;
          el.style.filter = tb > 0.001 ? `blur(${tb * 18}px)` : '';
          return;
        }
        el.style.opacity = String(o);
        el.style.visibility = o < 0.01 ? 'hidden' : 'visible';
        // every block sits at the same height (see .beat in styles.css) and never moves:
        // it only fades in and out
      });
      hint.current!.classList.toggle('no-label', underLabel);
      const bo = smooth(ramp(bk, 0.62, 1));
      const be = bookingEl.current!;
      be.style.opacity = String(bo);
      be.style.visibility = bo < 0.01 ? 'hidden' : 'visible';
      be.style.pointerEvents = bo > 0.6 ? 'auto' : 'none';
      bookNow.current?.classList.toggle('is-off', bo > 0.3); // the calendar is in view: no need for the shortcut
      be.style.transform = `translate3d(0, ${reduce ? 0 : (1 - bo) * 40}px, 0)`;

      // ---- ground: snow white -> mist
      // (a layer of the mist colour fades in over the white page: changing the page's own
      // background would repaint the whole screen on every frame)
      ground.current!.style.opacity = String(smooth(ramp(p, 0.3, 0.6)));

      // ---- clouds flying past
      {
        const now = performance.now() / 1000;
        let ctx: CanvasRenderingContext2D | null = null;
        CLOUDS.forEach((cl, i) => {
          const u = ramp(p, cl.start, cl.start + 0.17);
          const pic = mistPics[cl.img];
          if (u <= 0 || u >= 1 || !pic) return;
          if (!ctx) ctx = fresh(fxClouds.current!, vw, vh, 1); // soft vapour: one canvas pixel per CSS pixel is plenty
          const sc = 0.8 + u * u * 4.2; // vapour swells as it comes at us
          const spread = easeIn(u) * vw * 0.9;
          // each bank also drifts gently on its own, at its own pace
          const drift = reduce || stillRef.current ? 0 : Math.sin((now / (19 + (i % 3) * 7)) * Math.PI + i * 1.7);
          const x = vw / 2 + cl.x * vw * (0.4 + u) + cl.dir[0] * spread + u * vw * 0.3 + drift * vw * 0.018; // pushed by the wind
          const y = vh * 0.5 + cl.y * vh * (0.4 + u) + cl.dir[1] * spread * 0.6 - drift * vh * 0.006;
          const w = cl.w * Math.max(vw, 760) * 0.6 * sc * (1.025 + 0.025 * drift); // on a phone they keep a cloud's size
          ctx.globalAlpha = Math.min(1, Math.sin(Math.PI * u) ** 0.6 * 1.15);
          ctx.drawImage(pic, x - w / 2, y - (w * MIST_AR) / 2, w, w * MIST_AR);
        });
        if (ctx) cloudsDirty = true;
        else if (cloudsDirty) { fresh(fxClouds.current!, vw, vh, 1); cloudsDirty = false; }
      }
      // ---- "Dla kogo?": Wojtek through the powder, the burst and the whiteout
      let powWhite = 0;
      let powSnow = 0;
      if (POW_BEAT >= 0 && fxPowder.current) {
        const [pa, , , pd] = BEAT_T[POW_BEAT];
        const t = (p - pa) / (pd - pa); // 0..1 along the block, past 1 while the next one arrives
        const u = ramp(t, POW_T.ride[0], POW_T.ride[1]);
        const white = smooth(ramp(t, POW_T.white[0], POW_T.white[1])) * (1 - smooth(ramp(t, 1.04, 1.04 + POW_T.clear)));
        const on = !reduce && t > 0 && t < 1.04 + POW_T.clear;
        if (!on) {
          if (powderDirty) { fresh(fxPowder.current, vw, vh, 1); powderDirty = false; }
        } else {
          hurry('powder');
          powderDirty = true;
          // everything of this moment is drawn into one canvas, back to front
          const ctx = fresh(fxPowder.current, vw, vh, Math.min(window.devicePixelRatio || 1, 1.5));
          const ph = Math.min(vh * 1.3, (vw * 1.7) / POW_ASPECT);
          const pwid = ph * POW_ASPECT;
          // the cloud is thick before he shows, opens as he rides out of it, and stays as haze
          const veil = smooth(ramp(t, 0.02, POW_T.ride[0] - 0.06)) * (1 - 0.45 * smooth(ramp(u, 0.02, 0.3))) * (1 - smooth(ramp(t, POW_T.white[1], 1.04 + POW_T.clear)));
          const drawVeil = (k: number) => {
            const v = POW_VEIL[k];
            const pic = mistPics[v.img];
            if (!pic || veil <= 0.003) return;
            const w = v.w * Math.max(vw, 760);
            ctx.globalAlpha = Math.min(1, veil * (k === 0 ? 1 : 1.15));
            ctx.drawImage(pic, vw / 2 + v.x * ph - w / 2, vh / 2 + v.y * ph - (w * MIST_AR) / 2, w, w * MIST_AR);
          };
          drawVeil(0); // the cloud behind him
          // banks of snow-mist burst out of the headline and swell over the whole screen
          const b = ramp(t, POW_T.burst[0], 1.04 + POW_T.clear);
          POW_BURST.forEach((bk2, k) => {
            const pic = mistPics[bk2.img];
            const bu = clamp(b * 1.6 - k * 0.05);
            if (!pic || bu <= 0) return;
            const w = bk2.w * Math.max(vw, 760) * 0.55 * (0.35 + easeOut(bu) * 3.4);
            const far = easeOut(bu) * Math.max(vw, vh) * 0.42;
            ctx.globalAlpha = Math.min(1, Math.sin(Math.PI * Math.min(1, bu * 1.02)) ** 0.5 * 1.2);
            ctx.drawImage(pic, vw / 2 + bk2.dir[0] * far - w / 2, vh / 2 + bk2.dir[1] * far * 0.7 - (w * MIST_AR) / 2, w, w * MIST_AR);
          });
          // Wojtek: the frame's anchor on the middle of the screen, growing a little as he comes
          // at us. He is never see-through: he is simply there, inside the cloud, until the
          // whiteout takes him
          const fi = nearest(powFrames, Math.min(POW_FRAMES - 1, Math.floor(u * POW_FRAMES)));
          const fr = powFrames[fi];
          const ro = (t > POW_T.ride[0] - 0.06 ? 1 : 0) * (1 - smooth(ramp(t, POW_T.white[0] + 0.06, POW_T.white[1])));
          if (fr && ro > 0.003) {
            const S = 0.9 + 0.25 * u + smooth(ramp(t, POW_T.white[0], 1)) * 0.5;
            const k = (pwid * S) / POW_META.w; // screen pixels per frame pixel
            const [fx, fy, fw, fh] = POW_META.frames[fi];
            const ox = vw / 2 - POW_ANCHOR.x * pwid * S + fx * k;
            const oy = vh / 2 - POW_ANCHOR.y * ph * S + fy * k;
            // our own mist behind his snow, so the footage sits in the site's weather
            const halo = (img: string, cx: number, cy: number, w: number, al: number) => {
              const pic = mistPics[img];
              if (!pic) return;
              ctx.globalAlpha = Math.min(1, al * ro);
              ctx.drawImage(pic, ox + cx * fw * k - (w * fw * k) / 2, oy + cy * fh * k - (w * fw * k * MIST_AR) / 2, w * fw * k, w * fw * k * MIST_AR);
            };
            halo('mist-3', 0.42, 0.5, 2.3, 0.8);
            halo('mist-5', 0.7, 0.62, 1.9, 0.6);
            ctx.globalAlpha = ro;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(fr, ox, oy, fw * k, fh * k);
            // and mist over its edges: low across the bottom, and at the side the video ends on
            halo('mist-1', 0.45, 1.0, 2.0, 0.85);
            halo('mist-6', 1.02, 0.6, 1.5, 0.7);
            halo('mist-2', -0.05, 0.75, 1.4, 0.5);
          }
          for (let k = 1; k < POW_VEIL.length; k++) drawVeil(k); // mist in front of him
          ctx.globalAlpha = 1;
        }
        powWhite = reduce ? 0 : white;
        // snow thickens as soon as he is on his way, and storms at the burst
        powSnow = reduce ? 0 : (0.35 * smooth(ramp(t, POW_T.ride[0] - 0.1, POW_T.ride[0] + 0.1)) + 0.65 * smooth(ramp(t, POW_T.burst[0] - 0.1, POW_T.white[1]))) * (1 - smooth(ramp(t, 1.04, 1.04 + POW_T.clear)));
      }
      mist.current!.style.opacity = String(Math.min(1, Math.max(bell(p, 0.605, 0.05) * 1.15, powWhite * 1.05)));

      // ---- "Każdy stok...": Wojtek boardslides along the letters
      if (TAP_BEAT >= 0 && fxTap.current && tapLine.fs > 0) {
        const s = ramp(t, TAP_T[0], TAP_T[1]);
        const on = !reduce && t > TAP_T[0] - 0.01 && s < 1;
        if (t > TAP_T[0] - 0.08) hurry('tap');
        // the frame for this moment: the ollie while he flies in, the slide along the line,
        // the last frame as he drops off (or the nearest one that has arrived)
        const SM = SLIDE_META;
        const last = SM.frames.length - 1;
        let fi = s < TAP_S[0]
          ? Math.min(SM.land, Math.floor((s / TAP_S[0]) * (SM.land + 1)))
          : Math.min(last, SM.land + Math.round(ramp(s, TAP_S[0], TAP_S[1]) * (last - SM.land)));
        for (let d = 1; !tapFrames[fi] && d <= last; d++) {
          if (tapFrames[fi - d]) fi -= d;
          else if (tapFrames[fi + d]) fi += d;
        }
        const pic = tapFrames[fi];
        if (!on || !pic) {
          if (tapDirty) { fresh(fxTap.current, vw, vh, 1); tapDirty = false; }
          dust.length = 0;
          dustAt = null;
        } else {
          tapDirty = true;
          const ctx = fresh(fxTap.current, vw, vh, Math.min(window.devicePixelRatio || 1, 2));
          const { left: L0, right: L1, fs, top } = tapLine;
          let inkTop = Infinity;
          for (let i = 0; i < top.length; i++) if (top[i] < inkTop) inkTop = top[i];
          const M = SM.frames[fi];
          // his size: as tall as fits between the top of the screen and the line he rides
          const H = (vw < 700 ? TAP_SIZE.phone : TAP_SIZE.wide) * Math.max(fs * 1.3, Math.min(fs * 2.6, (inkTop - vh * 0.035) * 1.02, vw * 0.7));
          const K = H / SM.height; // screen px per picture px
          const half = H * 0.17; // the part of his board that rests on the letters
          const sx0 = L0 + half * 0.6;
          const sx1 = L1 - half * 0.6;
          // where the board rests: the highest letter under it (an average of a few points along
          // it, so that it bridges the gap between the two words instead of dipping into it)
          const rest = (x: number) => (restOn(x - half * 0.5, half * 0.5) + restOn(x, half * 0.5) * 2 + restOn(x + half * 0.5, half * 0.5)) / 4;
          let x: number;
          let y: number;
          let tilt = 0;
          if (s < TAP_S[0]) {
            // ollie in from beyond the left edge, down onto the first letter
            const v = easeOut(s / TAP_S[0]);
            x = mix(-M.w * K * 0.6, sx0, v);
            y = rest(sx0) - fs * 0.45 * Math.sin(Math.PI * 0.5 * (1 + v)) * (1 - v) - fs * 0.1 * (1 - v); // a low ollie: he comes in just over half a letter above the line
          } else if (s < TAP_S[1]) {
            x = mix(sx0, sx1, (s - TAP_S[0]) / (TAP_S[1] - TAP_S[0]));
            y = rest(x);
            tilt = Math.atan2(rest(x + half) - rest(x - half), half * 2) * 0.5; // he leans with the letters a little
          } else {
            // off the end: on along the line a little, then falling out of the screen
            const v = (s - TAP_S[1]) / (1 - TAP_S[1]);
            x = mix(sx1, vw + M.w * K * 0.6, v);
            y = rest(sx1) + (vh - rest(sx1) + M.h * K * 0.2) * v * v;
            tilt = 0.25 * v;
          }
          // ---- the snow dust (see DUST)
          const nowS = performance.now() / 1000;
          const dt = dustAt ? Math.min(0.05, Math.max(0, nowS - dustAt.t)) : 0;
          // his speed over the page, smoothed (the scroll comes in steps)
          let rvx = 0;
          let rvy = 0;
          if (dustAt && dt > 0) {
            const kq = Math.min(1, dt * 12);
            rvx = dustAt.vx + ((x - dustAt.x) / dt - dustAt.vx) * kq;
            rvy = dustAt.vy + ((y - dustAt.y) / dt - dustAt.vy) * kq;
          }
          const onRail = s >= TAP_S[0] && s < TAP_S[1];
          const rnd = (a: number, b: number) => a + Math.random() * (b - a);
          const born = (pvx: number, pvy: number) => {
            if (dust.length >= DUST.max) dust.shift();
            // from where the board touches the letters, under his feet and a little ahead
            dust.push({ x: x + rnd(-0.1, 0.2) * H, y: y + rnd(-0.015, 0.02) * H, vx: pvx, vy: pvy, r: Math.max(1.1, rnd(DUST.size[0], DUST.size[1]) * H),
              age: 0, life: rnd(DUST.life[0], DUST.life[1]), front: Math.random() < 0.6 });
          };
          if (!stillRef.current && dustAt && dt > 0) {
            const fwd = Math.max(0, rvx);
            // he lands: the knock shakes a handful off the base, forward and to the sides
            if (dustAt.s < TAP_S[0] && onRail) {
              for (let k = 0; k < DUST.land; k++) born(fwd * rnd(0.6, 1.1) + rnd(-0.5, 0.7) * H, rnd(-0.55, 0.1) * H);
            }
            // he slides: the rail scrapes the base, less and less
            if (onRail && x > dustAt.x) {
              const left = Math.exp(-(x - sx0) / (DUST.clean * H));
              let owed = dustAt.owed + ((x - dustAt.x) / H) * DUST.rate * left;
              for (; owed >= 1; owed--) {
                born(fwd * rnd(DUST.carry[0], DUST.carry[1]) + rnd(-0.4, 1) * DUST.fan[0] * H, rnd(-1, 0.35) * DUST.fan[1] * H);
              }
              dustAt.owed = owed;
            }
            const br = Math.exp(-DUST.drag * dt);
            for (let k = dust.length - 1; k >= 0; k--) {
              const q = dust[k];
              q.age += dt;
              if (q.age >= q.life) { dust.splice(k, 1); continue; }
              q.vx *= br;
              q.vy = q.vy * br + DUST.g * H * dt;
              q.x += q.vx * dt;
              q.y += q.vy * dt;
            }
          }
          dustAt = { x, y, t: nowS, s, vx: rvx, vy: rvy, owed: dustAt ? dustAt.owed : 0 };
          const drawDust = (front: boolean) => {
            ctx.save();
            ctx.strokeStyle = '#fff';
            ctx.lineCap = 'round';
            for (const q of dust) {
              if (q.front !== front) continue;
              const u = q.age / q.life;
              ctx.globalAlpha = DUST.alpha * (1 - u * u);
              ctx.lineWidth = q.r * (1 - 0.4 * u);
              ctx.beginPath();
              ctx.moveTo(q.x - q.vx * DUST.blur, q.y - q.vy * DUST.blur);
              ctx.lineTo(q.x + 0.01, q.y);
              ctx.stroke();
            }
            ctx.restore();
          };
          drawDust(false);
          ctx.save();
          ctx.translate(x, y + H * 0.006); // the board presses into the letters a hair, no gap
          ctx.rotate(tilt); // (the frames themselves are already turned so that his board lies flat)
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(pic, -M.cx * K, -M.cy * K, M.w * K, M.h * K);
          ctx.restore();
          drawDust(true);
        }
      }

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
        const want = Math.min(JUMP_FRAMES - 1, Math.round(j * (JUMP_FRAMES - 1)));
        const fi = nearest(frames, want); // the same one, once all frames are in
        drawFrame(fi);
        const m = META[fi];
        // he gets smaller as we zoom in: riding away from us into the W
        // frame 0 is the portrait at full size; the riding frames start smaller (SECOND_SCALE)
        const shrink = fi === 0 ? (narrow ? 0.9 : FIRST_WIDE.size) : mix(SECOND_SCALE, 0.64, smooth(clamp((fi - 1) / (APEX + 1))));
        const Lh = vh * (narrow ? 1.72 : 2.05 * RIDER_WIDE) * shrink;
        const Lw = Lh * (9 / 16);
        // where his body should sit on screen: in front of the middle of the W while he rides in,
        // the middle of the W at the top of the jump, then a little left as he drops
        // phone: he drifts to the middle as he rides in; wide screens: he rides on the white
        // snow right of the W and moves to its middle only from just before the takeoff
        const ja = narrow ? clamp(fi / APEX) : clamp((fi - TAKEOFF + 4) / (APEX - TAKEOFF + 4));
        const sx = mix(narrow ? 0.53 : RIDE_X, 0.5, smooth(ja)) - (fi > APEX ? (fi - APEX) * 0.006 : 0);
        const cxBlend = mix(CX_AVG, m.cx, 0.35); // keep a bit of the footage's own sway
        // at rest he stands 100px to the right; the offset eases out as he heads for the jump
        // (- 60: at rest he stands 60px further left; the offset eases out with the rest as he sets off)
        const left = sx * vw - cxBlend * Lw + (Math.min(100, vw * 0.1) - 60) * (1 - smooth(ja)) + (fi === 0 && !narrow ? Math.min(FIRST_WIDE.right, vw * 0.155) : 0)
          + (narrow ? vw * 0.2 * (1 - smooth(ja)) : 0); // phone: at rest he stands right of the middle, clear of the arrow
        // vertical: his board rides along a ground line in the foreground (the footage
        // camera tilts, so we pin the board); in the air the clip's own rise plus a
        // bigger arc carries him clear over the W
        // wide screens: standing and riding, his board is on the white snow below the W
        // (the same line for both, so nothing jumps when he sets off)
        const groundY = narrow ? vh * 0.885 : top + W_BASE * H + H * FIRST_WIDE.ground;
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
          // wide screens: high enough that at the top his board is above the W's peaks
          // ...but never so high that his head leaves the top of the screen
          const LhApex = vh * 2.05 * RIDER_WIDE * mix(SECOND_SCALE, 0.64, smooth(clamp((APEX - 1) / (APEX + 1))));
          const apexBoard = Math.max(top + W_PEAKS * H - vh * JUMP_CLEAR, vh * 0.04 + (META[APEX].by - META[APEX].top) * LhApex);
          const clearW = groundY - apexBoard + APEX_RISE * Lh;
          extra = Math.sin(Math.PI * air) * (narrow ? vh * 0.36 : clearW);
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
        rider.style.zIndex = want > APEX ? '1' : '3'; // from the frame after the top his board is already behind the peak
        // gone while he is still hidden behind the peaks
        rider.style.opacity = String(1 - smooth(clamp((want - (APEX + 4)) / 4)));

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
    if (!reduce && snowCanvas.current) { snow = startSnow(snowCanvas.current); snow.setStill(stillRef.current); snowRef.current = snow; }
    window.addEventListener('scroll', readScroll, { passive: true });
    window.addEventListener('resize', readScroll);
    window.addEventListener('pointermove', onMove, { passive: true });
    raf = requestAnimationFrame(frame);
    return () => {
      stopGlide();
      window.removeEventListener('wheel', own);
      window.removeEventListener('touchmove', own);
      window.removeEventListener('keydown', ownKey);
      cancelAnimationFrame(raf);
      alive = false;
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
            href={later ? t.src : undefined}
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
      {/* "ink": the soft, printed edge of every Schabo headline (styles.css, .ink-type).
          The letters are blurred a little and their edge sharpened again, which rounds the
          corners like ink on paper; a faint wobble keeps the outline from looking digital.
          It keeps the text's own colour. */}
      <svg className="ink-defs" width="0" height="0" aria-hidden="true" focusable="false">
        <filter id="ink" x="-3%" y="-3%" width="106%" height="106%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="1.4" result="soft" />
          <feComponentTransfer in="soft" result="round">
            <feFuncA type="table" tableValues="0 0.1 0.68 1 1" />
          </feComponentTransfer>
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="1" seed="7" result="grain" />
          <feDisplacementMap in="round" in2="grain" scale="1.5" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        {/* the same edge for smaller type. A blur in pixels eats more of a small letter than of a big
            one, so the smaller the type, the smaller the blur and the wobble: scaled from the headline
            (about 80px) to 46px (ink-l), 36px (ink-m) and 26px (ink-s), so every size looks the same */}
        {([['ink-l', 46], ['ink-m', 36], ['ink-s', 26]] as const).map(([id, px]) => (
          <filter key={id} id={id} x="-3%" y="-3%" width="106%" height="106%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation={(1.4 * px) / 80} result="soft" />
            <feComponentTransfer in="soft" result="round">
              <feFuncA type="table" tableValues="0 0.1 0.68 1 1" />
            </feComponentTransfer>
            <feTurbulence type="fractalNoise" baseFrequency={(0.04 * 80) / px} numOctaves="1" seed="7" result="grain" />
            <feDisplacementMap in="round" in2="grain" scale={(1.5 * px) / 80} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        ))}
      </svg>
      <div className="stage" ref={stage}>
        <div className="ground" ref={ground} style={{ background: `rgb(${MIST.join(',')})` }} />
        <div className="world" ref={world} aria-hidden="true">
          <div className="sky" />
          <div className="layer layer--peaks" ref={(el) => { layerEls.current.peaks = el; }}>
            <img src={later ? pic4('peaks') : undefined} alt="" />
            <div className="haze" />
          </div>
          <div className="banks banks--high">
            {BANKS.slice(0, 3).map((b, i) => (
              <img key={i} src={later ? pic4(b.img) : undefined} alt=""
                style={{ top: `${b.top}%`, width: `${b.w}vw`, opacity: b.op, animationDuration: `${b.dur}s`, animationDelay: `${b.delay}s` }} />
            ))}
          </div>
          {treeLayer('far', scene.farPath, 'url(#g)', scene.farTrees)}
          {treeLayer('mid', scene.midPath, 'url(#gm)', scene.midTrees)}
          <div className="banks banks--low">
            {BANKS.slice(3).map((b, i) => (
              <img key={i} src={later ? pic4(b.img) : undefined} alt=""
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
            <span>{t('Więcej trików. ', 'More tricks. ')}</span>
            <span>{t('Więcej stylu. ', 'More style. ')}</span>
            <span>{t('Więcej funu', 'More fun')}</span>
          </h1>
        </div>
        <p className="intro" ref={intro}>
          {t(<>Odkryj nowy wymiar snowboardu<br />
          podczas indywidualnego treningu<br />
          z&nbsp;<strong>Wojtkiem Pawlusiakiem</strong></>,
          <>Discover a new side of snowboarding<br />
          in a one-on-one session<br />
          with&nbsp;<strong>Wojtek Pawlusiak</strong></>)}
        </p>

        <div className="w-shadow" ref={wShadow} aria-hidden="true"><i /><b /></div>

        {/* the W picture is only the source; it is drawn into the canvas (see the scroll loop) */}
        <img ref={wImg} className="w-src" src={pic4('w-float')} alt="" width={IMG_W} height={IMG_H} fetchPriority="high" />
        <canvas ref={wCanvas} className="w" role="img" aria-label={t('Góry w kształcie litery W', 'Mountains in the shape of the letter W')} />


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

        {/* the clouds we fly through, drawn in App's scroll loop */}
        <canvas className="fx fx--clouds" ref={fxClouds} aria-hidden="true" />
        <div className="mist" ref={mist} />
        {/* "Dla kogo?": Wojtek in the powder, the cloud he comes out of, the bursting banks */}
        <canvas className="fx fx--powder" ref={fxPowder} aria-hidden="true" />
        <canvas className="fx fx--tap" ref={fxTap} aria-hidden="true" />
        <canvas className="snow" ref={snowCanvas} aria-hidden="true" />
        {/* top right, where people look for both: the language and the one action of the page.
            The switch sits first and stays when "Zarezerwuj" hides over the calendar. */}
        <div className="corner">
          <div className="lang" role="group" aria-label="Język / Language">
            {(['pl', 'en'] as const).map((l) => (
              <button key={l} type="button" lang={l} aria-pressed={LANG === l} onClick={() => setLang(l)}>{l.toUpperCase()}</button>
            ))}
          </div>
          <a className="book-now" ref={bookNow} href="#rezerwacja" onClick={toBooking}>
            {t('Zarezerwuj', 'Book')}
            <svg viewBox="0 0 40 24" aria-hidden="true"><path d="M0 12h37M27 2l10 10-10 10" /></svg>
          </a>
        </div>
        {!calmOS && (
          // SNOW OFF / SNOW ON: the words run round a slowly turning circle, a snowflake in the middle
          <button type="button" className="snow-toggle" ref={stillBtn} aria-pressed={still} onClick={() => setStill((v) => !v)}
            aria-label={still ? t('Włącz padający śnieg', 'Start the falling snow') : t('Zatrzymaj padający śnieg', 'Stop the falling snow')}>
            <svg className="snow-toggle__ring" viewBox="0 0 100 100" aria-hidden="true">
              <defs><path id="snow-ring" d="M50 50m-31.45 0a31.45 31.45 0 1 1 62.9 0a31.45 31.45 0 1 1-62.9 0" /></defs>
              {/* the label style at its true 12px (see .snow-toggle__ring text). The circle is as long
                  as "SNOW OFF · SNOW OFF · " set normally (197.6), so that text keeps the label's own
                  spacing; the shorter "SNOW ON" opens up only a hair to close the circle */}
              <text><textPath href="#snow-ring" textLength="197.6" lengthAdjust="spacing">
                {still ? 'SNOW ON · SNOW ON · ' : 'SNOW OFF · SNOW OFF · '}
              </textPath></text>
            </svg>
            <svg className="snow-toggle__icon" viewBox="-12 -12 24 24" aria-hidden="true">
              {/* a six-armed crystal: one arm (stem, two pairs of branches, a small diamond tip) turned six times */}
              {[0, 60, 120, 180, 240, 300].map((r) => (
                <g key={r} transform={`rotate(${r})`}>
                  <path d="M0-2.2V-9.4M0-4.6l-2.4-2.1M0-4.6l2.4-2.1M0-7.1l-1.6-1.4M0-7.1l1.6-1.4" />
                  <path className="snow-toggle__tip" d="M0-9.4l.75.95-.75.95-.75-.95z" />
                </g>
              ))}
              <path className="snow-toggle__core" d="M0-2.2l1.9 1.1v2.2L0 2.2l-1.9-1.1v-2.2z" />
              {still && <path className="snow-toggle__slash" d="M-9-9 9 9" />}
            </svg>
          </button>
        )}
        <div className="booking" ref={bookingEl} id="rezerwacja">
          <Booking ready={later} photo={pic4('wojtek-board')} />
        </div>
        <p className="hint" ref={hint}>
          {/* the arrow from Eva's sketch, in the headline colour; a click glides to the next headline */}
          <button type="button" className="hint__btn" aria-label={t('Dalej', 'Next')} onClick={() => nextRef.current()}>
            <span className="hint__label" ref={hintLabel} aria-hidden="true">Scroll</span>
            <svg className="arrow" viewBox="0 0 412 466" fill="none" stroke="currentColor" strokeWidth="16" strokeLinejoin="miter" strokeMiterlimit="10" aria-hidden="true">
              <path d="M206 0V452" />
              <path d="M6 252l200 200 200-200" />
            </svg>
          </button>
        </p>
      </div>
      <div className="scroll-track" />
    </>
  );
}
