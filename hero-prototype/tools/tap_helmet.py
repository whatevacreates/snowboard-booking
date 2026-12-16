"""Track the top of his helmet backwards from frame 94 (clean matte) to 70 by template matching,
then cut away everything IS-Net took above it (the building behind his head)."""
import cv2, numpy as np, json
ell = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (r | 1, r | 1))
top, cx = 519, 727
g = lambda i: cv2.cvtColor(cv2.imread(f'full/{i:03d}.jpg'), cv2.COLOR_BGR2GRAY)
tpl = g(94)[top - 6: top + 80, cx - 60: cx + 60]; pos = {94: (top, cx)}
y, x = top, cx
for i in range(93, 69, -1):
    im = g(i); R = 90
    y0, x0 = max(0, y - 6 - R), max(0, x - 60 - R)
    win = im[y0: y - 6 + 80 + R, x0: x + 60 + R]
    r = cv2.matchTemplate(win, tpl, cv2.TM_CCOEFF_NORMED); _, sc, _, loc = cv2.minMaxLoc(r)
    y, x = y0 + loc[1] + 6, x0 + loc[0] + 60
    tpl = im[y - 6: y + 80, x - 60: x + 60]  # follow the change in size and light
    pos[i] = (y, x); print(i, y, x, round(sc, 2))
json.dump({k: [int(a), int(b)] for k, (a, b) in pos.items()}, open('helmet.json', 'w'))
for i in range(73, 94):
    m = cv2.imread(f'cmask/{i:03d}.png', 0); y, x = pos[i]
    m[: max(0, y - 4)] = 0
    # and anything up at head height but well left/right of the helmet (snow and roof)
    band = slice(max(0, y - 4), y + 62); cols = np.ones(m.shape[1], bool); cols[max(0, x - 54): x + 54] = False
    m[band, cols] = 0
    # down to the shoulders: snow (cool white) and the roof (grey) go, the beige jacket stays
    f = cv2.imread(f'full/{i:03d}.jpg'); lab = cv2.cvtColor(cv2.GaussianBlur(f, (0, 0), 1.5), cv2.COLOR_BGR2LAB).astype(np.int16)
    L, A, B = lab[..., 0], lab[..., 1] - 128, lab[..., 2] - 128
    bg = (((L > 150) & (B < 3)) | ((np.abs(A) < 4) & (np.abs(B) < 3) & (L > 60))).astype(np.uint8)
    bg = cv2.morphologyEx(bg, cv2.MORPH_OPEN, ell(7))
    zone = np.zeros_like(bg); zone[max(0, y - 4): y + 120] = 1; zone[y + 18: y + 120, max(0, x - 62): x + 62] = 0
    m[(bg > 0) & (zone > 0)] = 0
    head = np.zeros_like(bg); head[max(0, y - 12): y + 75] = 1
    snowish = cv2.morphologyEx(((L > 140) & (B < 3)).astype(np.uint8), cv2.MORPH_OPEN, ell(5))
    m[(snowish > 0) & (head > 0)] = 0   # the helmet is cream (warm); the snow behind it is cool
    m = np.minimum(m, cv2.dilate(cv2.morphologyEx((m > 64).astype(np.uint8), cv2.MORPH_OPEN, ell(11)), ell(3)) * 255)
    n, lb, st, _ = cv2.connectedComponentsWithStats((m > 64).astype(np.uint8))
    if n > 1:
        big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA])); m[(lb != big) & (lb > 0)] = 0
    cv2.imwrite(f'cmask/{i:03d}.png', m)
