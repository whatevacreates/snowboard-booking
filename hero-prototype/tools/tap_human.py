"""Second opinion for frames where IS-Net also took snow or the building behind his head:
U2-Net human segmentation on a crop around him. -> hmask/NNN.png"""
import sys, os, numpy as np, cv2, onnxruntime as ort
so = ort.SessionOptions(); so.intra_op_num_threads = 2
sess = ort.InferenceSession('/home/claude/models/human.onnx', so, providers=['CPUExecutionProvider'])
MEAN = np.array([0.485, 0.456, 0.406]); STD = np.array([0.229, 0.224, 0.225])
def run(rgb):
    h, w = rgb.shape[:2]
    x = cv2.resize(rgb, (320, 320), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    x = ((x / max(x.max(), 1e-6)) - MEAN) / STD
    y = sess.run(None, {'input.1': x.transpose(2, 0, 1)[None].astype(np.float32)})[0][0, 0]
    y = (y - y.min()) / max(1e-6, y.max() - y.min())
    return cv2.resize(y, (w, h), interpolation=cv2.INTER_LINEAR)
os.makedirs('hmask', exist_ok=True)
for i in range(int(sys.argv[1]), int(sys.argv[2]) + 1):
    bgr = cv2.imread(f'full/{i:03d}.jpg'); rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB); H, W = rgb.shape[:2]
    m = cv2.imread(f'mask/{i:03d}.png', 0); ys, xs = np.where(m > 128)
    cx, cy = (xs.min() + xs.max()) // 2, (ys.min() + ys.max()) // 2; s = int(max(np.ptp(xs), np.ptp(ys)) * 1.3)
    X0, Y0 = max(0, cx - s // 2), max(0, cy - s // 2); X1, Y1 = min(W, X0 + s), min(H, Y0 + s)
    out = np.zeros((H, W), np.float32); out[Y0:Y1, X0:X1] = run(rgb[Y0:Y1, X0:X1])
    cv2.imwrite(f'hmask/{i:03d}.png', (out * 255).astype(np.uint8)); print(i, flush=True)
