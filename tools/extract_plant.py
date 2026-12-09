"""
从视频中提取单株植物（去背景），生成透明 PNG，供陈列页左侧的点阵呈现使用。
依赖：pip install opencv-python numpy pillow    （另需 ffmpeg 读取视频帧）

用法：
  python tools/extract_plant.py videos/specimen_10.mp4 --time 6 --rect 0 0.08 1 0.98 --out assets/extract_canna.png
  --rect 植物所在的大致范围（相对坐标 x0 y0 x1 y1）；背景是天空时加 --sky 效果更好。
生成后在 config.js 的 window.EXTRACTION 中修改 file 与 specimenId。
结果不理想时：缩小 --rect、换一个 --time，或在图像软件里擦掉残留后再保存为透明 PNG。
"""
import argparse, subprocess, tempfile, os
import cv2, numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('video'); ap.add_argument('--time', type=float, default=3)
ap.add_argument('--rect', type=float, nargs=4, default=[0, 0, 1, 1])
ap.add_argument('--sky', action='store_true'); ap.add_argument('--out', default='assets/extract.png')
ap.add_argument('--width', type=int, default=480)
a = ap.parse_args()

tmp = os.path.join(tempfile.mkdtemp(), 'f.png')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(a.time), '-i', a.video, '-frames:v', '1', tmp], check=True)
img = cv2.imread(tmp); h, w = img.shape[:2]
hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV); H, S, V = [hsv[..., i].astype(np.float32) for i in range(3)]
gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32)
tex = cv2.blur(np.abs(cv2.Laplacian(gray, cv2.CV_32F)), (9, 9))
x0, y0, x1, y1 = [int(v) for v in (a.rect[0] * w, a.rect[1] * h, a.rect[2] * w, a.rect[3] * h)]
mask = np.full((h, w), cv2.GC_BGD, np.uint8); mask[y0:y1, x0:x1] = cv2.GC_PR_BGD
sky = (H > 90) & (H < 130) & (V > 90) & (tex < 6)
if a.sky: mask[sky] = cv2.GC_BGD
inside = np.zeros_like(mask, bool); inside[y0:y1, x0:x1] = True
mask[(tex > 10) & ~sky & (S > 45) & inside] = cv2.GC_PR_FGD
cv2.grabCut(img, mask, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
m = ((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD)).astype(np.uint8)
m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
if n > 1:
    big = st[1:, 4].max(); keep = np.zeros(n, bool)
    for k in range(1, n): keep[k] = st[k, 4] > max(120, big * 0.003)
    m = keep[lab].astype(np.uint8)
alpha = cv2.GaussianBlur(m.astype(np.float32) * 255, (3, 3), 0).astype(np.uint8)
rgba = Image.fromarray(cv2.cvtColor(np.dstack([img, alpha]), cv2.COLOR_BGRA2RGBA))
rgba = rgba.crop(rgba.getbbox()); rgba.thumbnail((a.width, 2000), Image.LANCZOS)
os.makedirs(os.path.dirname(a.out) or '.', exist_ok=True); rgba.save(a.out, optimize=True)
print('saved', a.out, rgba.size)
