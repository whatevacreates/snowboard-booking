"""Wojtek's portrait on the first screen (rider11 f-00) from a new cutout of the same photo.
The cutout is scaled and placed so that he stands exactly where the frame before it had him
(the scale and offset are found by matching his head and jacket), then cropped to that frame's
size, so rider11-meta.json stays as it is.
  sips -s format png wojtek_cutout --out new.png      (the Photoshop file, flattened)
  uv run --with opencv-python-headless --with numpy python tools/portrait_cutout.py new.png"""
import cv2, numpy as np, sys
OUT = 'public/images/rider11/f-00.webp'
old = cv2.imread(OUT, cv2.IMREAD_UNCHANGED)
new = cv2.imread(sys.argv[1], cv2.IMREAD_UNCHANGED)

def onwhite(im):
    a = im[..., 3:].astype(np.float32) / 255
    return (im[..., :3] * a + 255 * (1 - a)).astype(np.uint8)

M = 20  # the template starts this far inside the old frame: head and jacket, no soft edge
t = onwhite(old)[M:470, M:230]
nw = onwhite(new)
best = (-1.0, 1.0, (0, 0))
for s in np.arange(0.5, 1.2, 0.002):
    r = cv2.resize(nw, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    if r.shape[0] < t.shape[0] or r.shape[1] < t.shape[1]: continue
    _, v, _, loc = cv2.minMaxLoc(cv2.matchTemplate(r, t, cv2.TM_CCOEFF_NORMED))
    if v > best[0]: best = (v, s, loc)
v, s, (lx, ly) = best
assert v > 0.95, f'the new cutout does not match the old frame (score {v:.3f})'
tx, ty = lx - M, ly - M  # the old frame's corner inside the scaled cutout
r = cv2.resize(new, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
h, w = old.shape[:2]
out = np.zeros((h, w, 4), np.uint8)
ys, xs = max(ty, 0), max(tx, 0)
part = r[ys:ty + h, xs:tx + w]
out[ys - ty:ys - ty + part.shape[0], xs - tx:xs - tx + part.shape[1]] = part
# nothing of him may be cut off by the old frame's edges
ay, ax = np.where(r[..., 3] > 8)
assert ax.min() >= tx and ax.max() < tx + w and ay.min() >= ty and ay.max() < ty + h, 'the cutout is larger than the frame'
cv2.imwrite(OUT, out, [cv2.IMWRITE_WEBP_QUALITY, 92])
print(f'score {v:.4f}, scale {s:.3f}, offset {tx},{ty} -> {OUT}')
