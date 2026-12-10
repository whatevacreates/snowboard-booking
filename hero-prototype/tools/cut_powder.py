"""Cut Wojtek and his powder out of IMG_3179 (frames 30-80 at 30 fps): stabilise each frame on the
first frames' background, take what differs from that background, fill the rider's body, feather."""
import cv2, numpy as np, os, json
from PIL import Image
F0, F1 = 30, 77
PADB = 420
rd = lambda i: cv2.imread(f'full/{i:03d}.jpg')
plate = rd(14)
plate = cv2.copyMakeBorder(plate, 0, PADB, 0, 0, cv2.BORDER_REPLICATE)
plate[-PADB-40:] = cv2.GaussianBlur(plate, (0, 0), 25)[-PADB-40:]
H, W = plate.shape[:2]
pg = cv2.cvtColor(plate, cv2.COLOR_BGR2GRAY).astype(np.float32)
roi = np.zeros((H, W), np.float32); roi[:int((H-PADB)*0.33), :] = 1   # trees: never covered by the rider
out = []; boxes = []
orb = cv2.SIFT_create(6000); bf = cv2.BFMatcher(cv2.NORM_L2)
roi8 = (roi * 255).astype(np.uint8); kp, dp = orb.detectAndCompute(pg.astype(np.uint8), roi8); prev = np.eye(2, 3, dtype=np.float32);  vel = np.zeros(2, np.float32); inl = None
for i in range(F0, F1 + 1):
    fr = cv2.copyMakeBorder(rd(i), 0, PADB, 0, 0, cv2.BORDER_CONSTANT); g = cv2.cvtColor(fr, cv2.COLOR_BGR2GRAY).astype(np.float32)
    # similarity transform that lines the trees up with the plate (features in the top third only)
    k2, d2 = orb.detectAndCompute(g.astype(np.uint8), roi8)
    M = None
    nm = 0
    if d2 is not None and len(k2) > 20:
        m = [a for a, b in bf.knnMatch(d2, dp, k=2) if a.distance < 0.72 * b.distance]
        nm = len(m)
        if len(m) > 20:
            src = np.float32([k2[x.queryIdx].pt for x in m]); dst = np.float32([kp[x.trainIdx].pt for x in m])
            M, inl = cv2.estimateAffinePartial2D(src, dst, method=cv2.RANSAC, ransacReprojThreshold=2.5)
    ok = M is not None and inl is not None and int(inl.sum()) >= 40 and abs(np.hypot(M[0, 0], M[1, 0]) - 1) < 0.03 and np.abs(M[:, 2] - prev[:, 2]).max() < 60
    if not ok:
        M = prev.copy(); M[:, 2] += vel
    else:
        vel = 0.6 * vel + 0.4 * (M[:, 2] - prev[:, 2])
    prev = M; warp = M
    al = cv2.warpAffine(fr, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    vm = np.ones((H, W), np.float32); vm[-PADB:] = 0
    valid = cv2.warpAffine(vm, M, (W, H), flags=cv2.INTER_LINEAR, borderValue=0)
    d = np.abs(al.astype(np.int16) - plate.astype(np.int16)).max(2).astype(np.float32)
    d = cv2.morphologyEx(d, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17))); d = cv2.GaussianBlur(d, (0, 0), 3) * cv2.erode(valid, np.ones((9, 9), np.uint8))
    core = (d > 26).astype(np.uint8)
    core = cv2.morphologyEx(core, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(core)
    keep = np.zeros_like(core)
    if n > 1:
        big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        near = cv2.dilate((lab == big).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (71, 71)))
        for k in range(1, n):
            if k == big or (st[k, cv2.CC_STAT_AREA] > 300 and near[lab == k].any()):
                keep[lab == k] = 1
    keep = cv2.morphologyEx(keep, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (61, 61)))
    cs, _ = cv2.findContours(keep, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    fill = np.zeros_like(keep); cv2.drawContours(fill, cs, -1, 1, -1)
    region = cv2.GaussianBlur(cv2.dilate(fill, np.ones((41, 41), np.uint8)).astype(np.float32), (0, 0), 22)
    soft = np.clip((d - 6) / 26, 0, 1)                       # thin powder keeps a thin alpha
    a = np.maximum(cv2.GaussianBlur(fill.astype(np.float32), (0, 0), 5), soft) * region
    # Wojtek himself is never see-through: his jacket is the only coloured thing on the snow,
    # so take that blob, add the dark and coloured bits that touch it (gloves, goggles, trousers,
    # board) and make it solid
    f16 = al.astype(np.int16); chroma = f16.max(2) - f16.min(2); lum = f16.mean(2)
    jacket = ((chroma > 19) & (lum > 95)).astype(np.uint8) * cv2.dilate(fill, np.ones((25, 25), np.uint8))
    jacket = cv2.morphologyEx(jacket, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    nj, labj, stj, _ = cv2.connectedComponentsWithStats(jacket)
    if nj > 1:
        bj = 1 + int(np.argmax(stj[1:, cv2.CC_STAT_AREA]))
        if stj[bj, cv2.CC_STAT_AREA] > 150:
            body = (labj == bj).astype(np.uint8)
            r = int(max(9, 0.35 * np.sqrt(stj[bj, cv2.CC_STAT_AREA]))) | 1
            reach = cv2.dilate(body, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1)))
            extra = (((lum < 105) | (chroma > 26)) & (d > 14)).astype(np.uint8) * reach
            body = cv2.morphologyEx(np.maximum(body, extra), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (r, r)))
            cb, _ = cv2.findContours(body, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            solid = np.zeros_like(body); cv2.drawContours(solid, cb, -1, 1, -1)
            a = np.maximum(a, cv2.GaussianBlur(solid.astype(np.float32), (0, 0), 1.6))
    ys, xs = np.where(a > 0.04)
    boxes.append((xs.min(), ys.min(), xs.max(), ys.max()) if len(xs) else None)
    out.append((al, a))
    print(i, ok, nm, int(inl.sum()) if inl is not None else -1, np.round(M[:, 2], 1), round(float(np.hypot(M[0,0], M[1,0])), 4), boxes[-1], flush=True)
np.save('boxes.npy', np.array([b if b else (0, 0, 0, 0) for b in boxes]))
bx = np.array([b for b in boxes if b]); x0, y0, x1, y1 = bx[:, 0].min(), bx[:, 1].min(), bx[:, 2].max(), bx[:, 3].max()
pad = 20; x0, y0, x1, y1 = max(0, x0 - pad), max(0, y0 - pad), min(W, x1 + pad), min(H, y1 + pad)
print('crop', x0, y0, x1, y1, 'of', W, H)
os.makedirs('cut', exist_ok=True)
for k, (al, a) in enumerate(out):
    rgb = cv2.cvtColor(al[y0:y1, x0:x1], cv2.COLOR_BGR2RGB).astype(np.float32)
    # grade to the site's snow: lift the grey powder to the valley's cool white
    rgb = 255 * (rgb / 255) ** 0.86; rgb *= np.array([1.02, 1.04, 1.085]); rgb = np.clip(rgb, 0, 255)
    im = Image.fromarray(np.dstack([rgb, a[y0:y1, x0:x1] * 255]).astype(np.uint8), 'RGBA')
    im.save(f'cut/{k:02d}.png')
json.dump(dict(crop=[int(x0), int(y0), int(x1), int(y1)], src=[W, H], n=len(out)), open('cut/meta.json', 'w'))
