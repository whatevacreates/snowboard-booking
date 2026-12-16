import sys, json, numpy as np, cv2, onnxruntime as ort, time, os
so = ort.SessionOptions(); so.intra_op_num_threads = 2; so.enable_cpu_mem_arena = False
enc = ort.InferenceSession('/home/claude/models/sam_vit_b_01ec64.encoder.onnx', so, providers=['CPUExecutionProvider'])
dec = ort.InferenceSession('/home/claude/models/sam_vit_b_01ec64.decoder.onnx', so, providers=['CPUExecutionProvider'])
IH, IW = 684, 1024
def sam(crop, box, pos=(), neg=()):
    h, w = crop.shape[:2]; sc = min(IH / h, IW / w)
    im = cv2.warpAffine(crop, np.float32([[sc, 0, 0], [0, sc, 0]]), (IW, IH), flags=cv2.INTER_AREA).astype(np.float32)
    emb = enc.run(None, {'input_image': im})[0]
    pts = np.array(list(pos) + list(neg) + [[box[0], box[1]], [box[2], box[3]]], np.float32)[None] * sc
    lab = np.array([1] * len(pos) + [0] * len(neg) + [2, 3], np.float32)[None]
    out = dec.run(None, {'image_embeddings': emb, 'point_coords': pts, 'point_labels': lab,
                         'mask_input': np.zeros((1, 1, 256, 256), np.float32), 'has_mask_input': np.zeros(1, np.float32),
                         'orig_im_size': np.array([IH, IW], np.float32)})
    m = out[0][0, 0][: round(h * sc), : round(w * sc)]
    return cv2.resize(m, (w, h), interpolation=cv2.INTER_CUBIC), float(out[1][0, 0])
if __name__ == '__main__':
    os.makedirs('smask', exist_ok=True)
    i = 95; box = [190, 255, 925, 1355]
    rgb = cv2.cvtColor(cv2.imread(f'full/{i:03d}.jpg'), cv2.COLOR_BGR2RGB); H, W = rgb.shape[:2]
    for name, crops in (('one', [[40, 180, 1080, 1440]]), ('two', [[150, 230, 1080, 850], [100, 760, 1030, 1420]])):
        logit = np.full((H, W), -20, np.float32)
        for (x0, y0, x1, y1) in crops:
            b = [max(box[0], x0) - x0, max(box[1], y0) - y0, min(box[2], x1) - x0, min(box[3], y1) - y0]
            m, iou = sam(rgb[y0:y1, x0:x1], b); print(name, iou)
            logit[y0:y1, x0:x1] = np.maximum(logit[y0:y1, x0:x1], m)
        a = 1 / (1 + np.exp(-np.clip(logit * 2, -30, 30)))
        cv2.imwrite(f'smask/{name}.png', (a * 255).astype(np.uint8))
        im = cv2.imread(f'full/{i:03d}.jpg').astype(np.float32); bg = np.zeros_like(im); bg[:] = (255, 60, 255)
        cv2.imwrite(f'{name}.jpg', cv2.resize((im * a[..., None] + bg * (1 - a[..., None])).astype(np.uint8)[200:1440, 100:1000], (522, 720)))
    cv2.imwrite('both.jpg', np.hstack([cv2.imread('one.jpg'), cv2.imread('two.jpg')]))
