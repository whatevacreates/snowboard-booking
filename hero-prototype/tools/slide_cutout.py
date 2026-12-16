"""Wojtek's boardslide cutout for the site: colours at the soft edge taken from inside him (no sky
or snow showing through), a touch of the site's light, cropped; the line under his board gives its
angle and the point he rests on. -> wojtek-slide.webp + slide-meta.json"""
import cv2, numpy as np, json, os
from PIL import Image
f = cv2.imread('hi/03.jpg'); a = cv2.imread('a03.png', 0).astype(np.float32) / 255
a = np.clip((a - 0.3) / 0.45, 0, 1)  # a firm edge: two or three pixels of softness, no fringe
ys, xs = np.where(a > 0.5)
cols = {}
for x in range(xs.min(), xs.max() + 1):
    c = np.where(a[:, x] > 0.5)[0]
    if len(c) and c.max() > 1150: cols[x] = c.max()
X = np.array(list(cols)); Y = np.array([cols[x] for x in X])
k, b = np.polyfit(X, Y, 1); r = Y - (k * X + b); sel = np.abs(r) < np.percentile(np.abs(r), 80); k, b = np.polyfit(X[sel], Y[sel], 1)
ang = np.degrees(np.arctan(k)); x0b, x1b = X.min(), X.max(); xc = (x0b + x1b) / 2
fa = f.astype(np.float32); A = a[..., None]
inside = cv2.GaussianBlur(fa * A, (0, 0), 3) / (cv2.GaussianBlur(a, (0, 0), 3)[..., None] + 1e-4)
edge = (np.clip((0.95 - a) / 0.6, 0, 1) * (a > 0.01))[..., None]
fa = fa * (1 - edge) + inside * edge
v = np.clip(fa / 255 * 1.04 + 0.015, 0, 1) ** 0.95; fa = v * 255
y0, y1, xa, xb = ys.min() - 6, ys.max() + 8, xs.min() - 6, xs.max() + 8
rgba = np.dstack([fa[..., ::-1], A * 255])[y0:y1, xa:xb].astype(np.uint8)
Image.fromarray(rgba, 'RGBA').save('wojtek-slide.webp', quality=90, method=6, alpha_quality=95)
meta = dict(w=int(xb - xa), h=int(y1 - y0), angle=round(float(ang), 2),
            contact=[round(float(xc - xa), 1), round(float(k * xc + b - y0), 1)],
            board=[round(float(x0b - xa), 1), round(float(x1b - xa), 1)], source='IMG_7267.mov, 1.55 s + 2/60 s')
json.dump(meta, open('slide-meta.json', 'w')); print(meta, os.path.getsize('wojtek-slide.webp') // 1024, 'KB')
