"""Wojtek's boardslide for the site, from the tracked mattes: each frame turned so his board lies
flat, brought to one size, cropped. From the moment he is on the rail, his whole board (cut from
frame 95, the one frame where all of it shows) is laid under his boots, along the line they stand on.
Reads full/NNN.jpg (the clip's frames), mask2/NNN.png (him and his board), maskr/NNN.png (him
alone) and maskb/NNN.png (his board alone), made by slide_sam2.py and slide_vitmatte.py.
-> web/s-NN.webp + web/meta.json (w, h, contact x/y of each file; air = not yet on the rail)"""
import cv2, numpy as np, json, os, sys
from PIL import Image
FR = list(range(87, 120, 2)); LAND = 95; OUT = 0.62
LAY = False   # lay the landing frame's board under his boots on the rail? No: SAM 2 tracks his own board whole (nose and tail) in every frame, and the laid one came out too long once he turns   # (in 85 he is still half out of the picture)
os.makedirs('web', exist_ok=True)
def load(i):
    f = cv2.imread(f'full/{i:03d}.jpg').astype(np.float32); a = cv2.imread(f'mask2/{i:03d}.png', 0).astype(np.float32) / 255
    a = np.clip((a - 0.3) / 0.45, 0, 1)
    # loose specks of snow the matte kept: only he stays
    n, lb, st, _ = cv2.connectedComponentsWithStats((a > 0.5).astype(np.uint8))
    if n > 2:
        big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA])); keep = (lb == big).astype(np.uint8)
        a *= cv2.dilate(keep, np.ones((9, 9), np.uint8))
    # the same matte without his board (maskr): on the rail the board is the laid one alone
    ar = np.clip((cv2.imread(f'maskr/{i:03d}.png', 0).astype(np.float32) / 255 - 0.3) / 0.45, 0, 1) * (a > 0)
    return f, a, ar
def line(a, ar):
    b = a > 0.5; ys, xs = np.where(b); bh = ys.max() - ys.min(); s = bh / 1100
    cols = {x: np.where(b[:, x])[0].max() for x in range(xs.min(), xs.max() + 1) if b[:, x].any()}
    X = np.array([x for x, y in cols.items() if y > ys.max() - 0.13 * bh]); Y = np.array([cols[x] for x in X])
    k, c = np.polyfit(X, Y, 1); r = Y - (k * X + c); sel = np.abs(r) <= np.percentile(np.abs(r), 75) + 1; k, c = np.polyfit(X[sel], Y[sel], 1)
    # his feet: where he is still there a boot's height above that line
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]; pe = (yy - (k * xx + c)) / np.hypot(1, k)
    fx = np.where(((ar > 0.5) & (np.abs(pe + 80 * s) < 6 * s)).any(0))[0]   # (above the board and the bindings; on him alone: the board's tail curls up that high)
    return k, c, s, float(fx.min()), float(fx.max()), float(np.sqrt(b.sum()))
D = {i: load(i) for i in FR}; L = {i: line(D[i][1], D[i][2]) for i in FR}
sm = lambda v, w=5: np.convolve(np.pad(v, w // 2, mode='edge'), np.ones(w) / w, mode='valid')
slide = [i for i in FR if i >= LAND]; air = [i for i in FR if i < LAND]
ang = {i: float(np.degrees(np.arctan(L[i][0]))) for i in FR}
sa = sm(np.array([ang[i] for i in slide])); fwv = sm(np.array([L[i][4] - L[i][3] for i in slide]))
size = sm(np.array([L[i][5] for i in FR]), 5); size = dict(zip(FR, size))
A = dict(zip(slide, sa)); FW = dict(zip(slide, fwv))
# the board, from the landing frame: everything of him within a board's thickness of its underside
f95, a95, _ = D[LAND]; k, c, s95, xl, xr, _ = L[LAND]; yy, xx = np.mgrid[0:1920, 0:1080]; pe = (yy - (k * xx + c)) / np.hypot(1, k)
# (and all of the board's own mask, maskb: its tail curls up out of that band)
ba = a95 * np.maximum(np.clip((pe + 60 * s95) / (8 * s95), 0, 1), cv2.imread(f'maskb/{LAND:03d}.png', 0).astype(np.float32) / 255); prop = np.dstack([f95, ba * 255])
m95 = np.array([(xl + xr) / 2, k * (xl + xr) / 2 + c]) + np.array([k, -1]) / np.hypot(1, k) * 16 * s95  # on its top face, between his boots
meta = []; CAN = 1500
for n, i in enumerate(FR):
    f, a, ar = D[i]; k, c, s, xl, xr, _ = L[i]; rgba = np.dstack([f, (ar if LAY and i > LAND else a) * 255])
    if i != LAND:
        fwi = FW[i] if i in FW else xr - xl; ai = A[i] if i in A else ang[i]
        q = size[i] / size[LAND]   # the board keeps its length against him (by the width of his stance it shrank as he turned, and its tail went under his boot)
        th = np.radians(ai - ang[LAND]); mi = np.array([(xl + xr) / 2, k * (xl + xr) / 2 + c])
        R = q * np.array([[np.cos(th), -np.sin(th)], [np.sin(th), np.cos(th)]]); T = mi - R @ m95
        pw = cv2.warpAffine(prop, np.hstack([R, T[:, None]]).astype(np.float32), (1080, 1920), flags=cv2.INTER_LINEAR)
        pa = pw[..., 3:] / 255 * (LAY and i > LAND); ra = rgba[..., 3:] / 255; oa = ra + pa * (1 - ra)   # (in the air his own board shows whole: nothing laid)
        rgb = (rgba[..., :3] * ra + pw[..., :3] * pa * (1 - ra)) / np.maximum(oa, 1e-4); rgba = np.dstack([rgb, oa * 255])
        con = mi + np.array([-k, 1]) / np.hypot(1, k) * 16 * s95 * q * LAY   # the underside of the laid board (or of his own: the line itself)
        rot = A[i] if i in A else ang[LAND] * (n / max(1, len(air)))   # in the air he turns into the angle he lands at
    else:
        con = np.array([(xl + xr) / 2, k * (xl + xr) / 2 + c]); rot = A[i]
    # colours at the soft edge from inside him, a touch of the site's light
    al = rgba[..., 3] / 255; col = rgba[..., :3]
    ins = cv2.GaussianBlur(col * al[..., None], (0, 0), 3) / (cv2.GaussianBlur(al, (0, 0), 3)[..., None] + 1e-4)
    e = (np.clip((0.95 - al) / 0.6, 0, 1) * (al > 0.01))[..., None]; col = col * (1 - e) + ins * e
    col = (np.clip(col / 255 * 1.04 + 0.015, 0, 1) ** 0.95) * 255
    z = OUT * size[LAND] / size[i]
    M = cv2.getRotationMatrix2D((float(con[0]), float(con[1])), rot, z); M[:, 2] += (CAN / 2 - con[0], CAN * 0.8 - con[1])
    o = cv2.warpAffine(np.dstack([col, al * 255]).astype(np.float32), M, (CAN, CAN), flags=cv2.INTER_AREA if z < 0.7 else cv2.INTER_LINEAR)
    ys, xs = np.where(o[..., 3] > 6); x0, y0, x1, y1 = xs.min() - 3, ys.min() - 3, xs.max() + 4, ys.max() + 4
    crop = np.clip(o[y0:y1, x0:x1], 0, 255).astype(np.uint8)
    Image.fromarray(np.dstack([crop[..., 2::-1], crop[..., 3]]), 'RGBA').save(f'web/s-{n:02d}.webp', quality=86, method=6, alpha_quality=92)
    meta.append(dict(w=int(x1 - x0), h=int(y1 - y0), cx=round(float(CAN / 2 - x0), 1), cy=round(float(CAN * 0.8 - y0), 1), air=int(i < LAND)))
    print(n, i, 'rot', round(rot, 1), 'zoom', round(z, 2), meta[-1], flush=True)
ref = meta[FR.index(LAND)]
json.dump(dict(height=ref['h'], land=FR.index(LAND), frames=meta, source='IMG_7267.mov, frames 85-119, every second one'), open('web/meta.json', 'w'))
print(sum(os.path.getsize(f'web/s-{n:02d}.webp') for n in range(len(FR))) // 1024, 'KB')
# contact sheet on the site's light, contact points lined up
H = 700; sheet = np.full((H * 2, 430 * 9, 3), (246, 243, 240), np.uint8)
for n in range(len(FR)):
    im = np.array(Image.open(f'web/s-{n:02d}.webp').convert('RGBA')).astype(np.float32); m = meta[n]
    ox = (n % 9) * 430 + 215 - int(m['cx'] * 0.6); oy = (n // 9) * H + 640 - int(m['cy'] * 0.6)
    im = cv2.resize(im, None, fx=0.6, fy=0.6, interpolation=cv2.INTER_AREA); h, w = im.shape[:2]
    y0, x0 = max(0, oy), max(0, ox); reg = sheet[y0:oy + h, x0:ox + w].astype(np.float32); src = im[y0 - oy: y0 - oy + reg.shape[0], x0 - ox: x0 - ox + reg.shape[1]]
    al = src[..., 3:] / 255; sheet[y0:oy + h, x0:ox + w] = (reg * (1 - al) + src[..., 2::-1] * al).astype(np.uint8)
    cv2.line(sheet, ((n % 9) * 430, (n // 9) * H + 640), ((n % 9) * 430 + 430, (n // 9) * H + 640), (95, 68, 43), 2)
cv2.imwrite('sheet.jpg', sheet)
