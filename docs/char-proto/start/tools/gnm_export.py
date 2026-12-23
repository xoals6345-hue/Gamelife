# GNM Body v4(Google, Apache-2.0) → 영업 길드용 실측 마네킹 GLB
# - 피부 메시만(31,750정점), 모션캡처 기준 T자세로 맞춰 굽고(bind), 관절 회전 0 = 세계축 정렬
# - 뼈: 조종 관절 64 + GNM 꼬임 보조뼈(팔·다리 자기 꼬임 제거 4 + 0.25/0.5/0.75 보조 24) = 92
# - 체형 모프 7종(키·팔 길이·다리 길이·어깨·골반·성별·체격) + 모프별 관절 이동량(extras)
# 사용: PYTHONPATH=<GNM 저장소> python gnm_export.py <Quaternius glTF 폴더> <출력.glb>
import sys, json, struct; sys.dont_write_bytecode = True
import numpy as np
from gnm.shape import gnm_numpy, gnm_utils
sys.path.insert(0, __import__('os').path.dirname(__file__)); from gltf_mini import G, qmul, qinv, qrot
SRC, OUT = sys.argv[1], sys.argv[2]
g = gnm_numpy.GNM.from_remote(version=gnm_numpy.GNMMajorVersion.V4, variant=gnm_numpy.GNMVariant.BODY)
N = list(g.joint_names); P = np.array(g.joint_parent_indices); J0 = np.asarray(g.template_joint_positions, float); nJ = len(N)
idx = gnm_utils.region_to_component_indices_map(gnm_utils.BasisType.IDENTITY, g); sk = np.array(idx['skel']); bi = np.array(idx['body'])
IDN = list(g.identity_names); JB = np.asarray(g.joint_identity_basis, float); W = np.asarray(g.skeletal_pca_mapping, float); SD = np.linalg.norm(W, axis=0)
# --- 1) 모션캡처 기준 T자세 방향
q = G(SRC + '/AnimationLibrary_Godot_Standard.gltf', SRC + '/AnimationLibrary_Godot_Standard.bin'); qi = {n: i for i, n in enumerate(q.names)}
T, R = q.sample(q.anim('A_TPose'), np.array([0.0])); QP, _ = q.fk(T, R); QP = QP[0]
def sdir(a, b): d = QP[qi[b]] - QP[qi[a]]; return d / np.linalg.norm(d)
ALIGN = {}
for s, S in (('left', 'L'), ('right', 'R')):
    # 빗장뼈(shoulder)는 GNM 원래 방향 유지: 원본 리그의 shoulder 뼈는 가슴 앞에서 시작해 뒤로 뻗어, 맞추면 팔이 뒤로 빠진다
    ALIGN[f'{s}_arm'] = (f'{s}_elbow', sdir(f'DEF-upper_arm.{S}', f'DEF-forearm.{S}'))
    ALIGN[f'{s}_elbow'] = (f'{s}_hand', sdir(f'DEF-forearm.{S}', f'DEF-hand.{S}'))
    ALIGN[f'{s}_hand'] = (f'{s}_hand_middle_1', sdir(f'DEF-hand.{S}', f'DEF-f_middle.01.{S}'))
    for gf, rf in (('index', 'f_index'), ('middle', 'f_middle'), ('ring', 'f_ring'), ('pinky', 'f_pinky'), ('thumb', 'thumb')):
        d1, d2 = sdir(f'DEF-{rf}.01.{S}', f'DEF-{rf}.02.{S}'), sdir(f'DEF-{rf}.02.{S}', f'DEF-{rf}.03.{S}')
        ALIGN[f'{s}_hand_{gf}_1'] = (f'{s}_hand_{gf}_2', d1); ALIGN[f'{s}_hand_{gf}_2'] = (f'{s}_hand_{gf}_3', d2); ALIGN[f'{s}_hand_{gf}_3'] = (f'{s}_hand_{gf}_4', d2)
    ALIGN[f'{s}_leg'] = (f'{s}_knee', sdir(f'DEF-thigh.{S}', f'DEF-shin.{S}'))
    ALIGN[f'{s}_knee'] = (f'{s}_foot', sdir(f'DEF-shin.{S}', f'DEF-foot.{S}'))
def arc(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); c = np.cross(a, b); w = 1 + a @ b
    qq = np.array([*c, w]); return qq / np.linalg.norm(qq)
def tpose(J):
    Rw = np.tile([0, 0, 0, 1.0], (nJ, 1)); Pw = J.copy()
    for j in range(nJ):
        p = P[j]; Rp = Rw[p] if p >= 0 else np.array([0, 0, 0, 1.0])
        if p >= 0: Pw[j] = Pw[p] + qrot(Rp, J[j] - J[p])
        Rw[j] = Rp
        if N[j] in ALIGN:
            c, d = ALIGN[N[j]]; cur = qrot(Rp, J[N.index(c)] - J[j]); Rw[j] = qmul(arc(cur, d), Rp)
    L = np.array([qmul(qinv(Rw[P[j]]), Rw[j]) if P[j] >= 0 else Rw[j] for j in range(nJ)])
    return L, Rw, Pw
def aa(qq):
    qq = qq * np.sign(qq[..., 3:4] + 1e-12); s = np.linalg.norm(qq[..., :3], axis=-1, keepdims=True); ang = 2 * np.arctan2(s, qq[..., 3:4])
    return np.where(s > 1e-9, qq[..., :3] / np.maximum(s, 1e-12) * ang, 2 * qq[..., :3])
assert all(P[j] < j for j in range(nJ))
L0, RW0, PW0 = tpose(J0)
ROT = g.world_aligned_to_bone_aligned_rotations(aa(L0).astype(np.float32))
def posed(ident):
    V = np.asarray(g(identity=ident.astype(np.float32), rotations=ROT), float)
    Jc = J0 + np.einsum('i,ijk->jk', ident[sk], JB[sk]) if ident[sk].any() else J0
    Pw = Jc.copy()
    for j in range(nJ):
        if P[j] >= 0: Pw[j] = Pw[P[j]] + qrot(RW0[P[j]], Jc[j] - Jc[P[j]])
    return V, Pw
zero = np.zeros(g.identity_dim)
V0, PJ = posed(zero)
skin = np.asarray(g.vertex_groups)[list(g.vertex_group_names).index('skin')] > .5
F = np.asarray(g.triangles); F = F[skin[F].all(1)]
keepv = np.where(skin)[0]; remap = -np.ones(len(skin), int); remap[keepv] = np.arange(len(keepv)); F = remap[F]
lift = -V0[keepv, 1].min()
print('bind T-pose: hands', PJ[N.index('left_hand')].round(3), PJ[N.index('right_hand')].round(3), 'feet min y', round(-lift, 4))
# --- 2) 체형 모프
rng = np.random.default_rng(7); Z = rng.standard_normal((8000, 61)); C = Z @ W
Js = J0[None] + np.einsum('si,ijk->sjk', C, JB[sk]); hd = N.index('head')
Hs = Js[:, hd, 1] + (V0[keepv, 1].max() - PJ[hd, 1])
beta = ((C - C.mean(0)) * (Hs - Hs.mean())[:, None]).mean(0) / Hs.var()
def skel(names, k=1.0):
    c = zero.copy()
    for n in names: o = IDN.index('skel_' + n); c[o] = k * SD[list(sk).index(o)]
    return c
MORPHS = []
c = zero.copy(); c[sk] = beta * .10; MORPHS.append(('tall', c, '키 +10cm (GNM 키-골격 회귀)'))
MORPHS.append(('armL', skel(['left_elbow', 'left_hand', 'right_elbow', 'right_hand']), '팔 길이 +1σ'))
MORPHS.append(('legL', skel(['left_knee', 'left_foot', 'right_knee', 'right_foot']), '다리 길이 +1σ'))
MORPHS.append(('sh', skel(['left_arm', 'right_arm']), '어깨(빗장뼈) +1σ'))
MORPHS.append(('hip', skel(['left_leg', 'right_leg']), '골반 너비 +1σ'))
c = zero.copy(); c[bi[1]] = 1; MORPHS.append(('fem', c, '성별 축 body_001 (+여성형)'))
c = zero.copy(); c[bi[0]] = 1; MORPHS.append(('build', c, '체격 축 body_000 (+살집)'))
def meas(Pw):
    j = lambda n: Pw[N.index(n)]
    return {'arm': np.linalg.norm(j('left_arm') - j('left_elbow')) + np.linalg.norm(j('left_elbow') - j('left_hand')), 'leg': np.linalg.norm(j('left_leg') - j('left_knee')) + np.linalg.norm(j('left_knee') - j('left_foot')),
            'sh': j('left_arm')[0] - j('right_arm')[0], 'hip': j('left_leg')[0] - j('right_leg')[0]}
m0 = meas(PJ); mdata = []; mdel = []
for nm, c, label in MORPHS:
    V, Pw = posed(c); dv = (V - V0)[keepv]; dj = Pw - PJ; m = meas(Pw)
    rel = {k: round(float(m[k] / m0[k] - 1), 5) for k in m0}
    if nm == 'tall': rel['H'] = round(float(V[keepv, 1].max() - V[keepv, 0].min() * 0 - V0[keepv, 1].max()), 5)
    mdata.append({'name': nm, 'label': label, 'rel': rel, 'joints': {N[j]: [round(float(x), 5) for x in dj[j]] for j in range(nJ) if np.abs(dj[j]).max() > 1e-5}})
    mdel.append(dv); print(f'morph {nm:6s} max|dv|={np.abs(dv).max():.3f} rel={rel}')
# --- 3) 꼬임 보조뼈와 피부 가중치(88행 → 뼈 92개, 정점당 4개)
rig = g.deformation_rig; ci = np.asarray(rig.control_joint_indices); td = np.asarray(rig.twist_driver_indices); tf = np.asarray(rig.twist_fractions)
SW = np.asarray(rig.skinning_weights, float)[:, keepv]
bones = list(N); par = list(P); bpos = [PJ[j] for j in range(nJ)]; row2bone = {}; twist = []
child = {'left_arm': 'left_elbow', 'right_arm': 'right_elbow', 'left_elbow': 'left_hand', 'right_elbow': 'right_hand', 'left_leg': 'left_knee', 'right_leg': 'right_knee', 'left_knee': 'left_foot', 'right_knee': 'right_foot'}
for d in range(len(ci)):
    c = ci[d]
    if td[d] < 0: row2bone[d] = c; continue
    nm = f'{N[c]}_tw{int(round(tf[d] * 100)):02d}'; bones.append(nm); par.append(c); bpos.append(PJ[c]); row2bone[d] = len(bones) - 1
    ax = PJ[N.index(child[N[c]])] - PJ[c]; ax = ax / np.linalg.norm(ax)
    twist.append({'bone': nm, 'ctrl': N[c], 'driver': N[td[d]], 'frac': round(float(tf[d]), 4), 'axis': [round(float(x), 5) for x in ax]})
nB = len(bones); WB = np.zeros((nB, SW.shape[1]))
for d in range(len(ci)): WB[row2bone[d]] += SW[d]
top = np.argsort(-WB, axis=0)[:4].T; tw = np.take_along_axis(WB.T, top, 1); tw = tw / tw.sum(1, keepdims=True)
wq = np.round(tw * 255).astype(int); wq[:, 0] += 255 - wq.sum(1)
print('bones', nB, 'twist helpers', len(twist))
# --- 4) GLB 쓰기
V = V0[keepv].copy(); V[:, 1] += lift
def vnorm(V, F):
    n = np.zeros_like(V); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for k in range(3): np.add.at(n, F[:, k], fn)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
NRM = vnorm(V, F)
buf = bytearray(); views = []; accs = []
def add(arr, ctype, typ, target=None, norm=False, minmax=False):
    while len(buf) % 4: buf.append(0)
    off = len(buf); b = arr.tobytes(); buf.extend(b); views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(b), **({'target': target} if target else {})})
    a = {'bufferView': len(views) - 1, 'componentType': ctype, 'count': int(arr.shape[0]), 'type': typ}
    if norm: a['normalized'] = True
    if minmax: a['min'] = arr.min(0).astype(float).tolist(); a['max'] = arr.max(0).astype(float).tolist()
    accs.append(a); return len(accs) - 1
aP = add(V.astype('<f4'), 5126, 'VEC3', 34962, minmax=True); aN = add(NRM.astype('<f4'), 5126, 'VEC3', 34962)
aJ = add(top.astype('<u1'), 5121, 'VEC4', 34962); aW = add(wq.astype('<u1'), 5121, 'VEC4', 34962, norm=True)
aI = add(F.reshape(-1).astype('<u2'), 5123, 'SCALAR', 34963)
targets = []
for dv in mdel:
    assert np.abs(dv).max() < 1
    a = add(np.round(dv * 32767).astype('<i2'), 5122, 'VEC3', 34962, norm=True); accs[a]['min'] = (np.round(dv * 32767).min(0) / 32767).tolist(); accs[a]['max'] = (np.round(dv * 32767).max(0) / 32767).tolist(); targets.append({'POSITION': a})
ibm = np.zeros((nB, 16), '<f4')
for b in range(nB): m = np.eye(4); m[:3, 3] = -(bpos[b] + [0, lift, 0]); ibm[b] = m.T.reshape(-1)
aB = add(ibm, 5126, 'MAT4')
nodes = []
for b in range(nB):
    p = par[b]; t = bpos[b] - (bpos[p] if p >= 0 else -np.array([0, lift, 0]))
    nodes.append({'name': bones[b], 'translation': [float(x) for x in t]})
for b in range(nB):
    ch = [k for k in range(nB) if par[k] == b]
    if ch: nodes[b]['children'] = ch
mesh_node = len(nodes); nodes.append({'name': 'GNM_Body', 'mesh': 0, 'skin': 0})
root = len(nodes); nodes.append({'name': 'GNM', 'children': [0, mesh_node]})
MAP = {'hips': 'hips', 'spine_1': 'spine', 'spine_2': 'chest', 'spine_3': 'upperChest', 'neck': 'neck', 'head': 'head'}
for s in ('left', 'right'):
    MAP.update({f'{s}_shoulder': f'{s}Shoulder', f'{s}_arm': f'{s}UpperArm', f'{s}_elbow': f'{s}LowerArm', f'{s}_hand': f'{s}Hand', f'{s}_leg': f'{s}UpperLeg', f'{s}_knee': f'{s}LowerLeg', f'{s}_foot': f'{s}Foot', f'{s}_toe_base': f'{s}Toes'})
    for gf, vf in (('index', 'Index'), ('middle', 'Middle'), ('ring', 'Ring'), ('pinky', 'Little')):
        MAP.update({f'{s}_hand_{gf}_1': f'{s}{vf}Proximal', f'{s}_hand_{gf}_2': f'{s}{vf}Intermediate', f'{s}_hand_{gf}_3': f'{s}{vf}Distal'})
    MAP.update({f'{s}_hand_thumb_1': f'{s}ThumbMetacarpal', f'{s}_hand_thumb_2': f'{s}ThumbProximal', f'{s}_hand_thumb_3': f'{s}ThumbDistal'})
ex = {'gnm': {'source': 'GNM Body v4 (google/gnm, Apache-2.0) — template identity, posed to mocap T-pose', 'humanoid': MAP, 'twist': twist, 'morphs': mdata, 'lift': lift,
      'measure': {k: round(float(v), 4) for k, v in m0.items()}, 'stature': round(float(V[:, 1].max()), 4),
      'stats': {'statureMean': 1.709, 'statureSD': 0.104, 'elasticity': {'leg': 1.009, 'arm': 1.062, 'shoulder': 1.092, 'hipWidth': 0.22, 'torso': 1.098, 'thigh': 0.925, 'shin': 1.099}}}}
gj = {'asset': {'version': '2.0', 'generator': 'gamelife gnm_export.py', 'copyright': 'GNM Body v4 (c) Google LLC, Apache License 2.0'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
      'scene': 0, 'scenes': [{'nodes': [root], 'extras': ex}], 'nodes': nodes,
      'meshes': [{'name': 'GNM_Body', 'primitives': [{'attributes': {'POSITION': aP, 'NORMAL': aN, 'JOINTS_0': aJ, 'WEIGHTS_0': aW}, 'indices': aI, 'targets': targets}], 'weights': [0] * len(targets), 'extras': {'targetNames': [m[0] for m in MORPHS]}}],
      'skins': [{'joints': list(range(nB)), 'inverseBindMatrices': aB, 'skeleton': 0}], 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
js = json.dumps(gj, separators=(',', ':'), ensure_ascii=False).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
while len(buf) % 4: buf.append(0)
glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf)
open(OUT, 'wb').write(glb); print('wrote', OUT, len(glb), 'bytes; verts', len(V), 'tris', len(F), 'stature', round(float(V[:, 1].max()), 4))
