"""Grades Wojtek's riding frames (rider11 f-01..f-60) to match the first frame, the portrait cutout
(f-00): its exposure (measured on the yellow jacket), the jacket's hue and saturation, and the warm
white balance of its greys. His trousers, lavender grey in the clip, are recoloured to the sand
brown ones he wears in the portrait. Per-frame settings are smoothed over the clip so the grade does not flicker.
usage: python grade_rider11.py <dir with the ungraded f-NN.webp> <out dir>
(the ungraded frames are in git, commit fefe3d8: public/images/rider11)"""
import sys, os, colorsys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

SRC, OUT = sys.argv[1], sys.argv[2]
N = 61
STRENGTH = 0.5   # how much of the whole grade (trousers included) is applied: 0 = the clip as shot, 1 = full match
BLACK, TOE = 0.07, 0.6   # the portrait's black level (its 3rd percentile, ~0.07), where the toe ends
os.makedirs(OUT, exist_ok=True)
ROUGH = 0.10   # local contrast (std of brightness over 7 px) above which a trouser-coloured patch is snow spray
PANTS = dict(h=25.4, s=0.153, v=0.70)   # the portrait's trousers (median hue, saturation, value)

def load(i):
    a = np.asarray(Image.open(f'{SRC}/f-{i:02d}.webp').convert('RGBA')).astype(np.float32) / 255
    return a[..., :3], a[..., 3]

def hsv(rgb):
    mx, mn = rgb.max(-1), rgb.min(-1); d = mx - mn + 1e-6
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return h, d / (mx + 1e-6), mx

def unhsv(h, s, v):
    c = v * s; hp = (h % 360) / 60; x = c * (1 - np.abs(hp % 2 - 1)); z = np.zeros_like(c)
    sec = np.floor(hp).astype(int) % 6
    r = np.choose(sec, [c, x, z, z, x, c]); g = np.choose(sec, [x, c, c, x, z, z]); b = np.choose(sec, [z, z, x, c, c, x])
    return np.stack([r, g, b], -1) + (v - c)[..., None]

def trousers(rgb, al):
    """how much each pixel is trouser, 0..1: the big blue-grey patch of him (his hat, far smaller,
    and the board stay out), feathered; near-white snow on them is left as snow"""
    h, s, v = hsv(rgb)
    m = (al > 0.5) & (h > 195) & (h < 290) & (s > 0.06) & (s < 0.5) & (v > 0.3)
    m = nd.binary_opening(m)
    lb, n = nd.label(m)
    if not n: return np.zeros_like(v), np.zeros_like(v), 0.2, 0.75
    ar = nd.sum(m, lb, range(1, n + 1)); keep = np.isin(lb, 1 + np.where(ar > ar.max() * 0.2)[0])
    near = nd.binary_dilation(keep, iterations=3) & (al > 0.2) & (h > 190) & (h < 295) & (s > 0.04) & (v > 0.25)
    w = nd.gaussian_filter((keep | near).astype(np.float32), 1.0)
    w = w * np.clip((s - 0.04) / 0.05, 0, 1)
    # flying snow is speckled and bright where cloth is smooth: there it is not painted brown but
    # left as snow, only without the clip's blue (cloth: 1 = cloth, 0 = snow)
    rough = np.sqrt(np.maximum(nd.uniform_filter(v * v, 7) - nd.uniform_filter(v, 7) ** 2, 0))
    cloth = nd.gaussian_filter(np.clip((ROUGH - rough) / 0.04, 0, 1), 1.5) * np.clip((0.93 - v) / 0.1, 0, 1)
    return w, cloth, float(np.median(s[keep])), float(np.median(v[keep]))

def stats(rgb, al):
    h, s, v = hsv(rgb); m = al > 0.8
    jac = m & (h > 25) & (h < 65) & (s > 0.45) & (v > 0.35)
    neu = m & (s < 0.2) & (v > 0.3) & (v < 0.95)
    return dict(v=np.median(v[jac]), h=np.median(h[jac]), s=np.median(s[jac]),
                wb=rgb[neu].mean(0) / rgb[neu].mean())

ref = stats(*load(0))
st = [stats(*load(i)) for i in range(1, N)]

def smooth(x, k=7):
    x = np.asarray(x, np.float64); p = k // 2
    xp = np.concatenate([x[:1].repeat(p, 0), x, x[-1:].repeat(p, 0)])
    return np.stack([xp[i:i + k].mean(0) for i in range(len(x))])

exp = smooth([ref['v'] / s['v'] for s in st])          # exposure gain
dh = smooth([ref['h'] - s['h'] for s in st])           # jacket hue shift, degrees
ds = smooth([ref['s'] / s['s'] for s in st])           # jacket saturation gain
wb = smooth([ref['wb'] / s['wb'] for s in st])         # grey balance, per channel

def shoulder(x, knee=0.8):
    # linear up to the knee, then rolls off smoothly into 1 (no clipped snow)
    over = np.maximum(x - knee, 0); r = 1 - knee
    return np.where(x < knee, x, knee + r * (1 - np.exp(-over / r)))

for i in range(1, N):
    rgb, al = load(i); k = i - 1
    src = rgb
    lin = rgb ** 2.2
    lin = lin * (1 + (wb[k] - 1) * 0.7)[None, None, :]   # most of the warm balance, not all: his trousers stay grey
    lin = lin * exp[k] ** 2.2
    rgb = shoulder(np.clip(lin, 0, None) ** (1 / 2.2))
    # the clip's blacks are milky (video): a toe takes its darkest tones down to the portrait's,
    # fading out by the midtones so the jacket stays where it is
    blk = np.percentile(rgb.mean(-1)[al > 0.8], 3); drop = max(blk - BLACK, 0)
    f = np.where(rgb < blk, rgb / max(blk, 1e-3), np.clip((TOE - rgb) / (TOE - blk), 0, 1) ** 1.5)
    rgb = np.clip(rgb - drop * f, 0, None)
    h, s, v = hsv(np.clip(rgb, 0, 1))
    w = np.clip(1 - np.abs(h - 38) / 30, 0, 1) * np.clip((s - 0.25) / 0.2, 0, 1)   # how much a pixel is jacket yellow
    h2 = h + dh[k] * w; s2 = np.clip(s * (1 + (ds[k] - 1) * w), 0, 1)
    rgb = unhsv(h2, s2, v)
    # trousers: the portrait's sand brown, keeping each fold's own light and shade
    w, cloth, ps, pv = trousers(rgb, al)
    h, s, v = hsv(rgb)
    brown = unhsv(np.full_like(h, PANTS['h']), np.clip(s * PANTS['s'] / ps, 0, 0.4) * (0.12 + 0.88 * cloth),
                  np.clip(v * (1 + (PANTS['v'] / pv - 1) * cloth), 0, 1))
    rgb = rgb + (brown - rgb) * w[..., None]
    rgb = src + (np.clip(rgb, 0, 1) - src) * STRENGTH
    out = np.dstack([np.clip(rgb, 0, 1), al]) * 255
    Image.fromarray(out.round().astype(np.uint8), 'RGBA').save(f'{OUT}/f-{i:02d}.webp', quality=88, method=6)
    print(i, 'exp %.2f hue %+.1f sat %.2f wb %s' % (exp[k], dh[k], ds[k], np.round(wb[k], 3)))
