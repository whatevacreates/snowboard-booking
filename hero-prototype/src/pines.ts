// Tree placement and snow hills for the valley at the end of the zoom.
// The trees themselves are cut from the W image, so they match it.

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const TREE_SPRITES = [
  { src: './images/trees/tree-1.webp', ar: 1.128 },
  { src: './images/trees/tree-2.webp', ar: 0.632 },
  { src: './images/trees/tree-3.webp', ar: 0.921 },
  { src: './images/trees/tree-4.webp', ar: 0.758 },
  { src: './images/trees/tree-5.webp', ar: 0.906 },
  { src: './images/trees/tree-6.webp', ar: 1.062 },
];

export type Tree = { x: number; y: number; w: number; h: number; src: string; flip: boolean };

/** Scatter trees along a hill line y(x). Sizes are sprite heights in viewBox units. */
export function scatter(
  count: number,
  seed: number,
  hill: (x: number) => number,
  size: [number, number],
  width: number,
  xRange: [number, number] = [0, 1],
  avoid?: (x: number) => boolean,
): Tree[] {
  const r = rng(seed);
  const out: Tree[] = [];
  for (let i = 0; i < count * 4 && out.length < count; i++) {
    const x = (xRange[0] + r() * (xRange[1] - xRange[0])) * width;
    if (avoid && avoid(x)) continue;
    const s = TREE_SPRITES[Math.floor(r() * TREE_SPRITES.length)];
    const h = size[0] + (size[1] - size[0]) * r() ** 1.5;
    const w = h * s.ar;
    // sprite base sits a little into the snow so it grows out of the hill
    const y = hill(x) + h * 0.08 + r() * h * 0.15;
    out.push({ x: x - w / 2, y: y - h, w, h, src: s.src, flip: r() < 0.5 });
  }
  return out.sort((a, b) => a.y + a.h - (b.y + b.h));
}

/** Smooth hill through a few control heights across the width. */
export function hillFn(points: number[], width: number) {
  const n = points.length - 1;
  return (x: number) => {
    const f = Math.min(n - 1e-6, Math.max(0, (x / width) * n));
    const i = Math.floor(f);
    const t = f - i;
    const s = t * t * (3 - 2 * t);
    return points[i] + (points[i + 1] - points[i]) * s;
  };
}

export function hillPath(fn: (x: number) => number, width: number, height: number, step = 10) {
  // runs a full width past both sides and well below the frame, so no edge
  // shows while a layer is scaled down
  const bottom = height * 2.5;
  let d = `M${-width} ${bottom} L${-width} ${fn(0).toFixed(1)} L0 ${fn(0).toFixed(1)}`;
  for (let x = step; x <= width; x += step) d += ` L${x} ${fn(x).toFixed(1)}`;
  return d + ` L${width * 2} ${fn(width).toFixed(1)} L${width * 2} ${bottom} Z`;
}
