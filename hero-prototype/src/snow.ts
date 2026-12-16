// Wind-driven snowfall on a canvas.
// Three depths: fine distant flakes, mid flakes, and big out-of-focus flakes
// right in front of the camera. A light breeze pushes everything sideways.

type Flake = { x: number; y: number; z: number; r: number; fall: number; ph: number; sway: number; rot: number; spin: number; k: number };

export function startSnow(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let w = 0;
  let h = 0;
  let intensity = 0;
  let storm = 0;
  let size = 1; // flakes scale with the screen so phones don't get giant blobs
  let raf = 0;
  let last = performance.now();
  let time = 0;
  let still = false;

  const COUNT = 420; // calm snowfall
  const STORM_EXTRA = 520; // added while the storm blows
  const flakes: Flake[] = Array.from({ length: COUNT + STORM_EXTRA }, (_, j) => {
    // more far flakes than near ones
    const i = j % COUNT;
    const z = i < 240 ? Math.random() * 0.35 : i < 380 ? 0.35 + Math.random() * 0.4 : 0.8 + Math.random() * 0.2;
    return {
      x: Math.random(),
      y: Math.random(),
      z,
      r: 0.7 + z * z * 3.6 + Math.random() * (0.35 + z * 0.9), // radius in px: mostly tiny, a few bigger ones close to the lens
      fall: 0.025 + z * 0.12 + Math.random() * 0.02,
      ph: Math.random() * Math.PI * 2,
      sway: 0.3 + Math.random() * 0.8,
      rot: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 1.6,
      k: Math.floor(Math.random() * 6),
    };
  });

  // Real flakes are not discs: each sprite is a small irregular clump of soft specks,
  // the way a snowflake cluster looks slightly out of focus. Six shapes, two colours.
  const makeFlakes = (rgb: string) =>
    Array.from({ length: 6 }, () => {
      const c = document.createElement('canvas');
      c.width = c.height = 48;
      const b = c.getContext('2d')!;
      const n = 3 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2;
        const d = Math.random() * 9;
        const cx = 24 + Math.cos(ang) * d * 1.25; // a bit longer than wide
        const cy = 24 + Math.sin(ang) * d * 0.8;
        const r = 5 + Math.random() * 8;
        const g = b.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, `rgba(${rgb},1)`);
        g.addColorStop(0.5, `rgba(${rgb},0.6)`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        b.fillStyle = g;
        b.fillRect(0, 0, 48, 48);
      }
      return c;
    });
  const flakesWhite = makeFlakes('255,255,255');
  const flakesBlue = makeFlakes('174,190,216'); // light greyish blue, so the snow reads on the white first screen
  let tint = 0;

  const resize = () => {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    size = Math.min(1, Math.sqrt(w / 1200));
  };
  resize();
  window.addEventListener('resize', resize);

  const wind = (t: number) => {
    // steady breeze plus irregular gusts
    const gust = Math.max(0, Math.sin(t * 0.37) * Math.sin(t * 0.83 + 1.3)) ** 2;
    return 0.035 + gust * 0.22 + Math.sin(t * 1.7) * 0.01;
  };

  const tick = (now: number) => {
    const dt = still ? 0 : Math.min(0.05, (now - last) / 1000); // frozen while the visitor has paused the motion
    last = now;
    time += dt;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (intensity > 0.01) {
      const wd = wind(time) * (1 + storm * 3) + storm * 0.35;
      const visible = Math.floor(COUNT * Math.min(1, intensity * 1.2)) + Math.floor(STORM_EXTRA * storm);
      for (let i = 0; i < visible; i++) {
        const f = flakes[i];
        f.ph += dt * f.sway * (1 + f.z);
        f.y += f.fall * dt * (1 + storm * 0.8);
        f.x += (wd * (0.4 + f.z) + (Math.sin(f.ph) + Math.sin(f.ph * 2.3 + 1) * 0.5) * 0.014 * (0.5 + f.z)) * dt; // flutter
        if (f.y > 1.05) { f.y = -0.05; f.x = Math.random() * 1.2 - 0.2; }
        if (f.x > 1.08) { f.x = -0.08; f.y = Math.random(); }
        const px = f.x * w;
        const py = f.y * h;
        f.rot += f.spin * dt;
        // far flakes are crisp and faint, near ones are bigger, softer and more see-through
        const a = (f.z > 0.8 ? 0.7 : 0.75 + f.z * 0.25) * Math.min(1, intensity * 1.4);
        const vx = wd * (0.4 + f.z);
        const dir = Math.atan2(f.fall, vx);
        const stretch = 1 + Math.min(1.4, (Math.hypot(vx, f.fall) * 2.2 + wd * 2.5) * (0.4 + f.z)); // motion blur along the fall
        const sc = (f.r * size * 4.4) / 48;
        const cos = Math.cos(dir);
        const sin = Math.sin(dir);
        // rotate the clump a little around its travel direction, then stretch it along that direction
        const wob = Math.sin(f.rot) * 0.5;
        const c2 = Math.cos(dir + wob);
        const s2 = Math.sin(dir + wob);
        ctx.setTransform(dpr * sc * stretch * c2, dpr * sc * stretch * s2, -dpr * sc * sin, dpr * sc * cos, dpr * px, dpr * py);
        if (tint > 0.02) { ctx.globalAlpha = a * tint; ctx.drawImage(flakesBlue[f.k], -24, -24); }
        if (tint < 0.98) { ctx.globalAlpha = a * (1 - tint); ctx.drawImage(flakesWhite[f.k], -24, -24); }
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      ctx.globalAlpha = 1;
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  return {
    setIntensity(v: number) { intensity = v; },
    setTint(v: number) { tint = v; },
    setStorm(v: number) { storm = v; },
    setStill(v: boolean) { still = v; },
    stop() { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); },
  };
}
