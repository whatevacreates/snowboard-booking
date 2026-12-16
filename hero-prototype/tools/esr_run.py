import sys, numpy as np, cv2, onnxruntime as ort, time
so = ort.SessionOptions(); so.intra_op_num_threads = 2
def sr(bgr, model, tile=256, pad=16):
    s = ort.InferenceSession(f'/home/claude/models/{model}.onnx', so, providers=['CPUExecutionProvider'])
    H, W = bgr.shape[:2]; out = np.zeros((H * 4, W * 4, 3), np.float32)
    x = np.pad(bgr[..., ::-1].astype(np.float32) / 255, ((pad, pad), (pad, pad), (0, 0)), mode='reflect')
    for y in range(0, H, tile):
        for xx in range(0, W, tile):
            t = x[y: y + min(tile, H - y) + 2 * pad, xx: xx + min(tile, W - xx) + 2 * pad]
            o = s.run(None, {'x': t.transpose(2, 0, 1)[None]})[0][0].transpose(1, 2, 0)
            o = o[pad * 4: o.shape[0] - pad * 4, pad * 4: o.shape[1] - pad * 4]
            out[y * 4: y * 4 + o.shape[0], xx * 4: xx * 4 + o.shape[1]] = o
    return (np.clip(out[..., ::-1], 0, 1) * 255).astype(np.uint8)
if __name__ == '__main__':
    im = cv2.imread(sys.argv[1]); t = time.time(); o = sr(im, sys.argv[3]); print(time.time() - t); cv2.imwrite(sys.argv[2], o)
