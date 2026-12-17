"""Wojtek through IMG_7267 frames 85-121 (vid/00000.jpg.., the same as full/085.jpg..) with SAM 2.1 (video): prompted on frame 95 (box + points on
him and his board, points off the rail), tracked both ways. -> sam/NNN.npy (logits at 1080x1920)"""
import numpy as np, torch, cv2, os
from sam2.sam2_video_predictor import SAM2VideoPredictor
dev = 'mps' if torch.backends.mps.is_available() else 'cpu'
p = SAM2VideoPredictor.from_pretrained('facebook/sam2.1-hiera-large', device=dev)
os.makedirs('sam', exist_ok=True)
with torch.inference_mode():
    st = p.init_state('vid', offload_video_to_cpu=True, offload_state_to_cpu=False)
    pos = [[600, 300], [700, 520], [620, 900], [560, 1250], [330, 840], [400, 1240], [850, 1335], [290, 1170]]
    neg = [[200, 1000], [933, 1067], [667, 1400], [300, 1380], [180, 1270], [900, 1200]]
    p.add_new_points_or_box(st, frame_idx=10, obj_id=1, box=np.array([190, 255, 925, 1355], np.float32),
                            points=np.array(pos + neg, np.float32), labels=np.array([1] * len(pos) + [0] * len(neg), np.int32))
    for rev in (False, True):
        for fi, ids, lg in p.propagate_in_video(st, start_frame_idx=10, reverse=rev):
            np.save(f'sam/{fi + 85:03d}.npy', lg[0, 0].float().cpu().numpy().astype(np.float16))
            print(fi + 85, flush=True)

# ---- his board, as its own object (the tracker on the whole of him drops it): points on it in
# frames 95 and 105 (prompts on the first frames, white board on white snow, only pulled the rail
# in), points off the rail and the snow. -> samb/NNN.npy
os.makedirs('samb', exist_ok=True)
P = {95: ([[200, 1190], [250, 1215], [545, 1322], [700, 1338], [820, 1335], [300, 1262]], [[500, 1400], [900, 1390], [300, 1130], [900, 1250], [150, 1310], [460, 1150]]),
     105: ([[700, 1282], [620, 1272], [160, 1182], [520, 1262]], [[400, 1340], [150, 1270], [800, 1200], [400, 1050], [850, 1420]])}
os.makedirs('sam', exist_ok=True)
with torch.inference_mode():
    st = p.init_state('vid', offload_video_to_cpu=True)
    for fr, (pos, neg) in P.items():
        p.add_new_points_or_box(st, frame_idx=fr - 85, obj_id=2, points=np.array(pos + neg, np.float32), labels=np.array([1] * len(pos) + [0] * len(neg), np.int32))
    for rev in (False, True):
        for fi, ids, lg in p.propagate_in_video(st, start_frame_idx=10, reverse=rev):
            np.save(f'samb/{fi + 85:03d}.npy', lg[0, 0].float().cpu().numpy().astype(np.float16))
