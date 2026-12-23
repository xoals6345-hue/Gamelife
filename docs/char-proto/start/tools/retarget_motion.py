# Quaternius Universal Animation Library(CC0) → VRM 휴머노이드 정규화 뼈 기준 동작 데이터
# 사용: python retarget_motion.py <Quaternius Universal Animation Library glTF 폴더> <출력 motion.json>
# 원리: 각 뼈의 '기준 T자세 대비 세계 회전 변화' D = W(t)·W(T자세)⁻¹ 를 구해, 휴머노이드 부모 기준 지역 회전 D(부모)⁻¹·D(뼈)로 바꾼다.
# VRM 정규화 뼈는 T자세에서 회전이 모두 0이므로 이 값을 그대로 넣으면 된다(VRM0은 x,z 부호만 뒤집음).
import sys, json, base64; sys.dont_write_bytecode = True
import numpy as np
from gltf_mini import G, qmul, qinv, qrot
D = (sys.argv[1] if len(sys.argv) > 1 else '.') + '/'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'motion.json'
g = G(D + 'AnimationLibrary_Godot_Standard.gltf', D + 'AnimationLibrary_Godot_Standard.bin')
ix = {n: i for i, n in enumerate(g.names)}
MAP = [('hips', 'DEF-hips', None), ('spine', 'DEF-spine.001', 'hips'), ('chest', 'DEF-spine.002', 'spine'), ('upperChest', 'DEF-spine.003', 'chest'),
       ('neck', 'DEF-neck', 'upperChest'), ('head', 'DEF-head', 'neck')]
for S, s in (('left', 'L'), ('right', 'R')):
    MAP += [(S + 'Shoulder', f'DEF-shoulder.{s}', 'upperChest'), (S + 'UpperArm', f'DEF-upper_arm.{s}', S + 'Shoulder'), (S + 'LowerArm', f'DEF-forearm.{s}', S + 'UpperArm'), (S + 'Hand', f'DEF-hand.{s}', S + 'LowerArm')]
    for vf, rf in (('Index', 'f_index'), ('Middle', 'f_middle'), ('Ring', 'f_ring'), ('Little', 'f_pinky')):
        MAP += [(S + vf + 'Proximal', f'DEF-{rf}.01.{s}', S + 'Hand'), (S + vf + 'Intermediate', f'DEF-{rf}.02.{s}', S + vf + 'Proximal'), (S + vf + 'Distal', f'DEF-{rf}.03.{s}', S + vf + 'Intermediate')]
    MAP += [(S + 'ThumbMetacarpal', f'DEF-thumb.01.{s}', S + 'Hand'), (S + 'ThumbProximal', f'DEF-thumb.02.{s}', S + 'ThumbMetacarpal'), (S + 'ThumbDistal', f'DEF-thumb.03.{s}', S + 'ThumbProximal')]
    MAP += [(S + 'UpperLeg', f'DEF-thigh.{s}', 'hips'), (S + 'LowerLeg', f'DEF-shin.{s}', S + 'UpperLeg'), (S + 'Foot', f'DEF-foot.{s}', S + 'LowerLeg'), (S + 'Toes', f'DEF-toe.{s}', S + 'Foot')]
BONES = [m[0] for m in MAP]; SRC = [ix[m[1]] for m in MAP]; PAR = [BONES.index(m[2]) if m[2] else -1 for m in MAP]
FPS = 30
# 기준 T자세
T, R = g.sample(g.anim('A_TPose'), np.array([0.0])); RP, RW = g.fk(T, R); RP, RW = RP[0], RW[0]
legL = np.linalg.norm(RP[ix['DEF-thigh.L']] - RP[ix['DEF-shin.L']]) + np.linalg.norm(RP[ix['DEF-shin.L']] - RP[ix['DEF-foot.L']])
print('source leg length', round(legL, 4), 'hips y', RP[ix['DEF-hips'], 1].round(3))
CLIPS = {'idle': 'Idle_Loop', 'talk': 'Idle_Talking_Loop', 'walk': 'Walk_Loop', 'walkF': 'Walk_Formal_Loop', 'jog': 'Jog_Fwd_Loop',
         'sit': 'Sitting_Idle_Loop', 'sitTalk': 'Sitting_Talking_Loop', 'interact': 'Interact', 'dance': 'Dance_Loop', 'pick': 'PickUp_Table'}
out = {'fps': FPS, 'bones': BONES, 'parents': PAR, 'clips': {}, 'src': 'Quaternius Universal Animation Library (Standard, CC0 1.0)'}
def b64(a): return base64.b64encode(a.tobytes()).decode()
for key, nm in CLIPS.items():
    A = g.anim(nm); dur = max(v[0][-1] for v in A.values()); loop = nm.endswith('_Loop')
    n = max(2, int(round(dur * FPS)) + (0 if loop else 1)); tt = np.arange(n) / FPS
    T, R = g.sample(A, np.minimum(tt, dur)); WP, WR = g.fk(T, R)
    Dq = qmul(WR[:, SRC], qinv(RW[SRC])[None])
    L = np.zeros_like(Dq)
    for b, p in enumerate(PAR):
        L[:, b] = Dq[:, b] if p < 0 else qmul(qinv(Dq[:, p]), Dq[:, b])
    # 연속성: 이웃 프레임과 같은 반구로
    for f in range(1, n):
        flip = (L[f] * L[f - 1]).sum(1) < 0; L[f, flip] *= -1
    hip = (WP[:, ix['DEF-hips']] - RP[ix['DEF-hips']]) / legL
    # 걷기 속도: 땅에 붙은 발(낮은 쪽 발목)이 엉덩이 기준으로 뒤로 가는 속도(다리 길이/초)
    fl, fr = WP[:, ix['DEF-foot.L']] - WP[:, [ix['DEF-hips']]][:, 0], WP[:, ix['DEF-foot.R']] - WP[:, [ix['DEF-hips']]][:, 0]
    yl, yr = WP[:, ix['DEF-foot.L'], 1], WP[:, ix['DEF-foot.R'], 1]
    low = np.where(yl < yr, 0, 1); fz = np.where(low == 0, fl[:, 2], fr[:, 2])
    vz = np.gradient(np.unwrap(fz, period=1e9)) * FPS; st = (np.minimum(yl, yr) < min(yl.min(), yr.min()) + .01)
    speed = float(-np.median(vz[st & (np.abs(np.gradient(low)) == 0)])) / legL
    drift = (WP[-1, ix['DEF-hips']] - WP[0, ix['DEF-hips']]) / legL
    q16 = np.round(np.clip(L, -1, 1) * 32767).astype('<i2'); h16 = np.round(np.clip(hip, -2, 2) * 16383).astype('<i2')
    out['clips'][key] = {'name': nm, 'dur': round(n / FPS if loop else dur, 4), 'n': n, 'loop': loop, 'speed': round(speed, 4), 'q': b64(q16), 'hip': b64(h16)}
    print(f'{key:9s} {nm:22s} n={n:3d} dur={dur:.2f} loop={loop} speed={speed:.3f} legs/s  hipdrift={drift.round(3)} hip range y=({hip[:,1].min():.3f},{hip[:,1].max():.3f})')
json.dump(out, open(OUT, 'w'), separators=(',', ':'))
import os; print('bytes', os.path.getsize(OUT))
