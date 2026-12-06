// Wind-driven snowfall on a canvas.
// Three depths: fine distant flakes, mid flakes, and big out-of-focus flakes
// right in front of the camera. A gusting wind pushes everything sideways, and
// low "spindrift" streaks blow across the ground in the gusts.

type Flake = { x: number; y: number; z: number; r: number; fall: number; ph: number; sway: number };
type Drift = { x: number; y: number; len: number; life: number; age: number; v: number };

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
      r: 0.6 + z * z * 9 + Math.random() * (0.5 + z * 2),
      fall: 0.025 + z * 0.12 + Math.random() * 0.02,
      ph: Math.random() * Math.PI * 2,
      sway: 0.3 + Math.random() * 0.8,
    };
  });
  const drifts: Drift[] = [];

  // a soft round sprite for the big near flakes (cheaper than shadowBlur)
  const makeBokeh = (rgb: string) => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const b = c.getContext('2d')!;
    const g = b.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, `rgba(${rgb},0.95)`);
    g.addColorStop(0.45, `rgba(${rgb},0.55)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    b.fillStyle = g;
    b.fillRect(0, 0, 64, 64);
    return c;
  };
  const bokehWhite = makeBokeh('255,255,255');
  const bokehBlue = makeBokeh('138,160,198'); // on the white first screen the flakes are a pale blue-grey so they show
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
    const dt = Math.min(0.05, (now - last) / 1000);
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
        f.x += (wd * (0.4 + f.z) + Math.sin(f.ph) * 0.012) * dt;
        if (f.y > 1.05) { f.y = -0.05; f.x = Math.random() * 1.2 - 0.2; }
        if (f.x > 1.08) { f.x = -0.08; f.y = Math.random(); }
        const px = f.x * w;
        const py = f.y * h;
        const a = Math.min(1, (0.35 + f.z * 0.55) * intensity * (1 + 0.9 * tint));
        if (f.z > 0.8) {
          // big near flakes: soft, slightly stretched by the wind
          const s = f.r * 2.4 * size;
          ctx.globalAlpha = a * 0.7;
          ctx.drawImage(tint > 0.5 ? bokehBlue : bokehWhite, px - s, py - s * 0.8, s * 2 * (1 + wd * 1.5), s * 1.6);
        } else {
          ctx.globalAlpha = a;
          ctx.fillStyle = `rgb(${255 - 117 * tint},${255 - 95 * tint},${255 - 57 * tint})`;
          ctx.beginPath();
          // motion streak in strong wind
          ctx.ellipse(px, py, f.r * size * (1 + wd * 6 * f.z), f.r * size, Math.atan2(f.fall, wd), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // spindrift: snow ripped off the ground in gusts, low in the frame
      if (Math.random() < wd * (2.2 + storm * 4) * intensity && drifts.length < 40 + storm * 60) {
        drifts.push({ x: -0.2, y: 0.62 - storm * 0.5 + Math.random() * (0.35 + storm * 0.5), len: 0.15 + Math.random() * 0.35, life: 1.2 + Math.random() * 1.5, age: 0, v: 0.5 + Math.random() * 0.5 });
      }
      for (let i = drifts.length - 1; i >= 0; i--) {
        const d = drifts[i];
        d.age += dt;
        d.x += d.v * dt * (0.6 + wd * 3);
        if (d.age > d.life || d.x > 1.3) { drifts.splice(i, 1); continue; }
        const life = Math.sin((d.age / d.life) * Math.PI);
        const x0 = d.x * w;
        const y0 = d.y * h;
        const grad = ctx.createLinearGradient(x0, y0, x0 + d.len * w, y0);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.5, `rgba(255,255,255,${0.22 * life * intensity})`);
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(x0 + (d.len * w) / 2, y0, (d.len * w) / 2, 6 + d.len * 30, -0.04, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  return {
    setIntensity(v: number) { intensity = v; },
    setTint(v: number) { tint = v; },
    setStorm(v: number) { storm = v; },
    stop() { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); },
  };
}
