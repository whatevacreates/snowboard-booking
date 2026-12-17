"""Fine edges for the SAM 2 masks (him + his board): ViTMatte on a trimap made from the mask
(sure inside, sure outside, a band a few pixels wide to solve). -> mask2/NNN.png"""
import numpy as np, cv2, torch, os
from transformers import VitMatteImageProcessor, VitMatteForImageMatting
proc = VitMatteImageProcessor.from_pretrained('hustvl/vitmatte-base-composition-1k')
net = VitMatteForImageMatting.from_pretrained('hustvl/vitmatte-base-composition-1k').eval()
BAND = 7
for i in range(85, 122):
    bgr = cv2.imread(f'full/{i:03d}.jpg'); rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    m = (np.maximum(np.load(f'sam/{i:03d}.npy'), np.load(f'samb/{i:03d}.npy')).astype(np.float32) > 0).astype(np.uint8)
    # only he and his board: the biggest piece and what touches it
    n, lb, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(m, np.ones((15, 15), np.uint8)))
    m *= (lb == 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * BAND + 1, 2 * BAND + 1))
    fg = cv2.erode(m, k); un = cv2.dilate(m, k) - fg
    tri = np.where(fg > 0, 255, np.where(un > 0, 128, 0)).astype(np.uint8)
    ys, xs = np.where(tri > 0); y0, y1, x0, x1 = max(0, ys.min() - 24), min(1920, ys.max() + 24), max(0, xs.min() - 24), min(1080, xs.max() + 24)
    inp = proc(images=rgb[y0:y1, x0:x1], trimaps=tri[y0:y1, x0:x1], return_tensors='pt')
    with torch.no_grad(): al = net(**inp).alphas[0, 0].numpy()[: y1 - y0, : x1 - x0]
    t = tri[y0:y1, x0:x1]; al = np.where(t == 255, 1, np.where(t == 0, 0, al))
    out = np.zeros((1920, 1080), np.float32); out[y0:y1, x0:x1] = al
    cv2.imwrite(f'mask2/{i:03d}.png', (np.clip(out, 0, 1) * 255).round().astype(np.uint8)); print(i, flush=True)
# him without his board (boots and bindings stay): the fine matte, kept where the rider's own SAM mask is -> maskr/NNN.png
os.makedirs('maskr', exist_ok=True)
for i in range(85, 122):
    al = cv2.imread(f'mask2/{i:03d}.png', 0).astype(np.float32) / 255
    r = (np.load(f'sam/{i:03d}.npy').astype(np.float32) > 0).astype(np.uint8)
    n, lb, st, _ = cv2.connectedComponentsWithStats(r); r = (lb == 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))).astype(np.uint8)
    r = cv2.GaussianBlur(cv2.dilate(r, np.ones((5, 5), np.uint8)).astype(np.float32), (0, 0), 1.2)
    cv2.imwrite(f'maskr/{i:03d}.png', (al * r * 255).round().astype(np.uint8))
# his board alone, for the one laid under his boots on the rail (frame 95) -> maskb/NNN.png
os.makedirs('maskb', exist_ok=True)
for i in range(85, 122):
    b = (np.load(f'samb/{i:03d}.npy').astype(np.float32) > 0).astype(np.uint8)
    b = cv2.GaussianBlur(cv2.dilate(b, np.ones((5, 5), np.uint8)).astype(np.float32), (0, 0), 1.2)
    cv2.imwrite(f'maskb/{i:03d}.png', (b * 255).round().astype(np.uint8))
