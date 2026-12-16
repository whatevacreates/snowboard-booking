"""Matte Wojtek out of IMG_5458 frames with IS-Net (rembg's isnet-general-use.onnx).
Pass 1 on the whole frame finds him; pass 2 on a square crop around him gives the edge.
Usage: seg.py <first> <last>   (frame numbers of full/NNN.jpg) -> mask/NNN.png (full-frame alpha)"""
import sys, os, numpy as np, cv2, onnxruntime as ort
so = ort.SessionOptions(); so.intra_op_num_threads = 2
sess = ort.InferenceSession('/home/claude/models/isnet.onnx', so, providers=['CPUExecutionProvider'])
inp = sess.get_inputs()[0].name
MEAN = np.array([0.5, 0.5, 0.5]); STD = np.array([1.0, 1.0, 1.0])
def run(rgb):
    h, w = rgb.shape[:2]
    x = cv2.resize(rgb, (1024, 1024), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    x = (x - MEAN) / STD
    x = x.transpose(2, 0, 1)[None].astype(np.float32)
    y = sess.run(None, {inp: x})[0][0, 0]
    y = (y - y.min()) / max(1e-6, y.max() - y.min())
    return cv2.resize(y, (w, h), interpolation=cv2.INTER_LINEAR)
os.makedirs('mask', exist_ok=True)
a, b = int(sys.argv[1]), int(sys.argv[2])
for i in range(a, b + 1):
    bgr = cv2.imread(f'full/{i:03d}.jpg'); rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB); H, W = rgb.shape[:2]
    m1 = run(rgb)
    ys, xs = np.where(m1 > 0.5)
    if len(xs) == 0: cv2.imwrite(f'mask/{i:03d}.png', (m1 * 255).astype(np.uint8)); continue
    n, lab, st, _ = cv2.connectedComponentsWithStats((m1 > 0.5).astype(np.uint8))
    big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA])); x0, y0, w0, h0 = st[big, :4]
    s = int(max(w0, h0) * 1.35); cx, cy = x0 + w0 // 2, y0 + h0 // 2
    X0, Y0 = max(0, cx - s // 2), max(0, cy - s // 2); X1, Y1 = min(W, X0 + s), min(H, Y0 + s)
    m2 = run(rgb[Y0:Y1, X0:X1])
    out = np.zeros((H, W), np.float32); out[Y0:Y1, X0:X1] = m2
    out *= cv2.dilate((lab == big).astype(np.uint8), np.ones((61, 61), np.uint8))  # only him
    cv2.imwrite(f'mask/{i:03d}.png', (out * 255).astype(np.uint8))
    print(i, (x0, y0, w0, h0), flush=True)
