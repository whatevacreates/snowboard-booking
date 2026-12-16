"""Matte Wojtek through IMG_7267 with Segment Anything, box-prompted and tracked frame to frame:
one pass on the whole of him, one on his lower half (it finds the whole board), joined."""
import sys, numpy as np, cv2, time, os
from sambox import sam
os.makedirs('mask2', exist_ok=True)
sig = lambda l: 1 / (1 + np.exp(-np.clip(l * 2, -30, 30)))
def matte(rgb, box, prev=None):
    H, W = rgb.shape[:2]; bx0, by0, bx1, by1 = box; bw, bh = bx1 - bx0, by1 - by0
    out = np.zeros((H, W), np.float32)
    # the whole of him
    x0, y0, x1, y1 = max(0, bx0 - int(.25 * bw)), max(0, by0 - int(.08 * bh)), min(W, bx1 + int(.25 * bw)), min(H, by1 + int(.08 * bh))
    hp = []
    if prev is not None:
        top = (prev > 0.5).astype(np.uint8); top[by0 + int(.2 * bh):] = 0; top = cv2.erode(top, np.ones((21, 21), np.uint8)); pts = np.argwhere(top > 0)[:, ::-1]
        hp = []  # (points on his head pulled the mountains in behind it: the box alone does better)
    m, _ = sam(rgb[y0:y1, x0:x1], [bx0 - x0, by0 - y0, bx1 - x0, by1 - y0], hp); out[y0:y1, x0:x1] = sig(m)
    # his lower half, closer: legs, boots, the whole board
    ys = by0 + int(.52 * bh); x0, y0, x1, y1 = max(0, bx0 - int(.12 * bw)), ys, min(W, bx1 + int(.12 * bw)), min(H, by1 + int(.07 * bh))
    pos, neg = [], []
    if prev is not None:
        # from the last frame's matte (moved with him): points on his legs and board, and on the snow or rail just under the board
        pb = (prev > 0.5).astype(np.uint8); core = cv2.erode(pb, np.ones((15, 15), np.uint8))
        for x in np.linspace(bx0 + .1 * bw, bx1 - .1 * bw, 8).astype(int):
            col = np.where(pb[:, x] > 0)[0]
            if len(col) and col.max() > ys + .25 * (by1 - ys):
                yb = int(col.max()); 
                if yb + 78 < y1: neg.append([x - x0, yb + 78 - y0])   # well under the board: the side of the rail, the snow
            cc = np.where(core[ys:y1, x] > 0)[0]
            if len(cc): pos.append([x - x0, int(cc[len(cc) // 2])])
        # the snow beside his shins, above where the board's ends reach
        rows = np.where(pb[ys:y1].any(1))[0]
        if len(rows):
            yk = ys + int(len(rows) * 0.35); cols = np.where(pb[yk] > 0)[0]
            if len(cols):
                for xx in (cols.min() - 70, cols.max() + 70):
                    if x0 < xx < x1: neg.append([int(xx) - x0, yk - y0])
    m, _ = sam(rgb[y0:y1, x0:x1], [bx0 - x0, 0, bx1 - x0, by1 - y0], pos, neg); low = np.zeros((H, W), np.float32); low[y0:y1, x0:x1] = sig(m)
    ramp = np.clip((np.arange(H) - (ys + .06 * bh)) / (.08 * bh), 0, 1)[:, None]   # only well below the cut
    out = np.maximum(out, low * ramp)
    if prev is not None:
        # he cannot have moved far from where he was a thirtieth of a second ago
        r = int(0.05 * bh) | 1
        out *= cv2.GaussianBlur(cv2.dilate((prev > 0.5).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))).astype(np.float32), (0, 0), 3)
    # one piece (the biggest), small holes filled
    n, lb, st, _ = cv2.connectedComponentsWithStats((out > 0.5).astype(np.uint8))
    if n > 1:
        big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        keep = np.isin(lb, [k for k in range(1, n) if st[k, cv2.CC_STAT_AREA] > 0.03 * st[big, cv2.CC_STAT_AREA]]).astype(np.uint8)
        out *= cv2.GaussianBlur(cv2.dilate(keep, np.ones((7, 7), np.uint8)).astype(np.float32), (0, 0), 1.5)
    # his helmet is one solid shape: close the gaps the pattern on it leaves
    hy = by0 + int(.2 * bh); head = (out[:hy] > 0.5).astype(np.uint8); k = int(.03 * bh) | 1
    closed = cv2.morphologyEx(head, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * k + 1, 2 * k + 1)))
    out[:hy] = np.maximum(out[:hy], cv2.GaussianBlur(closed.astype(np.float32), (0, 0), 1.2) * (closed > 0))
    inv = (out < 0.5).astype(np.uint8); nh, lh, sh, _ = cv2.connectedComponentsWithStats(inv, connectivity=4); area = (out >= 0.5).sum()
    for k in range(1, nh):
        x, y, w, h, ar = sh[k]
        if ar < area * 0.004 and x > 0 and y > 0 and x + w < W and y + h < H: out[lh == k] = 1
    return out
def bbox(m, pad=0.02):
    ys, xs = np.where(m > 0.5); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max(); px, py = int((x1 - x0) * pad) + 6, int((y1 - y0) * pad) + 6
    return [max(0, x0 - px * 2), max(0, y0 - py), min(m.shape[1] - 1, x1 + px * 2), min(m.shape[0] - 1, y1 + py)]
def shift(prev, cur, m):
    ys, xs = np.where(m > 0.5); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    g0 = cv2.cvtColor(prev, cv2.COLOR_RGB2GRAY); g1 = cv2.cvtColor(cur, cv2.COLOR_RGB2GRAY); R = 120
    tpl = g0[y0:y1, x0:x1]; msk = (m[y0:y1, x0:x1] > 0.5).astype(np.uint8) * 255
    a, b = max(0, y0 - R), max(0, x0 - R); win = g1[a: y1 + R, b: x1 + R]
    r = cv2.matchTemplate(win, tpl, cv2.TM_CCORR_NORMED, mask=msk); r[~np.isfinite(r)] = 0
    _, sc, _, loc = cv2.minMaxLoc(r); return b + loc[0] - x0, a + loc[1] - y0, sc
rd = lambda i: cv2.cvtColor(cv2.imread(f'full/{i:03d}.jpg'), cv2.COLOR_BGR2RGB)
START = 95; t0 = time.time(); r0 = rd(START); m0 = matte(r0, [190, 255, 925, 1355])
m0 = matte(r0, bbox(m0)); cv2.imwrite(f'mask2/{START:03d}.png', (m0 * 255).astype(np.uint8)); print(START, 'seed', bbox(m0), round(time.time() - t0, 1), flush=True)
for step, last in ((2, int(sys.argv[2])), (-2, int(sys.argv[1]))):
    pr, pm, i = r0, m0, START
    while (i + step - last) * step <= 0:
        i += step; cur = rd(i); dx, dy, sc = shift(pr, cur, pm); b = bbox(pm)
        b = [int(np.clip(b[0] + dx, 0, 1079)), int(np.clip(b[1] + dy, 0, 1919)), int(np.clip(b[2] + dx, 0, 1079)), int(np.clip(b[3] + dy, 0, 1919))]
        ms = cv2.warpAffine(pm, np.float32([[1, 0, dx], [0, 1, dy]]), (pm.shape[1], pm.shape[0]))
        m = matte(cur, b, ms)
        cv2.imwrite(f'mask2/{i:03d}.png', (m * 255).astype(np.uint8))
        print(i, 'shift', dx, dy, round(sc, 3), 'box', b, 'area', int((m > 0.5).sum()), round(time.time() - t0, 1), flush=True)
        pr, pm = cur, m
