"""Clean the IS-Net mattes: drop what IS-Net took from the background (snow, the building
behind his head), keep him, his board and his helmet. -> cmask/NNN.png"""
import sys, os, numpy as np, cv2
os.makedirs('cmask', exist_ok=True)
ell = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (r | 1, r | 1))
for i in range(int(sys.argv[1]), int(sys.argv[2]) + 1):
    f = cv2.imread(f'full/{i:03d}.jpg'); m = cv2.imread(f'mask/{i:03d}.png', 0).astype(np.float32) / 255
    h = cv2.imread(f'hmask/{i:03d}.png', 0).astype(np.float32) / 255
    lab = cv2.cvtColor(cv2.GaussianBlur(f, (0, 0), 1.2), cv2.COLOR_BGR2LAB).astype(np.int16)
    L, A, B = lab[..., 0], lab[..., 1] - 128, lab[..., 2] - 128
    person = cv2.dilate((h > 0.45).astype(np.uint8), ell(9)) > 0
    cool_white = (L > 160) & (B < 1) & (np.abs(A) < 5)
    grey = (L > 55) & (L < 175) & (np.abs(A) < 4) & (np.abs(B) < 3)
    junk = np.zeros_like(cool_white)  # (the building is cut by helmet.py)
    junk = cv2.morphologyEx(junk.astype(np.uint8), cv2.MORPH_OPEN, ell(5))
    keep = ((m > 0.5) & (junk == 0)).astype(np.uint8)
    keep = cv2.morphologyEx(keep, cv2.MORPH_OPEN, ell(7))
    n, lb, st, _ = cv2.connectedComponentsWithStats(keep)
    if n > 1:
        big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        keep = ((lb == big) | ((st[lb, cv2.CC_STAT_AREA] > 0.08 * st[big, cv2.CC_STAT_AREA]) & (lb > 0))).astype(np.uint8)
    # fill only small holes (specks in the matte), not the snow between his legs
    inv = (1 - keep).astype(np.uint8); nh, lh, sh, _ = cv2.connectedComponentsWithStats(inv)
    fill = keep.copy(); area = keep.sum()
    for k in range(1, nh):
        x, y, w, hh, a = sh[k]
        if a < 0.004 * area and x > 0 and y > 0 and x + w < keep.shape[1] and y + hh < keep.shape[0]: fill[lh == k] = 1
    region = cv2.GaussianBlur(cv2.dilate(fill, ell(5)).astype(np.float32), (0, 0), 1.5)
    out = np.clip(m * region, 0, 1)
    out = np.maximum(out, cv2.GaussianBlur(cv2.erode(fill, ell(5)).astype(np.float32), (0, 0), 1.0))  # solid inside
    cv2.imwrite(f'cmask/{i:03d}.png', (out * 255).astype(np.uint8))
