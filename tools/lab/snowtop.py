"""Photographic snow seen from straight above: soft wind drifts, fine granular crust, blue shade, sparkle.
Then a few real rock cut-outs and blurred spruce crowns in the corners (tall, close to the camera).
usage: python3 snow3.py out.png W H seed rocks.png|- """
import sys, math
import numpy as np, cv2

out, W, H, seed = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4])
rocks_path = sys.argv[5] if len(sys.argv) > 5 else '-'
rng = np.random.default_rng(seed)
SUN = np.array([-0.7, -0.45]); SUN /= np.linalg.norm(SUN)       # light from the top-left
SH = -SUN                                                         # shadows to the bottom-right

def smooth(scale, h=H, w=W):
    """smooth noise ~N(0,1) with features about `scale` px, made at low res and scaled up."""
    sw, sh = max(4, int(w / scale) + 3), max(4, int(h / scale) + 3)
    n = rng.standard_normal((sh, sw)).astype(np.float32)
    n = cv2.resize(n, (int(sw * scale), int(sh * scale)), interpolation=cv2.INTER_CUBIC)[:h, :w]
    n = cv2.GaussianBlur(n, (0, 0), scale * 0.35)
    return (n - n.mean()) / (n.std() + 1e-6)

def grain(sigma):
    n = rng.standard_normal((H, W)).astype(np.float32)
    n = cv2.GaussianBlur(n, (0, 0), sigma)
    return n / (n.std() + 1e-6)

# ---- height: big soft drifts shaped by wind, then ever finer crust
drift = 0.9 * smooth(700) + 0.5 * smooth(300)
# wind: stretch a mid-scale noise along the wind so the drifts lean one way
P = int(max(W, H) * 0.45)
mid = smooth(90, H + 2 * P, W + 2 * P)
M = cv2.getRotationMatrix2D(((W + 2 * P) / 2, (H + 2 * P) / 2), -28, 1.0)
k = np.zeros((1, 61), np.float32); k[:] = 1 / 61
mid = cv2.warpAffine(mid, M, (W + 2 * P, H + 2 * P))
mid = cv2.filter2D(mid, -1, k)
mid = cv2.warpAffine(mid, cv2.invertAffineTransform(M), (W + 2 * P, H + 2 * P))[P:P + H, P:P + W]
mid /= mid.std() + 1e-6
crust = 0.35 * grain(2.2) + 0.4 * grain(1.2) + 0.3 * grain(0.7)
# clumping: grains gather into small lumps (like the reference photo)
lumps = np.clip(grain(2.4) * 0.8 + 0.2, 0, None) ** 1.5
hgt = drift * 60 + mid * 10 + crust * 1.0 + lumps * 1.2

def light(h):
    gx = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3) / 8; gy = cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3) / 8
    nz = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1)
    # sun low in the sky: strong slope response
    s = (-gx * SUN[0] - gy * SUN[1]) * nz * 1.0 + nz * 0.45
    return s

big_l = light(drift * 60 + mid * 10)
fine_l = light(crust * 1.0 + lumps * 1.2)
L = 0.9 + 0.32 * (big_l - big_l.mean()) + 0.1 * (fine_l - fine_l.mean())
# little cavities between grains stay blue (ambient occlusion)
ao = cv2.GaussianBlur(crust, (0, 0), 2.5) - crust
L -= 0.03 * np.clip(ao, 0, None)
L = np.clip(L, 0, 1.15)

# colour ramp taken from the reference: deep shade blue -> pale blue -> white
ramp_x = np.array([0.0, 0.35, 0.7, 1.0, 1.15], np.float32)
ramp = np.array([[200, 182, 160], [228, 218, 206], [247, 242, 238], [252, 249, 247], [255, 255, 255]], np.float32)  # BGR, main site's whites and mist blue
img = np.zeros((H, W, 3), np.float32)
for c in range(3):
    img[..., c] = np.interp(L, ramp_x, ramp[:, c])

# sparkle: single ice crystals catching the sun on lit faces
sp = (rng.random((H, W)) > 0.9985) & (fine_l > np.percentile(fine_l, 70))
spk = cv2.GaussianBlur(sp.astype(np.float32), (0, 0), 0.55) * 3.5
img += spk[..., None] * np.array([12, 12, 12], np.float32)

# ---- objects
layer = np.zeros((H, W, 3), np.float32); alpha = np.zeros((H, W), np.float32)
shadow = np.zeros((H, W), np.float32)

def paste(rgb, a, x0, y0):
    hh, ww = a.shape
    xa, ya, xb, yb = max(0, x0), max(0, y0), min(W, x0 + ww), min(H, y0 + hh)
    if xa >= xb or ya >= yb: return
    aa = a[ya - y0:yb - y0, xa - x0:xb - x0][..., None]
    layer[ya:yb, xa:xb] = layer[ya:yb, xa:xb] * (1 - aa) + rgb[ya - y0:yb - y0, xa - x0:xb - x0] * aa
    alpha[ya:yb, xa:xb] = np.maximum(alpha[ya:yb, xa:xb], aa[..., 0])

def cast(a, x0, y0, length, soft, strength=1.0):
    hh, ww = a.shape; pad = int(length + soft * 3) + 4
    big = np.zeros((hh + 2 * pad, ww + 2 * pad), np.float32); big[pad:pad + hh, pad:pad + ww] = a
    acc = np.zeros_like(big)
    for i in range(16):
        t = length * i / 15
        Mt = np.float32([[1, 0, SH[0] * t], [0, 1, SH[1] * t]])
        acc = np.maximum(acc, cv2.warpAffine(big, Mt, big.shape[::-1]) * (1 - 0.5 * i / 15))
    acc = cv2.GaussianBlur(acc, (0, 0), soft) * strength
    X0, Y0 = x0 - pad, y0 - pad
    xa, ya, xb, yb = max(0, X0), max(0, Y0), min(W, X0 + big.shape[1]), min(H, Y0 + big.shape[0])
    if xa < xb and ya < yb:
        shadow[ya:yb, xa:xb] = np.maximum(shadow[ya:yb, xa:xb], acc[ya - Y0:yb - Y0, xa - X0:xb - X0])

# rocks: real photographed cut-outs (RGBA), a few, near the edges
# rocks: real photographed cut-outs, given as file:fx:fy:width-fraction:flip,... (a few, near the edges)
if rocks_path != '-':
    for spec in rocks_path.split(','):
        f, fx, fy, fw, flip = spec.split(':'); fx, fy, fw = float(fx), float(fy), float(fw)
        r = cv2.imread(f, cv2.IMREAD_UNCHANGED).astype(np.float32)
        if flip == '1': r = r[:, ::-1].copy()
        tw = int(W * fw); th = int(r.shape[0] * tw / r.shape[1])
        r = cv2.resize(r, (tw, th), interpolation=cv2.INTER_AREA if tw < r.shape[1] else cv2.INTER_CUBIC)
        a = r[..., 3] / 255
        x0, y0 = int(fx * W - tw / 2), int(fy * H - th / 2)
        cast(a, x0, y0, tw * 0.12, tw * 0.035, 0.95)
        paste(r[..., :3], a, x0, y0)

def spruce_crown(R, blur):
    """a snow-loaded spruce crown seen from above, close to the camera (so out of focus)."""
    S = int(R * 2.4) | 1; o = S / 2
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32); dx, dy = xx - o, yy - o
    d = np.hypot(dx, dy); th = np.arctan2(dy, dx)
    nb = int(rng.integers(9, 14))
    rgb = np.zeros((S, S, 3), np.float32); a = np.zeros((S, S), np.float32)
    for k in range(5):                      # whorls, lowest (widest) first
        rr = R * (1 - k * 0.17)
        ph = rng.random() * 6.283
        lens = rng.uniform(0.8, 1.05, nb)
        t = ((th + ph) % 6.283) / 6.283 * nb; i0 = np.floor(t).astype(int) % nb; f = t - np.floor(t)
        tip = np.clip(1 - np.abs(f - 0.5) / 0.48, 0, 1) ** 0.7
        edge = rr * (0.45 + (lens[i0] - 0.45) * tip) * (1 + 0.05 * smooth(R / 12, S, S))
        m = np.clip((edge - d) / (R * 0.04), 0, 1)
        lit = np.clip(0.55 + 0.45 * (dx * SUN[0] + dy * SUN[1]) / R * -1 * -1, 0, 1)
        needles = np.array([38, 50, 30], np.float32) * (0.7 + 0.6 * lit[..., None])
        # snow lies on each branch, in lumps, more on the upper (sunny) side
        snowy = np.clip((smooth(R / 14, S, S) * 0.6 + 0.55 - (1 - tip) * 0.6 + lit * 0.35 - 0.35) * 2.5, 0, 1)
        sn = np.array([214, 198, 182], np.float32) + np.array([40, 54, 68], np.float32) * lit[..., None]
        c = needles * (1 - snowy[..., None]) + sn * snowy[..., None]
        # the next whorl up throws a shade on this one
        c *= (0.78 + 0.22 * np.clip(d / rr, 0, 1))[..., None]
        rgb = rgb * (1 - m[..., None]) + c * m[..., None]; a = np.maximum(a, m)
    rgb = cv2.GaussianBlur(rgb, (0, 0), blur); a = cv2.GaussianBlur(a, (0, 0), blur)
    return rgb, a

def spruce_silhouette(Hh):
    """side view of a spruce (for its shadow on the snow): tiers of drooping, ragged branches."""
    Wd = int(Hh * 0.42); img_ = np.zeros((Hh, Wd), np.float32); cxs = Wd / 2
    tiers = 26
    for i in range(tiers):
        t = i / tiers; y = int(Hh * (0.04 + 0.86 * t)); half = Wd * 0.5 * (0.12 + 0.88 * t) * rng.uniform(0.8, 1.05)
        for side in (-1, 1):
            pts = [(cxs, y - Hh * 0.012), (cxs + side * half, y + Hh * 0.03 * rng.uniform(0.6, 1.4)), (cxs, y + Hh * 0.035)]
            cv2.fillPoly(img_, [np.round(np.array(pts) * 4).astype(np.int32)], 1.0, cv2.LINE_AA, 2)
    cv2.line(img_, (int(cxs), 0), (int(cxs), Hh - 1), 1.0, max(2, Hh // 90))
    rag = cv2.GaussianBlur(rng.random((Hh, Wd)).astype(np.float32), (0, 0), Hh / 160)
    return np.clip(img_ * (0.75 + rag), 0, 1)

def tree_shadow(bx, by, Hh, blur):
    """shadow of a tree standing just outside the frame at (bx,by), lying across the snow (low sun: long)."""
    sil = spruce_silhouette(Hh)                  # row 0 = tree top, last row = base
    L = Hh * 1.45
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    px, py = xx - bx, yy - by
    u = px * SH[0] + py * SH[1]                  # distance from the base along the shadow
    v = -px * SH[1] + py * SH[0]                 # sideways
    mapy = (Hh - 1) - u / L * (Hh - 1)           # base at u=0, top at u=L
    mapx = v + sil.shape[1] / 2
    sh = cv2.remap(sil, mapx.astype(np.float32), mapy.astype(np.float32), cv2.INTER_LINEAR, borderValue=0)
    sh = cv2.GaussianBlur(sh, (0, 0), blur)
    np.maximum(shadow, sh * 0.7, out=shadow)

# long shadows of spruces standing just outside the frame (top-left and left)
for (fx, fy, fh) in [(-0.03, 0.05, 0.55), (0.10, -0.06, 0.42), (-0.05, 0.45, 0.38)]:
    tree_shadow(fx * W, fy * H, int(fh * max(W, H)), max(W, H) * 0.009)

# a few tall spruces at the corners, cropped by the frame and soft (close to the lens)
corners = [(-0.02, -0.05, 0.14), (1.03, 1.06, 0.15)]
for (fx, fy, fr) in corners:
    R = fr * max(W, H)
    rgb, a = spruce_crown(R, blur=R * 0.03)
    x0, y0 = int(fx * W - rgb.shape[1] / 2), int(fy * H - rgb.shape[0] / 2)
    cast(a, x0, y0, R * 1.2, R * 0.25, 0.85)
    paste(rgb, a, x0, y0)


# shadows on snow are blue, not grey
s = np.clip(shadow, 0, 1)[..., None] * 0.32
img = img * (1 - s) + img * np.array([0.78, 0.70, 0.60], np.float32) * s
img = img * (1 - alpha[..., None]) + layer * alpha[..., None]
# the main site's cold haze over everything
img = img * 0.9 + np.array([252, 249, 247], np.float32) * 0.1
# lens: slight vignette and film grain
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
v = 1 - 0.03 * (((xx / W - 0.5) ** 2 + (yy / H - 0.5) ** 2) * 2.2)
img *= v[..., None]
img += rng.normal(0, 0.8, (H, W, 1)).astype(np.float32)
cv2.imwrite(out, np.clip(img, 0, 255).astype(np.uint8))
print('ok')
