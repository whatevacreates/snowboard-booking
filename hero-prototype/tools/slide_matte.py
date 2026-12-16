"""One frame of Wojtek's boardslide (IMG_7267, 1.55 s + n/60) matted with Segment Anything in two
crops at the video's own resolution (top: helmet, jacket, both gloves; bottom: legs, boots,
board), prompted with points on him and points on what is not him (the rail, the snow).
Usage: still.py <frame file> <points.json> <out.png>"""
import sys, json, numpy as np, cv2, onnxruntime as ort
so = ort.SessionOptions(); so.intra_op_num_threads = 2; so.enable_cpu_mem_arena = False
enc = ort.InferenceSession('/home/claude/models/sam_enc.onnx', so, providers=['CPUExecutionProvider'])
dec = ort.InferenceSession('/home/claude/models/sam_dec.onnx', so, providers=['CPUExecutionProvider'])
IH, IW = 684, 1024

def sam(crop, pos, neg):
    h, w = crop.shape[:2]; sc = min(IH / h, IW / w)
    im = cv2.warpAffine(crop, np.float32([[sc, 0, 0], [0, sc, 0]]), (IW, IH), flags=cv2.INTER_AREA).astype(np.float32)
    emb = enc.run(None, {'input_image': im})[0]
    pts = np.array(pos + neg + [[0, 0]], np.float32)[None] * sc
    lab = np.array([1] * len(pos) + [0] * len(neg) + [-1], np.float32)[None]
    out = dec.run(None, {'image_embeddings': emb, 'point_coords': pts, 'point_labels': lab,
                         'mask_input': np.zeros((1, 1, 256, 256), np.float32), 'has_mask_input': np.zeros(1, np.float32),
                         'orig_im_size': np.array([IH, IW], np.float32)})
    m = out[0][0, 0][: round(h * sc), : round(w * sc)]
    return cv2.resize(m, (w, h), interpolation=cv2.INTER_CUBIC), float(out[1][0, 0])

src, pj, dst = sys.argv[1:4]
bgr = cv2.imread(src); rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB); H, W = rgb.shape[:2]
P = json.load(open(pj))
logit = np.full((H, W), -20, np.float32)
for (x0, y0, x1, y1) in P['crops']:
    crop = rgb[y0:y1, x0:x1]
    inside = lambda p: x0 <= p[0] < x1 and y0 <= p[1] < y1
    pos = [[p[0] - x0, p[1] - y0] for p in P['pos'] if inside(p)]
    neg = [[p[0] - x0, p[1] - y0] for p in P['neg'] if inside(p)]
    m, iou = sam(crop, pos, neg)
    logit[y0:y1, x0:x1] = np.maximum(logit[y0:y1, x0:x1], m)
    print('crop', (x0, y0, x1, y1), 'pos', len(pos), 'neg', len(neg), 'iou', round(iou, 2))
a = 1 / (1 + np.exp(-np.clip(logit * 2.0, -30, 30)))
# only what is connected to him
n, lb, st, _ = cv2.connectedComponentsWithStats((a > 0.5).astype(np.uint8))
keep = np.zeros((H, W), np.uint8)
for p in P['pos']:
    k = lb[p[1], p[0]]
    if k: keep[lb == k] = 1
a *= cv2.GaussianBlur(cv2.dilate(keep, np.ones((7, 7), np.uint8)).astype(np.float32), (0, 0), 1.5)
# small holes inside him are matte errors, not background: fill them solid
inv = (a < 0.5).astype(np.uint8); nh, lh, sh, _ = cv2.connectedComponentsWithStats(inv, connectivity=4)
area = (a >= 0.5).sum(); solid = np.zeros((H, W), np.float32)
for k in range(1, nh):
    x, y, w, h, ar = sh[k]
    if ar < area * 0.004 and x > 0 and y > 0 and x + w < W and y + h < H: solid[lh == k] = 1
core = cv2.erode(((a >= 0.5) | (solid > 0)).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(np.float32)
a = np.maximum(a, cv2.GaussianBlur(np.maximum(core, solid), (0, 0), 1.0))
cv2.imwrite(dst, (np.clip(a, 0, 1) * 255).astype(np.uint8))
