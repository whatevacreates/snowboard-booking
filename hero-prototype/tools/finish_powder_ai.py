"""Finish the powder cutouts for the site: lifted to the site's white, wide soft edges that fade
to white, twigs at the edges gone, cropped per frame. Twice the size: the look is worked out on the
video's own pixels, the detail comes from the AI-upscaled frames (sr2/, Real-ESRGAN general x4v3,
halved). raw/ + sr2/ -> web3/"""
import cv2, numpy as np, os, json
from PIL import Image
N = 44; UP = 2
WHITE = np.array([247, 242, 238], np.float32)  # BGR of the site's snow white
os.makedirs('web3', exist_ok=True); meta = []; pix = 0; FAR = 22
import sys; ONLY = [int(x) for x in sys.argv[1:]]
ell = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(r) | 1, int(r) | 1))
G = lambda x, s: cv2.GaussianBlur(x, (0, 0), s)
for k in range(N):
    if ONLY and k not in ONLY: continue
    src = cv2.imread(f'raw/{k:02d}.png')
    bgr = cv2.bilateralFilter(src, 7, 18, 5).astype(np.float32)   # the video's compression grain
    a = cv2.imread(f'raw/{k:02d}a.png', 0).astype(np.float32) / 255
    f16 = bgr; chroma = f16.max(2) - f16.min(2); lum = f16.mean(2)
    # --- shape and its soft edge, scaled to how big the cloud is in this frame
    shape = (a > 0.2).astype(np.uint8)
    area = max(1.0, float(shape.sum())); R = np.sqrt(area)
    shape = cv2.morphologyEx(shape, cv2.MORPH_OPEN, ell(np.clip(R / 14, 5, 21)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(shape)
    if n > 2:
        big = st[1:, cv2.CC_STAT_AREA].max(); shape = ((st[lab, cv2.CC_STAT_AREA] > 0.04 * big) & (lab > 0)).astype(np.uint8)
    sf = shape.astype(np.float32)
    e = np.clip(R / 9, 7, 46)                                    # width of the fade
    inner = cv2.erode(shape, ell(e)).astype(np.float32)
    feather = np.clip(G(np.maximum(inner, G(sf, e * 0.2) * 0.5), e * 0.55) * 1.3, 0, 1) ** 1.15
    # --- Wojtek: his jacket and board are the only coloured things; dark bits touching them are him
    jac = cv2.morphologyEx(((chroma > 17) & (lum > 80)).astype(np.uint8) * cv2.dilate(shape, ell(25)), cv2.MORPH_OPEN, ell(5))
    nj, lj, sj, _ = cv2.connectedComponentsWithStats(jac)
    rider = np.zeros_like(sf)
    if nj > 1:
        bj = 1 + int(np.argmax(sj[1:, cv2.CC_STAT_AREA]))
        if sj[bj, cv2.CC_STAT_AREA] > 120:
            body = (lj == bj).astype(np.uint8); r = max(9, 0.8 * np.sqrt(sj[bj, cv2.CC_STAT_AREA]))
            reach = cv2.dilate(body, ell(2 * r))
            body = np.maximum(body, (((lum < 120) | (chroma > 22)) & (reach > 0)).astype(np.uint8))
            body = cv2.morphologyEx(body, cv2.MORPH_CLOSE, ell(r * 0.6))
            nb_, lb_, _, _ = cv2.connectedComponentsWithStats(body); ids = np.unique(lb_[lj == bj]); body = np.isin(lb_, ids[ids > 0]).astype(np.uint8)
            rider = np.clip(G(cv2.dilate(body, ell(5)).astype(np.float32), 2.5) * 1.2, 0, 1)
    # --- light: grey powder up to the site's white, Wojtek a little brighter
    v = bgr / 255
    snow = np.clip(v / 0.80, 0, 1) ** 0.72                        # the footage's snow sits near 0.8
    l = snow.mean(2, keepdims=True); snow = l + (snow - l) * 0.55
    snow = snow * 255 * 0.9 + WHITE * 0.1
    man = np.clip(v / 0.9, 0, 1) ** 0.8 * 255
    # darker-than-the-snow things in the fade (twigs, rocks, the wall of the kicker) are painted out
    nb = cv2.medianBlur(snow.max(2).astype(np.uint8), 31).astype(np.float32); local = G(cv2.dilate(nb, ell(9)), 12)
    dark = np.clip((local - snow.mean(2) - 12) / 16, 0, 1) * np.clip((0.9 - feather) / 0.35, 0, 1)
    flat = G(cv2.medianBlur(snow.astype(np.uint8), 41).astype(np.float32), 8)
    snow = snow * (1 - dark[..., None]) + np.maximum(flat, WHITE * 0.96) * dark[..., None]
    # thin dark things anywhere in the snow (branches, flying rock): closed over with the snow beside them
    sl = snow.mean(2); hat = cv2.morphologyEx(sl, cv2.MORPH_CLOSE, ell(13)) - sl
    W_ = sl.shape[1]
    bulk = (((cv2.morphologyEx(sl, cv2.MORPH_CLOSE, ell(71)) - sl) > 16) & (sl < 168)).astype(np.uint8)      # thick dark things: him, not branches
    bulk = cv2.dilate(cv2.morphologyEx(bulk, cv2.MORPH_OPEN, ell(7)), ell(15))
    nb2, lb2, sb2, _ = cv2.connectedComponentsWithStats(bulk); junk = np.zeros_like(sf)
    if nb2 > 1:
        xr = np.clip((W_ - 1 - np.arange(W_, dtype=np.float32)) / 140, 0, 1)[None, :] * np.ones_like(sf)
        hit = [k2 for k2 in range(1, nb2) if rider[lb2 == k2].max() > 0.5 or (feather[lb2 == k2].mean() > 0.7 and xr[lb2 == k2].mean() > 0.8)]
        junk = G(cv2.dilate(((lb2 > 0) & ~np.isin(lb2, hit)).astype(np.uint8), ell(9)).astype(np.float32), 5)   # branches, the kicker's wall
        bulk = np.isin(lb2, hit).astype(np.uint8)
    bulk = bulk.astype(np.float32)
    snow = snow * (1 - junk[..., None]) + np.maximum(G(cv2.morphologyEx(snow, cv2.MORPH_CLOSE, ell(61)), 12), WHITE * 0.93) * junk[..., None]
    thin = (G(cv2.dilate(np.clip((hat - 14) / 12, 0, 1), ell(5)), 2) * (1 - G(bulk, 3)))[..., None]
    snow = snow * (1 - thin) + np.maximum(G(cv2.morphologyEx(snow, cv2.MORPH_CLOSE, ell(13)), 3), snow) * thin
    rgb = snow * (1 - rider[..., None]) + man * rider[..., None]
    # --- the thinner the snow, the whiter
    edge = ((1 - feather) ** 0.8 * (1 - rider))[..., None] * 0.9
    rgb = rgb * (1 - edge) + WHITE * edge
    A = np.clip(np.maximum(feather * np.clip(a * 1.6, 0, 1) * (1 - 0.92 * junk * (feather < 0.97)), rider * G(sf, 3)), 0, 1)
    hh, ww = A.shape; xx = np.arange(ww, dtype=np.float32)[None, :]; yy = np.arange(hh, dtype=np.float32)[:, None]
    sm = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
    rim = sm((ww - 1 - xx) / 110) * sm(xx / 30) * sm(yy / 30) * sm((hh - 1 - yy) / 60)   # the video ends at the right: fade, do not cut
    A = A * np.maximum(rim, rider * sm((ww - 1 - xx) / 12)); rgb = rgb * rim[..., None] ** 0.5 + WHITE * (1 - rim[..., None] ** 0.5) * (1 - rider[..., None]) + rgb * (1 - rim[..., None] ** 0.5) * rider[..., None]
    # --- bigger, cropped to what is there
    # once he is down on the snow, what lies beside him low in the frame is the forest floor (logs,
    # twigs, cut-off drifts): let his powder end before it; the site's own mist takes over there
    if k >= 30 and rider.sum() > 50:
        cyr = float((yy * rider).sum() / rider.sum()); cxr = float((xx * rider).sum() / rider.sum())
        band = sm((yy - (cyr - 0.07 * hh)) / (0.09 * hh)) * sm((np.abs(xx - cxr) - 0.17 * hh) / (0.12 * hh))
        A = A * (1 - band * (1 - rider) * min(1.0, (k - 29) / 4))
    H, W = A.shape; W2, H2 = int(W * UP), int(H * UP)
    up = lambda m, i=cv2.INTER_CUBIC: cv2.resize(m, (W2, H2), interpolation=i)
    hi = cv2.imread(f'sr2/{k:02d}.png').astype(np.float32)
    rgb = up(rgb); A = up(A); r2 = np.clip(up(rider), 0, 1)[..., None]
    painted = np.clip(up(np.maximum(np.maximum(dark, junk), thin[..., 0])), 0, 1)[..., None]
    # Wojtek: the upscaled picture itself, with his light
    man2 = np.clip(hi / 255 / 0.9, 0, 1) ** 0.8 * 255
    # snow: the look from above + the fine grain of the upscaled picture (not where things were painted out)
    grain = (hi - G(hi, 4)).mean(2, keepdims=True)
    snow2 = rgb + grain * 0.75 * (1 - painted) * np.clip(up(feather), 0, 1)[..., None] ** 0.5
    rgb = np.clip(snow2 * (1 - r2) + man2 * r2, 0, 255)
    A = np.clip(A, 0, 1); A[A < 0.012] = 0
    ys, xs = np.where(A > 0)
    x0, y0, x1, y1 = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1) if len(xs) else (0, 0, 2, 2)
    out = np.dstack([rgb[..., ::-1], A[..., None] * 255]).astype(np.uint8)[y0:y1, x0:x1]
    im = Image.fromarray(out, 'RGBA')
    if k < FAR: im = im.resize((max(2, im.width // 2), max(2, im.height // 2)), Image.LANCZOS)  # he is far away and small on screen: half the pixels do
    im.save(f'web3/p-{k:02d}.webp', quality=88, method=6, alpha_quality=90); pix += im.width * im.height * 4
    meta.append([x0, y0, x1 - x0, y1 - y0])
if not ONLY: json.dump(dict(w=W2, h=H2, frames=meta), open('web3/meta.json', 'w'))
print(W2, H2, pix // 2**20, 'MB decoded')
