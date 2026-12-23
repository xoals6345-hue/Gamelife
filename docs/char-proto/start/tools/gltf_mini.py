# 작은 glTF 읽기 도구: 노드 계층, 휴식 자세, 애니메이션 샘플링, FK
import json, numpy as np, struct
CT = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8, 5122: np.int16}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def qmul(a, b):
    ax, ay, az, aw = np.moveaxis(a, -1, 0); bx, by, bz, bw = np.moveaxis(b, -1, 0)
    return np.stack([aw*bx+ax*bw+ay*bz-az*by, aw*by-ax*bz+ay*bw+az*bx, aw*bz+ax*by-ay*bx+az*bw, aw*bw-ax*bx-ay*by-az*bz], -1)
def qinv(q): return q * np.array([-1, -1, -1, 1])
def qrot(q, v):
    u = q[..., :3]; w = q[..., 3:4]
    t = 2 * np.cross(u, v); return v + w * t + np.cross(u, t)
class G:
    def __init__(s, path, binpath):
        s.j = json.load(open(path)); s.b = open(binpath, 'rb').read()
        s.nodes = s.j['nodes']; s.names = [n.get('name', str(i)) for i, n in enumerate(s.nodes)]
        s.parent = [-1] * len(s.nodes)
        for i, n in enumerate(s.nodes):
            for c in n.get('children', []): s.parent[c] = i
        s.order = []; seen = set()
        def visit(i):
            s.order.append(i)
            for c in s.nodes[i].get('children', []): visit(c)
        for i in range(len(s.nodes)):
            if s.parent[i] < 0: visit(i)
        s.rT = np.array([n.get('translation', [0, 0, 0]) for n in s.nodes], float)
        s.rR = np.array([n.get('rotation', [0, 0, 0, 1]) for n in s.nodes], float)
        s.rS = np.array([n.get('scale', [1, 1, 1]) for n in s.nodes], float)
    def acc(s, i):
        a = s.j['accessors'][i]; bv = s.j['bufferViews'][a['bufferView']]
        off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); n = NC[a['type']]
        arr = np.frombuffer(s.b, CT[a['componentType']], a['count'] * n, off).reshape(a['count'], n) if bv.get('byteStride') in (None, 0) else None
        return arr.astype(float)
    def anim(s, name):
        A = next(a for a in s.j['animations'] if a['name'] == name); out = {}
        for ch in A['channels']:
            sm = A['samplers'][ch['sampler']]; t = s.acc(sm['input'])[:, 0]; v = s.acc(sm['output'])
            out[(ch['target']['node'], ch['target']['path'])] = (t, v, sm.get('interpolation', 'LINEAR'))
        return out
    def sample(s, A, tt):
        # 각 노드의 지역 T,R (프레임 수 F)
        F = len(tt); T = np.repeat(s.rT[None], F, 0); R = np.repeat(s.rR[None], F, 0)
        for (ni, path), (t, v, ip) in A.items():
            if path not in ('translation', 'rotation'): continue
            if ip == 'CUBICSPLINE': v = v.reshape(len(t), 3, -1)[:, 1]
            idx = np.clip(np.searchsorted(t, tt, 'right') - 1, 0, len(t) - 1); idx2 = np.minimum(idx + 1, len(t) - 1)
            den = np.where(idx2 > idx, t[idx2] - t[idx], 1); a = np.clip((tt - t[idx]) / den, 0, 1)[:, None]
            if ip == 'STEP': a = a * 0
            if path == 'translation': T[:, ni] = v[idx] * (1 - a) + v[idx2] * a
            else:
                q0 = v[idx]; q1 = v[idx2].copy(); d = (q0 * q1).sum(1, keepdims=True); q1[d[:, 0] < 0] *= -1
                q = q0 * (1 - a) + q1 * a; R[:, ni] = q / np.linalg.norm(q, axis=1, keepdims=True)
        return T, R
    def fk(s, T, R):
        F = T.shape[0]; WR = np.zeros_like(R); WP = np.zeros_like(T)
        for i in s.order:
            p = s.parent[i]
            if p < 0: WR[:, i] = R[:, i]; WP[:, i] = T[:, i]
            else: WR[:, i] = qmul(WR[:, p], R[:, i]); WP[:, i] = WP[:, p] + qrot(WR[:, p], T[:, i] * s.rS[p])
        return WP, WR
