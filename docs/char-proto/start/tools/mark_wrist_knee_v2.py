# GNM Body: 오른쪽 손목·왼쪽 무릎을 빨간 띠로 표시한 정면 그림 (개선판 v2)
# v1과 다른 점: 띠 안/밖을 정점마다 '예/아니오'로 자르지 않고, 띠 가장자리 1~2cm를 부드럽게(smoothstep) 섞는다.
#   → 손목 띠의 손 쪽 가장자리가 삼각형 모양으로 들쭉날쭉하던 것이 매끈해진다. 색은 픽셀마다 보간(구로 셰이딩).
# 실행(사용자 PC):  env\Scripts\python.exe my_work\mark_wrist_knee_v2.py   → my_work\front_right_wrist_left_knee_v2.png
# 모델은 처음 한 번 Hugging Face에서 받아 C:\Users\<사용자>\.cache\gnm\models\ 에 저장된다(원본 GNM 폴더는 건드리지 않음).
import sys, os
sys.dont_write_bytecode = True
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from gnm.shape import gnm_numpy

HEIGHT, SS = int(os.environ.get('MARK_H', 1800)), 2
OUT = Path(__file__).resolve().parent / 'front_right_wrist_left_knee_v2.png'
g = gnm_numpy.GNM.from_remote(version=gnm_numpy.GNMMajorVersion.V4, variant=gnm_numpy.GNMVariant.BODY)
V = np.asarray(g(), float); F = np.asarray(g.triangles); N = list(g.joint_names); J = np.asarray(g.template_joint_positions, float)
assert V[:, 2].mean() < J[N.index('head'), 2] + .2 and J[N.index('left_hand'), 0] > 0  # 얼굴 +Z, 왼쪽 +X
skin = np.asarray(g.vertex_groups)[list(g.vertex_group_names).index('skin')] > .5

def sst(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)
def band(joint, toward, side, half, radius, soft=.018):
    """관절에서 뼈 방향으로 ±half 안, 뼈에서 radius 안을 1, 가장자리 soft(m) 만큼 0으로 부드럽게"""
    c, t = J[N.index(joint)], J[N.index(toward)]; ax = (t - c) / np.linalg.norm(t - c); d = V - c
    along = d @ ax; radial = np.linalg.norm(d - along[:, None] * ax, axis=1)
    w = sst((half - np.abs(along)) / soft + .5) * sst((radius - radial) / soft + .5)
    return w * (np.asarray(g.vertex_group(side)) > .5) * skin
MARKS = [('오른쪽 손목', 'right_hand', 'right_elbow', 'right', .028, .07), ('왼쪽 무릎', 'left_knee', 'left_leg', 'left', .060, .12)]
W = np.zeros(len(V))
for _, j, t, s, h, r in MARKS: W = np.maximum(W, band(j, t, s, h, r))

# 음영(빛 방향) + 색 섞기: 피부 회색 → 빨강
def vnorm(V, F):
    n = np.zeros_like(V); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for k in range(3): np.add.at(n, F[:, k], fn)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
Nv = vnorm(V, F); lit = np.clip(.3 + .7 * np.clip(Nv @ np.array([.25, .45, .86]), 0, 1), 0, 1)
col = (np.array([205, 200, 195]) * (1 - W[:, None]) + np.array([225, 30, 35]) * W[:, None]) * lit[:, None]

# 정사영 래스터라이저(깊이 버퍼, 픽셀마다 색 보간)
top = V[:, 1].max() * 1.04; sc = HEIGHT * SS / top; Wd = int(HEIGHT * .84) * SS; Hh = HEIGHT * SS
X = Wd / 2 + V[:, 0] * sc; Y = Hh - V[:, 1] * sc - .02 * HEIGHT * SS; Z = V[:, 2]
img = np.full((Hh, Wd, 3), 246.0); zb = np.full((Hh, Wd), -1e9)
Fs = F[skin[F].all(1)]
for a, b, c in Fs:
    xs, ys = X[[a, b, c]], Y[[a, b, c]]; x0, x1 = int(max(0, np.floor(xs.min()))), int(min(Wd - 1, np.ceil(xs.max()))); y0, y1 = int(max(0, np.floor(ys.min()))), int(min(Hh - 1, np.ceil(ys.max())))
    if x1 < x0 or y1 < y0: continue
    den = (ys[1] - ys[2]) * (xs[0] - xs[2]) + (xs[2] - xs[1]) * (ys[0] - ys[2])
    if abs(den) < 1e-9: continue
    px, py = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
    l0 = ((ys[1] - ys[2]) * (px - xs[2]) + (xs[2] - xs[1]) * (py - ys[2])) / den; l1 = ((ys[2] - ys[0]) * (px - xs[2]) + (xs[0] - xs[2]) * (py - ys[2])) / den; l2 = 1 - l0 - l1
    m = (l0 >= -1e-6) & (l1 >= -1e-6) & (l2 >= -1e-6)
    if not m.any(): continue
    z = l0 * Z[a] + l1 * Z[b] + l2 * Z[c]; sub = zb[y0:y1 + 1, x0:x1 + 1]; m &= z > sub
    if not m.any(): continue
    sub[m] = z[m]; cc = l0[..., None] * col[a] + l1[..., None] * col[b] + l2[..., None] * col[c]; img[y0:y1 + 1, x0:x1 + 1][m] = cc[m]
im = Image.fromarray(img.clip(0, 255).astype(np.uint8)).resize((Wd // SS, Hh // SS), Image.LANCZOS)
dr = ImageDraw.Draw(im)
try: font = ImageFont.truetype('malgun.ttf', max(14, HEIGHT // 45))
except OSError:
    try: font = ImageFont.truetype('/usr/share/fonts/truetype/nanum/NanumGothic.ttf', max(14, HEIGHT // 45))
    except OSError: font = ImageFont.load_default()
for name, j, *_ in MARKS:
    p = J[N.index(j)]; x, y = Wd / SS / 2 + p[0] * sc / SS, (Hh - p[1] * sc - .02 * HEIGHT * SS) / SS
    tw = dr.textlength(name, font=font); dx = (-1 if p[0] < 0 else 1) * HEIGHT * .08
    ex, ey = x + dx, y - HEIGHT * .05; tx = min(max(8, ex - tw if p[0] < 0 else ex), im.width - tw - 8)
    dr.line([(x, y), (ex, ey)], fill=(200, 20, 30), width=max(1, HEIGHT // 600)); dr.text((tx, ey - HEIGHT * .025), name, fill=(170, 10, 20), font=font)
dr.text((10, 8), '정면 · 모델의 오른쪽 = 그림의 왼쪽', fill=(60, 60, 60), font=font)
im.save(OUT); print('saved', OUT, im.size, 'marked vertices (w>0.5):', int((W > .5).sum()))
