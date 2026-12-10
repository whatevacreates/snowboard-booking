"""Mountain mist sprites for the Wojtek site.

Each sprite is a small 3D volume of vapour (turbulent noise, bent by slow swirls and combed
by the wind), lit from the upper left with self-shadowing and rendered front to back onto a
transparent background. No outlines: the vapour thins out to nothing, like cloud drifting
past a snowy peak.

    python mist.py out/ [--scale 1.0] [--only 1 2]
"""
import argparse, os
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image

W, H, D = 1600, 1000, 30
DEPTH_PX = 420                       # how deep the volume is, in picture pixels
SUN = np.array([1.0, 0.985, 0.955])
SKY = np.array([0.90, 0.93, 0.975])

BANKS = [  # seed, blobs (cx, cy, rx, ry), cover, density, wind stretch, slope of the streaming
    dict(seed=1, blobs=[(0.42, 0.52, 0.30, 0.20), (0.66, 0.44, 0.20, 0.16)], cover=0.10, dens=1.0, stretch=1.9, slope=-0.10),
    dict(seed=2, blobs=[(0.50, 0.56, 0.36, 0.15), (0.30, 0.46, 0.16, 0.13)], cover=0.00, dens=0.85, stretch=2.4, slope=0.06),
    dict(seed=3, blobs=[(0.52, 0.50, 0.25, 0.27), (0.36, 0.62, 0.20, 0.14)], cover=0.18, dens=1.15, stretch=1.5, slope=-0.22),
    dict(seed=4, blobs=[(0.50, 0.50, 0.38, 0.12), (0.70, 0.56, 0.16, 0.12)], cover=-0.08, dens=0.7, stretch=2.8, slope=0.03),
    dict(seed=5, blobs=[(0.46, 0.48, 0.28, 0.24), (0.64, 0.60, 0.20, 0.15), (0.28, 0.58, 0.14, 0.12)], cover=0.12, dens=1.0, stretch=1.7, slope=0.16),
    dict(seed=6, blobs=[(0.54, 0.54, 0.33, 0.18), (0.38, 0.42, 0.18, 0.13)], cover=0.04, dens=0.9, stretch=2.1, slope=-0.04),
]


def spectral(shape, spacing, beta, rng, kmin=0.0, kmax=None, stretch=(1, 1, 1)):
    """Random field with a power-law spectrum (fractal noise), zero mean, unit std."""
    k = np.meshgrid(*[np.fft.fftfreq(n, d) * s for n, d, s in zip(shape[:-1], spacing[:-1], stretch[:-1])],
                    np.fft.rfftfreq(shape[-1], spacing[-1]) * stretch[-1], indexing="ij", sparse=True)
    kk = np.sqrt(sum(a.astype(np.float32) ** 2 for a in k)); kk[0, 0, 0] = 1
    amp = kk ** (-beta / 2)
    if kmin: amp *= kk > kmin
    if kmax: amp *= np.exp(-(kk / kmax) ** 2)
    amp[0, 0, 0] = 0
    f = np.fft.rfftn(rng.standard_normal(shape, dtype=np.float32)) * amp
    out = np.fft.irfftn(f, s=shape, axes=(0, 1, 2)).astype(np.float32)
    return out / out.std()


def smooth(lo, hi, x):
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def render(b, scale=1.0):
    w, h = int(W * scale), int(H * scale)
    rng = np.random.default_rng(1000 + b["seed"])
    dz = DEPTH_PX * scale / D
    shape, sp = (D, h, w), (dz, 1.0, 1.0)
    px = scale                                       # 1 full-res pixel in this grid
    # vapour: fractal noise, stretched along the wind
    n = spectral(shape, sp, 4.1, rng, kmin=1 / (520 * px), stretch=(1, 1, b["stretch"]))
    # slow swirls bend it, small curls tear it
    big = [spectral(shape, sp, 4.6, rng, kmax=1 / (300 * px)) for _ in range(2)]
    mid = [spectral(shape, sp, 4.2, rng, kmin=1 / (260 * px), kmax=1 / (40 * px)) for _ in range(2)]
    zz, yy, xx = np.meshgrid(np.arange(D, dtype=np.float32), np.arange(h, dtype=np.float32),
                             np.arange(w, dtype=np.float32), indexing="ij", sparse=True)
    X = xx + 85 * px * big[0] + 20 * px * mid[0]
    Y = yy + 55 * px * big[1] + 16 * px * mid[1] + b["slope"] * (xx - w / 2)
    Zc = np.broadcast_to(zz, shape)
    n = map_coordinates(n, [Zc, Y, X], order=1, mode="wrap").astype(np.float32)
    del X, Y

    # where the bank is: a few soft ellipses with a ragged boundary, thinning to nothing
    u, v = xx / w, yy / h
    rag = 0.55 * big[0] + 0.25 * mid[1]
    env = np.zeros(shape, np.float32)
    for cx, cy, rx, ry in b["blobs"]:
        r = np.sqrt(((u - cx) / (rx * 1.22)) ** 2 + ((v - cy) / (ry * 1.22)) ** 2) + 0.22 * rag
        env = np.maximum(env, 1 - smooth(0.25, 1.15, r))
    zmid = (D - 1) / 2 + 0.22 * D * gaussian_filter(big[1][D // 2], 30 * px)[None]
    env = env * np.exp(-(((zz - zmid) / (0.30 * D)) ** 2))
    edge = smooth(0.0, 0.14, u) * smooth(0.0, 0.14, 1 - u) * smooth(0.0, 0.16, v) * smooth(0.0, 0.16, 1 - v)
    env = env * edge
    del big, mid, rag

    f = 0.55 * n + 1.5 * env - 0.95 + b["cover"]
    rho = (smooth(0.0, 0.9, f) + 0.10 * smooth(-0.55, 0.25, f)) * np.sqrt(env) * b["dens"]   # body + a faint veil around it
    del n, f, env

    # light from the upper left: how much vapour lies between each point and the sun
    sigma = 0.030 / scale                             # extinction per pixel of path
    shear = 0.75                                      # sun comes in from the left as well as from above
    sh = np.empty_like(rho)
    for j in range(h):                                # skew so the light path becomes a column
        sh[:, j, :] = np.roll(rho[:, j, :], int(round(shear * (h - j))), axis=1)
    tau = np.cumsum(sh, axis=1) - 0.5 * sh
    for j in range(h):
        sh[:, j, :] = np.roll(tau[:, j, :], -int(round(shear * (h - j))), axis=1)
    tau = sh * sigma * 1.25
    front = (np.cumsum(rho, axis=0) - 0.5 * rho) * dz * sigma   # vapour in front (towards the viewer)
    # single scatter + a soft multiple-scatter term, and sky light that reaches deep into thin vapour
    direct = 0.55 * np.exp(-tau) + 0.45 * np.exp(-0.22 * tau)
    amb = 0.89 + 0.11 * np.exp(-0.35 * tau - 0.2 * front)
    lum = direct[..., None] * SUN * 0.14 + amb[..., None] * SKY * 0.93
    del tau, sh, direct, amb

    a = 1 - np.exp(-rho * dz * sigma * 1.6)
    T = np.ones((h, w), np.float32); col = np.zeros((h, w, 3), np.float32)
    for k in range(D):                                # front to back
        col += (T * a[k])[..., None] * lum[k]; T *= 1 - a[k]
    alpha = 1 - T
    rgb = col / np.maximum(alpha, 1e-4)[..., None]
    rgb = np.clip(rgb, 0, 1) ** (1 / 1.12)
    out = np.dstack([rgb, alpha])
    return (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("out"); ap.add_argument("--scale", type=float, default=1.0)
    ap.add_argument("--only", type=int, nargs="*")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    for i, b in enumerate(BANKS, 1):
        if a.only and i not in a.only: continue
        im = Image.fromarray(render(b, a.scale), "RGBA")
        im.save(os.path.join(a.out, f"mist-{i}.png")); print("mist", i, flush=True)
