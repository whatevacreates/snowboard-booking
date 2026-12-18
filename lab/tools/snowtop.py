"""Top-down snow field: wind-shaped snow relief, pines and rocks seen from above, long shadows.
usage: python3 snowtop.py out.png W H seed"""
import sys, math
import numpy as np, cv2

out, W, H, seed = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4])
rng = np.random.default_rng(seed)
SUN = np.array([-0.62, -0.55])          # light comes from the top-left
SH = np.array([1.0, 0.62]); SH /= np.linalg.norm(SH)   # shadows fall to the bottom-right

def noise(scale, aniso=None):
    """smooth noise in [-1,1]; built at low res and scaled up (cheap)."""
    w, h = max(4, int(W / scale)), max(4, int(H / scale))
    n = rng.standard_normal((h + 8, w + 8)).astype(np.float32)
    if aniso is not None:   # streaks along the wind
        k = np.zeros((aniso * 2 + 1, aniso * 2 + 1), np.float32)
        cv2.line(k, (0, int(aniso * 1.35)), (aniso * 2, int(aniso * 0.65)), 1.0, 1)
        n = cv2.filter2D(n, -1, k / k.sum())
    n = cv2.GaussianBlur(n, (0, 0), 1.2)
    n = cv2.resize(n, (W + int(8 * scale), H + int(8 * scale)), interpolation=cv2.INTER_CUBIC)[:H, :W]
    return n / (np.abs(n).max() + 1e-6)

# ---- snow relief: big soft drifts + wind ripples (sastrugi) + fine grain
h = 1.0 * noise(260) + 0.45 * noise(90) + 0.22 * noise(14, aniso=6) + 0.08 * noise(5, aniso=3)
h = h.astype(np.float32)

def shade(height, strength):
    gx = cv2.Sobel(height, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(height, cv2.CV_32F, 0, 1, ksize=3)
    return np.clip(0.5 + strength * (gx * SUN[0] + gy * SUN[1]), 0, 1)

lit = shade(h, 3.0)
lit = cv2.GaussianBlur(lit, (0, 0), 0.8)
lit_col = np.array([255, 254, 252], np.float32)     # BGR: warm white in the sun
dark_col = np.array([226, 207, 184], np.float32)    # BGR: blue snow shadow
img = dark_col + (lit_col - dark_col) * lit[..., None] ** 0.8
# very large, soft brightness variation (like a photo's vignette and cloud shade)
img *= (0.955 + 0.045 * noise(500))[..., None]
# sparkle
sp = (rng.random((H, W)) > 0.99985).astype(np.float32)
img += cv2.GaussianBlur(sp, (0, 0), 0.5)[..., None] * 120
img = np.clip(img, 0, 255)

shadow = np.zeros((H, W), np.float32)    # 0..1 cast shadow on the snow
layer = np.zeros((H, W, 3), np.float32)  # objects
alpha = np.zeros((H, W), np.float32)

def poly_mask(pts, size):
    m = np.zeros(size, np.uint8)
    cv2.fillPoly(m, [np.round(pts * 4).astype(np.int32)], 255, cv2.LINE_AA, shift=2)
    return m.astype(np.float32) / 255

def paste(m, col, x0, y0):
    """alpha-composite a solid colour through mask m at x0,y0 (clipped)."""
    hh, ww = m.shape
    xa, ya, xb, yb = max(0, x0), max(0, y0), min(W, x0 + ww), min(H, y0 + hh)
    if xa >= xb or ya >= yb: return
    mm = m[ya - y0:yb - y0, xa - x0:xb - x0]
    c = col if np.ndim(col) == 1 else col[ya - y0:yb - y0, xa - x0:xb - x0]
    layer[ya:yb, xa:xb] = layer[ya:yb, xa:xb] * (1 - mm[..., None]) + c * mm[..., None]
    alpha[ya:yb, xa:xb] = np.maximum(alpha[ya:yb, xa:xb], mm)

def add_shadow(m, x0, y0, length, soft):
    hh, ww = m.shape
    pad = int(length + soft * 3) + 4
    big = np.zeros((hh + 2 * pad, ww + 2 * pad), np.float32)
    acc = np.zeros_like(big)
    big[pad:pad + hh, pad:pad + ww] = m
    steps = 14
    for i in range(steps + 1):   # smear along the shadow direction = long low-sun shadow
        t = length * i / steps
        M = np.float32([[1, 0, SH[0] * t], [0, 1, SH[1] * t]])
        acc = np.maximum(acc, cv2.warpAffine(big, M, big.shape[::-1]) * (1 - 0.45 * i / steps))
    acc = cv2.GaussianBlur(acc, (0, 0), soft)
    X0, Y0 = x0 - pad, y0 - pad
    xa, ya, xb, yb = max(0, X0), max(0, Y0), min(W, X0 + big.shape[1]), min(H, Y0 + big.shape[0])
    if xa < xb and ya < yb:
        shadow[ya:yb, xa:xb] = np.maximum(shadow[ya:yb, xa:xb], acc[ya - Y0:yb - Y0, xa - X0:xb - X0])

def fbm_local(S, sigma, octaves=3):
    acc = np.zeros((S, S), np.float32); amp = 1.0; tot = 0
    for k in range(octaves):
        n = cv2.GaussianBlur(rng.standard_normal((S, S)).astype(np.float32), (0, 0), max(0.6, sigma / 2 ** k))
        acc += amp * n / (n.std() + 1e-6); tot += amp; amp *= 0.55
    return acc / tot

def light_of(hgt, k):
    hgt = hgt.astype(np.float32)
    gx = cv2.Sobel(hgt, cv2.CV_32F, 1, 0, ksize=3); gy = cv2.Sobel(hgt, cv2.CV_32F, 0, 1, ksize=3)
    return np.clip(0.55 + k * (gx * SUN[0] + gy * SUN[1]), 0, 1)

SUNC = np.array([252, 250, 246], np.float32)   # BGR, sunlit snow
SKYC = np.array([214, 190, 160], np.float32)   # BGR, snow in shade (blue)

def pine(cx, cy, R):
    """a spruce from a drone: an irregular dark crown, lumps of snow on the branches, a fuzzy edge."""
    S = int(R * 2.8) | 1; o = S // 2
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    dx, dy = xx - o, yy - o
    d = np.hypot(dx, dy)
    edge = R * (0.82 + 0.16 * fbm_local(S, R / 5, 2) + 0.1 * fbm_local(S, R / 16, 2))
    m = np.clip((edge - d) / (R * 0.06), 0, 1)
    # broken, feathery rim: little gaps between branch tips
    rim = np.clip((d / R - 0.6) / 0.4, 0, 1)
    m *= np.clip(1 - rim * np.clip(fbm_local(S, R / 20, 2) * 0.9 + 0.35, 0, 1) * 1.0, 0, 1) ** 1.0
    m = np.clip(m * 1.5 - 0.2, 0, 1)
    cone = np.clip(1 - d / R, 0, 1)
    clumps = fbm_local(S, R / 10, 3)
    hgt = (cone * R * 0.8 + clumps * R * 0.12) * m
    L = light_of(hgt, 0.08)
    sun_side = (dx * SUN[0] + dy * SUN[1]) / R
    snow = np.clip((clumps * 1.1 + 0.1 + 0.45 * sun_side + 0.35 * cone - 0.25) * 2.6, 0, 1) * m
    needles = np.array([40, 52, 34], np.float32) + np.array([28, 40, 26], np.float32) * L[..., None]
    needles *= (1 + 0.12 * fbm_local(S, 1.2, 2))[..., None]
    sn = SKYC + (SUNC - SKYC) * (L[..., None] ** 0.8)
    col = needles * (1 - snow[..., None]) + sn * snow[..., None]
    add_shadow(m, int(cx - o), int(cy - o), R * 2.4, R * 0.24)
    paste(m, col, int(cx - o), int(cy - o))

def rock(cx, cy, R):
    """a rock outcrop poking out of the snow, seen from above."""
    S = int(R * 4.0) | 1; o = S // 2
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    dx, dy = (xx - o) / 1.35, (yy - o) / 0.8
    shape = R - np.hypot(dx, dy) + R * 0.45 * fbm_local(S, R / 3.5, 3)
    m = np.clip(shape / (R * 0.2), 0, 1) ** 0.8
    dist = cv2.distanceTransform((shape > 0).astype(np.uint8), cv2.DIST_L2, 5)
    hgt = (np.clip(dist / (R * 0.5), 0, 1) ** 0.7) * R * 0.6 + R * 0.12 * fbm_local(S, R / 6, 3) * np.clip(dist / (R * 0.2), 0, 1)
    hgt = cv2.GaussianBlur(hgt.astype(np.float32), (0, 0), 1.5)
    L = light_of(hgt, 0.22)
    rk = np.array([104, 96, 88], np.float32) * (0.35 + 0.95 * L[..., None])
    rk *= (1 + 0.08 * fbm_local(S, 1.8, 2))[..., None]
    snow = np.clip((fbm_local(S, R / 7, 3) * 0.8 - 0.2) * 3.5, 0, 1)
    sn = SKYC + (SUNC - SKYC) * (0.45 + 0.4 * L[..., None])
    col = rk * (1 - snow[..., None]) + sn * snow[..., None]
    add_shadow(m, int(cx - o), int(cy - o), R * 0.6, R * 0.12)
    paste(m, col, int(cx - o), int(cy - o))

# ---- layout (fractions of the frame): forest along the edges, a few rocks, the middle left open
def cluster(x, y, spread, count, rmin, rmax):
    for _ in range(count):
        px = x * W + rng.normal(0, spread * W)
        py = y * H + rng.normal(0, spread * H)
        yield px, py, rng.uniform(rmin, rmax) * W / 2400

objs = []
for spec in [
    (0.02, 0.1, 0.05, 10, 40, 70), (0.03, 0.55, 0.06, 12, 38, 72), (0.06, 0.95, 0.05, 9, 40, 66),
    (0.98, 0.08, 0.05, 11, 42, 74), (0.99, 0.5, 0.05, 10, 38, 70), (0.96, 0.96, 0.05, 10, 40, 72),
    (0.30, 1.02, 0.04, 6, 34, 56), (0.62, -0.02, 0.04, 6, 34, 56), (0.80, 1.03, 0.03, 4, 34, 52),
    (0.16, -0.03, 0.03, 4, 34, 52),
    (-0.01, 0.3, 0.03, 8, 44, 70), (-0.01, 0.78, 0.03, 8, 44, 70), (1.01, 0.28, 0.03, 8, 44, 70), (1.01, 0.75, 0.03, 8, 44, 70),
]:
    for px, py, r in cluster(*spec):
        objs.append(('p', px, py, r))
for (x, y, r) in [(0.12, 0.30, 60), (0.90, 0.30, 48), (0.86, 0.80, 66), (0.20, 0.82, 44), (0.47, 0.06, 36), (0.55, 0.95, 40)]:
    objs.append(('r', x * W, y * H, r * W / 2400))
# a few lone trees
for (x, y) in [(0.22, 0.12), (0.78, 0.18), (0.13, 0.65), (0.88, 0.62), (0.40, 0.93), (0.70, 0.90)]:
    objs.append(('p', x * W, y * H, rng.uniform(30, 44) * W / 2400))

objs.sort(key=lambda o: o[2])   # paint from the top down so lower ones overlap
for kind, x, y, r in objs:
    (pine if kind == 'p' else rock)(x, y, r)

# shadows: blue, a little transparent
shade_col = np.array([196, 160, 120], np.float32)
s = np.clip(shadow, 0, 1)[..., None] * 0.62
img = img * (1 - s) + shade_col * s * (img / 255) * 1.0 + 0 * s
img = img * (1 - alpha[..., None]) + layer * alpha[..., None]
# a soft, cold aerial haze over everything (keeps the edges calm and the middle bright)
img = img * 0.94 + np.array([250, 244, 238], np.float32) * 0.06
img += rng.normal(0, 2.2, (H, W, 1)).astype(np.float32)
cv2.imwrite(out, np.clip(img, 0, 255).astype(np.uint8))
print('ok', out)
