import { useEffect, useMemo, useRef } from 'react';
import type React from 'react';
import { hillFn, hillPath, scatter, type Tree } from './pines';
import { startSnow } from './snow';
import JUMP_META from './rider8-meta.json';
import { BOOKING_URL, COPY, LANG } from './copy';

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

  Text layer (words live in copy.ts, timings in BEATS below):
    0.00 – 0.26  headline, one line of intro and the booking button
    0.14 – 0.28  beat 1, beside the W (under it on a phone)
    0.50 – 0.69  beat 2, in the whiteout
    0.72 – 0.90  beat 3, in the valley
    0.93 – 1.00  "pick a date" and the booking button
  A small booking button stays in the corner between the headline and the end.
*/

const JUMP = [0.0, 0.42];
// text beats: fade in from a to b, stay, fade out from c to d (the last one stays)
const BEATS = [
  [0.14, 0.19, 0.24, 0.28],
  [0.5, 0.56, 0.64, 0.69],
  [0.72, 0.78, 0.86, 0.9],
  [0.93, 0.98, 2, 3],
];
const T = COPY[LANG];
const JUMP_FRAMES = 60;
// per frame, in fractions of the clip frame: board contact (bx, by), head (top),
// body centre (cx) and whether he is on the snow (g)
type FrameMeta = { ox: number; oy: number; sx: number; sw: number; bx: number; by: number; top: number; cx: number; g: number };
const META = JUMP_META as FrameMeta[];
const TAKEOFF = META.findIndex((m, i) => i > 5 && !m.g); // first airborne frame
const APEX = META.reduce((best, m, i) => (m.top < META[best].top ? i : best), 0);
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

const GROUND = [238, 239, 246]; // #EEEFF6, the site's snow colour
const MIST = [228, 233, 242];

const CLOUDS = [
  { img: 'puff-1', x: -0.32, y: 0.12, w: 0.9, start: 0.34, dir: [-1, 0.2] },
  { img: 'scud-1', x: 0.3, y: 0.18, w: 0.8, start: 0.38, dir: [1, 0.3] },
  { img: 'puff-2', x: 0.0, y: 0.3, w: 1.1, start: 0.42, dir: [0, 1] },
  { img: 'scud-2', x: 0.22, y: -0.15, w: 0.7, start: 0.45, dir: [0.8, -0.6] },
  { img: 'puff-3', x: -0.25, y: -0.1, w: 0.75, start: 0.48, dir: [-0.9, -0.4] },
  { img: 'scud-3', x: 0.05, y: 0.05, w: 1.3, start: 0.51, dir: [0.1, 0.2] },
  { img: 'puff-1', x: -0.1, y: 0.2, w: 1.2, start: 0.54, dir: [-0.3, 0.6] },
];

// cloud banks that drift across the valley with the wind (continuous, not scroll)
const BANKS = [
  { img: 'puff-2', top: 18, w: 70, dur: 70, delay: -10, op: 0.75 },
  { img: 'scud-1', top: 30, w: 90, dur: 95, delay: -60, op: 0.6 },
  { img: 'puff-3', top: 8, w: 60, dur: 80, delay: -35, op: 0.55 },
  { img: 'scud-2', top: 50, w: 120, dur: 45, delay: -20, op: 0.9 },
  { img: 'scud-3', top: 58, w: 100, dur: 34, delay: -5, op: 0.85 },
];

// small torn clouds racing past on the wind while we fly through the cloud
const GUSTS = [
  { img: 'scud-1', top: 12, w: 80, dur: 3.2, delay: -0.4, op: 0.9 },
  { img: 'scud-2', top: 30, w: 110, dur: 2.6, delay: -1.6, op: 0.8 },
  { img: 'scud-3', top: 46, w: 90, dur: 3.6, delay: -2.2, op: 0.95 },
  { img: 'puff-2', top: 58, w: 120, dur: 4.2, delay: -0.9, op: 0.7 },
  { img: 'scud-1', top: 70, w: 100, dur: 2.9, delay: -2.8, op: 0.85 },
  { img: 'scud-2', top: 84, w: 130, dur: 3.4, delay: -1.1, op: 0.8 },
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
  const copy = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLParagraphElement>(null);
  const cloudEls = useRef<(HTMLImageElement | null)[]>([]);
  const mist = useRef<HTMLDivElement>(null);
  const gusts = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const layerEls = useRef<Record<string, HTMLDivElement | null>>({});
  const snowCanvas = useRef<HTMLCanvasElement>(null);
  const riderEl = useRef<HTMLDivElement>(null);
  const riderCanvas = useRef<HTMLCanvasElement>(null);
  const shadowEl = useRef<HTMLDivElement>(null);
  const beatEls = useRef<(HTMLElement | null)[]>([]);
  const pill = useRef<HTMLAnchorElement>(null);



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
    let snow: ReturnType<typeof startSnow> | null = null;

    // preload the jump frames; draw the current one onto a canvas (no decode hitches)
    const frames: HTMLImageElement[] = [];
    for (let i = 0; i < JUMP_FRAMES; i++) {
      const im = new Image();
      im.src = `./images/rider8/f-${String(i).padStart(2, '0')}.webp`;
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

    const readScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      target = max > 0 ? clamp(window.scrollY / max) : 0;
    };
    const onMove = (e: PointerEvent) => {
      mx = (e.clientX / window.innerWidth) * 2 - 1;
      my = (e.clientY / window.innerHeight) * 2 - 1;
    };

    const render = (p: number) => {
      const raw = p;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const narrow = vw < 700;

      // ---- the W: smaller, centred a little below the middle (headline above)
      const H = Math.min(vh * (narrow ? 0.5 : 0.6), (vw * (narrow ? 0.86 : 0.56) * IMG_H) / IMG_W);
      const W = (H * IMG_W) / IMG_H;
      const left = (vw - W) / 2;
      const top = vh * (narrow ? 0.6 : 0.62) - H / 2;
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
      const img = wImg.current!;
      img.style.width = `${W}px`;
      img.style.height = `${H}px`;
      img.style.left = `${left}px`;
      img.style.top = `${top}px`;
      img.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${s})`;
      img.style.opacity = String(1 - smooth(ramp(p, 0.5, 0.64)));
      img.style.filter = p > 0.4 ? `blur(${(ramp(p, 0.42, 0.62) * 2).toFixed(2)}px)` : 'none';

      // ---- headline lives in the same plane: it grows with the zoom and flies off
      const c = copy.current!;
      const cx = c.offsetLeft + c.offsetWidth / 2;
      const cy = c.offsetTop + c.offsetHeight / 2;
      const ts = Math.pow(s, 0.85);
      const ncx = fcx + (cx - f0x) * ts;
      const ncy = fcy + (cy - f0y) * ts;
      c.style.transform = `translate3d(${ncx - cx + cmx * -4 * par}px, ${ncy - cy + cmy * -3 * par}px, 0) scale(${ts})`;
      c.style.opacity = String(1 - smooth(ramp(p, 0.14, 0.26)));
      hint.current!.style.opacity = String(1 - smooth(ramp(p, 0, 0.06)));

      // ---- text beats and the corner booking button
      BEATS.forEach(([a, b, c2, d], i) => {
        const el = beatEls.current[i];
        if (!el) return;
        const tin = smooth(ramp(p, a, b));
        const tout = smooth(ramp(p, c2, d));
        const o = tin * (1 - tout);
        el.style.opacity = String(o);
        el.style.visibility = o < 0.01 ? 'hidden' : 'visible';
        el.style.transform = `translate3d(0, ${reduce ? 0 : (1 - tin) * 28 - tout * 28}px, 0)`;
      });
      const po = smooth(ramp(p, 0.2, 0.26)) * (1 - smooth(ramp(p, 0.9, 0.94)));
      pill.current!.style.opacity = String(po);
      pill.current!.style.visibility = po < 0.01 ? 'hidden' : 'visible';
      c.style.visibility = p > 0.27 ? 'hidden' : 'visible';

      // ---- ground: snow white -> mist
      stage.current!.style.backgroundColor = mixColor(GROUND, MIST, smooth(ramp(p, 0.3, 0.6)));

      // ---- clouds flying past
      CLOUDS.forEach((cl, i) => {
        const el = cloudEls.current[i];
        if (!el) return;
        const u = ramp(p, cl.start, cl.start + 0.24);
        const sc = 0.35 + easeIn(u) * 4.5;
        const spread = easeIn(u) * vw * 0.9;
        const x = vw / 2 + cl.x * vw * (0.4 + u) + cl.dir[0] * spread + u * vw * 0.3; // pushed by the wind
        const y = vh * 0.5 + cl.y * vh * (0.4 + u) + cl.dir[1] * spread * 0.6;
        el.style.width = `${cl.w * vw * 0.6}px`;
        el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${sc})`;
        el.style.opacity = String(u > 0 && u < 1 ? Math.sin(Math.PI * u) ** 0.8 * 0.95 : 0);
      });
      gusts.current!.style.opacity = String(bell(p, 0.52, 0.12) * 0.95);
      gusts.current!.style.visibility = p > 0.25 && p < 0.8 ? 'visible' : 'hidden';
      mist.current!.style.opacity = String(Math.min(1, bell(p, 0.6, 0.065) * 1.15));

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
      if (snow) snow.setIntensity(Math.max(smooth(ramp(p, 0.36, 0.5)) * 0.6, smooth(ramp(p, 0.58, 0.78))));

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
        const shrink = mix(1, 0.64, smooth(clamp(fi / (APEX + 2))));
        const Lh = vh * (narrow ? 1.55 : 2.05) * shrink;
        const Lw = Lh * (9 / 16);
        // where his body should sit on screen: right side while he rides in,
        // the middle of the W at the top of the jump, then a little left as he drops
        const ja = clamp(fi / APEX);
        const sx = mix(narrow ? 0.62 : 0.68, 0.5, smooth(ja)) - (fi > APEX ? (fi - APEX) * 0.006 : 0);
        const cxBlend = mix(CX_AVG, m.cx, 0.35); // keep a bit of the footage's own sway
        const left = sx * vw - cxBlend * Lw;
        // vertical: his board rides along a ground line in the foreground (the footage
        // camera tilts, so we pin the board); in the air the clip's own rise plus a
        // bigger arc carries him clear over the W
        const groundY = vh * (narrow ? 0.93 : 0.91);
        const tk = META[Math.max(0, TAKEOFF - 1)];
        let boardY: number;
        let extra = 0;
        if (fi < TAKEOFF) {
          boardY = groundY;
        } else {
          boardY = groundY + (m.by - tk.by) * Lh;
          const air = clamp((fi - TAKEOFF + 1) / ((APEX - TAKEOFF + 1) * 2));
          extra = Math.sin(Math.PI * air) * vh * (narrow ? 0.36 : 0.44) + (air > 0.5 ? 0 : 0);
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
      snow?.stop();
      window.removeEventListener('scroll', readScroll);
      window.removeEventListener('resize', readScroll);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  const toEnd = (e: React.MouseEvent) => {
    e.preventDefault();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: reduce ? 'auto' : 'smooth' });
  };

  const treeLayer = (key: (typeof WORLD_LAYERS)[number], hill: string | null, hillFill: string, trees: Tree[]) => (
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
              <stop offset="0" stopColor="#dfe6ef" />
              <stop offset="0.4" stopColor="#eef2f7" />
            </linearGradient>
            <linearGradient id="gm" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#edf1f7" />
              <stop offset="0.5" stopColor="#dfe6f0" />
            </linearGradient>
            <linearGradient id="gn" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#f8fafc" />
              <stop offset="0.35" stopColor="#eaeff6" />
              <stop offset="1" stopColor="#d3dce8" />
            </linearGradient>
          </svg>
        </div>

        <div className="copy" ref={copy}>
          <h1>
            {T.hero.lines.map((l) => (
              <span key={l}>{l} </span>
            ))}
          </h1>
          <p>{T.hero.sub}</p>
          <a className="btn" href={BOOKING_URL} onClick={toEnd}>
            {T.hero.cta} <span aria-hidden="true">→</span>
          </a>
        </div>

        <img
          ref={wImg}
          className="w"
          src="./images/w-ground.webp"
          alt="Góry w kształcie litery W"
          width={IMG_W}
          height={IMG_H}
          fetchPriority="high"
        />

        <div className="rider" ref={riderEl} aria-hidden="true">
          <div className="contact" ref={shadowEl} style={{ display: "none" }} />
          <canvas ref={riderCanvas} width={1440} height={2560} />

        </div>

        {CLOUDS.map((c, i) => (
          <img key={i} ref={(el) => { cloudEls.current[i] = el; }} className="cloud"
            src={`./images/${c.img}.webp`} alt="" aria-hidden="true" />
        ))}
        <div className="gusts" ref={gusts} aria-hidden="true">
          {GUSTS.map((g, i) => (
            <img key={i} src={`./images/${g.img}.webp`} alt=""
              style={{ top: `${g.top}%`, width: `${g.w}vw`, animationDuration: `${g.dur}s`, animationDelay: `${g.delay}s`, opacity: g.op }} />
          ))}
        </div>
        <div className="mist" ref={mist} />
        {T.beats.map((b, i) => (
          <section key={i} className={`beat ${i === 0 ? 'beat--side' : 'beat--centre'}`} ref={(el) => { beatEls.current[i] = el; }}>
            <h2>{b.title}</h2>
            <p>{b.text}</p>
          </section>
        ))}
        <section className="beat beat--centre beat--final" ref={(el) => { beatEls.current[T.beats.length] = el; }}>
          <h2>{T.final.title}</h2>
          <p>{T.final.text}</p>
          <p className="meta">{T.final.meta}</p>
          <a className="btn" href={BOOKING_URL}>
            {T.final.cta} <span aria-hidden="true">→</span>
          </a>
        </section>
        <a className="btn btn--pill" ref={pill} href={BOOKING_URL} onClick={toEnd}>
          {T.pill} <span aria-hidden="true">→</span>
        </a>
        <canvas className="snow" ref={snowCanvas} aria-hidden="true" />
        <p className="hint" ref={hint} aria-hidden="true">{T.hero.hint}</p>
      </div>
      <div className="scroll-track" />
    </>
  );
}
