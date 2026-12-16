"""Wojtek tapping the letters (IMG_5458, 5.8 s + frames 46-106 at 24 fps, matted by seg.py, clean.py,
helmet.py): graded, edges softened, cropped per frame -> web/t-NN.webp + web/meta.json.
meta: src = source frame size; scale = size of the files against the source;
frames[i] = [x, y, w, h] of the file in source pixels, foot = lowest point of the board (source px),
nose/tail = ends of the board (source px, or null)."""
import cv2, numpy as np, os, json
from PIL import Image
F0, F1 = 46, 106; S = 0.62
os.makedirs('web', exist_ok=True); meta = []
for k, i in enumerate(range(F0, F1 + 1)):
    f = cv2.imread(f'full/{i:03d}.jpg'); a = cv2.imread(f'cmask/{i:03d}.png', 0).astype(np.float32) / 255
    a = cv2.GaussianBlur(a, (0, 0), 0.8); a[a < 0.02] = 0
    # light: overcast footage up to the site's bright snow light, a touch warmer than the snow
    v = f.astype(np.float32) / 255
    v = np.clip(v * 1.08 + 0.02, 0, 1) ** 0.88
    # edges: whatever snow is left in the soft rim turns to the site's white, not grey
    rim = np.clip((1 - a) * 3, 0, 1) * (a > 0)
    v = v * (1 - rim[..., None] * 0.6) + np.array([0.97, 0.95, 0.93])[None, None] * rim[..., None] * 0.6
    ys, xs = np.where(a > 0.04); x0, y0, x1, y1 = xs.min() - 4, ys.min() - 4, xs.max() + 5, ys.max() + 5
    # the board: red pixels in the matte
    hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV)
    red = (((hsv[..., 0] < 8) | (hsv[..., 0] > 170)) & (hsv[..., 1] > 110) & (hsv[..., 2] > 70) & (a > 0.5)).astype(np.uint8)
    red = cv2.morphologyEx(red, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    ry, rx = np.where(red > 0)
    nose = tail = None
    if len(rx) > 300:
        pts = np.stack([rx, ry], 1).astype(np.float32); mean = pts.mean(0)
        _, _, vt = np.linalg.svd(pts - mean, full_matrices=False); d = vt[0]; pr = (pts - mean) @ d
        e0, e1 = mean + d * np.percentile(pr, 1), mean + d * np.percentile(pr, 99)
        nose, tail = sorted([e0.tolist(), e1.tolist()], key=lambda p: p[0])  # left end, right end
    foot = [float(xs[ys == ys.max()].mean()), float(ys.max())]
    w8 = a[a > 0.04]; cen = [float((xs * w8).sum() / w8.sum()), float((ys * w8).sum() / w8.sum())]
    crop = np.dstack([v[y0:y1, x0:x1, ::-1] * 255, a[y0:y1, x0:x1, None] * 255]).astype(np.uint8)
    im = Image.fromarray(crop, 'RGBA'); im = im.resize((max(2, round(im.width * S)), max(2, round(im.height * S))), Image.LANCZOS)
    im.save(f'web/t-{k:02d}.webp', quality=86, method=6, alpha_quality=90)
    r = lambda p: None if p is None else [round(p[0]), round(p[1])]
    meta.append(dict(box=[int(x0), int(y0), int(x1 - x0), int(y1 - y0)], foot=r(foot), c=r(cen)))
# the centre of mass jumps a little where the matte loses his board in the snow: smooth it
c = np.array([m['c'] for m in meta], np.float32)
for j in range(2):
    c[:, j] = np.convolve(np.pad(c[:, j], 2, mode='edge'), np.ones(5) / 5, mode='valid')
for m, cc in zip(meta, c): m['c'] = [round(float(cc[0])), round(float(cc[1]))]
json.dump(dict(src=[1080, 1920], scale=S, frames=meta), open('web/meta.json', 'w'))
print(sum(os.path.getsize(f'web/t-{k:02d}.webp') for k in range(len(meta))) // 1024, 'KB')
for k, m in enumerate(meta): print(k, F0 + k, m['box'], m['foot'], m['c'])
