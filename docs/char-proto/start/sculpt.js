// 영업 길드 · 몸 조형: VRoid 기본 몸은 원통에 가까워서(납작한 가슴, 곧은 다리, 처진 어깨) 뼈 배율만으로는 굴곡이 생기지 않는다.
// 옷장을 만들기 전에 T자세의 피부와 원래 옷을 '같은 변형 함수'로 한 번만 다듬는다 → 새로 만드는 옷도 이 몸을 따라간다.
// - 팔·다리: 관절을 잇는 중심선에서 위/아래(바깥/안) · 앞/뒤 네 방향 굵기 배율. s = 0 뿌리, 1 팔꿈치·무릎, 2 손목·발목
// - 몸통: 높이 h(0 = 엉덩관절, 1 = 어깨관절)마다 옆·앞·뒤 배율 + 가슴·등·엉덩이 볼륨(미터)
// 값은 실제 사람 통계(GNM Body 남녀 평균)의 굵기 '흐름'을 따르되 게임 그림체에 맞춰 마른 편으로 잡았다. 사무복 게임이라 과장하지 않는다.
import * as THREE from 'three';

const SHAPE = {
  f: {
    // [s, 위, 아래, 앞, 뒤]
    arm: [[-.3, 1, 1, 1, 1], [0, 1.03, 1.04, 1.06, 1.06], [.2, 1.1, 1.08, 1.12, 1.12], [.5, 1.08, 1.1, 1.08, 1.12], [.85, 1.02, 1.02, 1.02, 1.02], [1, 1.03, 1.02, 1.02, 1.03], [1.3, 1.06, 1.05, 1.05, 1.05], [1.7, .98, .98, .98, .98], [2, .96, .96, .96, .96], [2.4, 1, 1, 1, 1]],
    // [s, 바깥, 안, 앞, 뒤]
    leg: [[-.3, 1.02, 1, 1, 1.03], [0, 1.04, 1.02, 1.03, 1.08], [.2, 1.09, 1.08, 1.1, 1.12], [.45, 1.12, 1.12, 1.14, 1.12], [.75, 1.07, 1.09, 1.12, 1.07], [1, 1.02, 1.05, 1.18, 1.02], [1.25, 1.04, 1.08, 1.4, 1.05], [1.45, 1.02, 1.05, 1.5, 1], [1.75, .99, 1, 1.45, .96], [2, 1, 1, 1.12, 1], [2.4, 1, 1, 1, 1]],
    // [h, 옆, 앞, 뒤, 앞뒤로 옮기기(m)]
    torso: [[-.35, 1, 1, 1.02, 0], [-.1, 1, 1, 1.05, 0], [.05, 1.01, 1, 1.05, 0], [.2, 1.03, 1, 1.05, -.004], [.35, 1.07, 1.02, 1.08, -.012], [.5, 1.1, 1.04, 1.1, -.014], [.6, 1.1, 1.05, 1.1, -.01], [.72, 1.1, 1.04, 1.1, -.002], [.85, 1.1, 1.04, 1.1, 0], [1, 1.05, 1.02, 1.05, 0], [1.15, 1, 1, 1, 0], [1.5, 1, 1, 1, 0]],
    neck: 1.08, lift: .005,
    bust: { a: .012, up: .055, dn: .034, w: .043 }, glute: { a: .012, h: -.02, up: .055, dn: .05, x: .06, w: .05 }, blade: { a: .003, h: .8, x: .06 }
  },
  m: {
    arm: [[-.3, 1, 1, 1, 1], [0, 1.06, 1.02, 1.06, 1.06], [.2, 1.14, 1.03, 1.1, 1.1], [.5, 1.05, 1.04, 1.06, 1.08], [.85, .97, .97, .97, .97], [1, .94, .94, .94, .94], [1.25, .95, .94, .93, .93], [1.6, .93, .93, .92, .92], [2, .97, .97, .96, .96], [2.4, 1, 1, 1, 1]],
    leg: [[-.3, 1.04, 1, 1.02, 1.05], [0, 1.07, 1.03, 1.05, 1.1], [.2, 1.1, 1.08, 1.1, 1.12], [.45, 1.11, 1.12, 1.13, 1.1], [.75, 1.06, 1.1, 1.1, 1.05], [1, 1, 1.04, 1.12, 1], [1.25, .98, 1.02, 1.25, 1], [1.5, .95, .98, 1.32, .95], [1.8, .96, .97, 1.2, .95], [2, 1, 1, 1.05, 1], [2.4, 1, 1, 1, 1]],
    torso: [[-.35, 1.04, 1.02, 1.04, 0], [-.1, 1.06, 1.03, 1.08, 0], [.05, 1.06, 1.03, 1.08, 0], [.2, 1.06, 1.03, 1.06, -.003], [.36, 1.08, 1.04, 1.1, -.009], [.5, 1.09, 1.06, 1.14, -.009], [.65, 1.11, 1.08, 1.18, -.003], [.8, 1.12, 1.1, 1.2, 0], [.92, 1.08, 1.08, 1.14, 0], [1.05, 1.03, 1.03, 1.06, 0], [1.2, 1, 1, 1, 0], [1.5, 1, 1, 1, 0]],
    neck: 1.17, lift: .012,
    bust: { a: .012, up: .045, dn: .034, w: .062, h: .8, x: .068 }, glute: { a: .011, h: -.03, up: .055, dn: .05, x: .06, w: .055 }, blade: { a: .008, h: .82, x: .075 }
  }
};
const lerp = (a, b, t) => a + (b - a) * t, sm = t => t * t * (3 - 2 * t), G = (d, s) => Math.exp(-d * d / (2 * s * s));
// 표를 부드럽게 읽는다 (Catmull-Rom)
const read = (T, s, k) => { const n = T.length; if (s <= T[0][0]) return T[0][k]; if (s >= T[n - 1][0]) return T[n - 1][k]; let i = 0; while (T[i + 1][0] < s) i++; const a = T[i], b = T[i + 1], d = b[0] - a[0], u = (s - a[0]) / d, p = T[Math.max(0, i - 1)], q = T[Math.min(n - 1, i + 2)], m0 = (b[k] - p[k]) / (b[0] - p[0]) * d, m1 = (q[k] - a[k]) / (q[0] - a[0]) * d, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * m1 };
// 부호에 따라 두 배율을 부드럽게 섞는다
const two = (v, kp, km, e) => { const g = v / Math.sqrt(v * v + e * e); return v * ((kp + km) / 2 + (kp - km) / 2 * g) };

export function sculpt(vrm, amount = 1) {
  const H = vrm.humanoid, raw = n => H.getRawBoneNode(n), F = vrm.meta && vrm.meta.metaVersion === '0' ? -1 : 1;
  // VRoid 뼈는 쉬는 자세에서 모두 똑바로라 위치만 더하면 모델 좌표가 된다. 앞 = +z, 왼쪽/오른쪽은 |x|로 접어서 계산한다
  const at = n => { let o = raw(n); if (!o) return null; const p = new THREE.Vector3(); while (o && o !== vrm.scene) { p.add(o.position); o = o.parent } return [Math.abs(p.x), p.y, p.z * F] };
  const meshes = []; let fem = false; vrm.scene.traverse(o => { if (!o.isSkinnedMesh) return; const n = [].concat(o.material).map(m => m.name).join(); if (/HAIR|Face|Eye|Mouth|Brow/i.test(n) && !/Body_\d+_SKIN/i.test(n)) return; if (/F\d\d_\d+_\d+_Body|^F\d\d_/i.test(n)) fem = true; meshes.push(o) });
  const S = SHAPE[fem ? 'f' : 'm'], P = { ua: at('leftUpperArm'), la: at('leftLowerArm'), hd: at('leftHand'), ul: at('leftUpperLeg'), ll: at('leftLowerLeg'), ft: at('leftFoot'), nk: at('neck'), head: at('head') };
  const span = P.ua[1] - P.ul[1], NZ = 36, zMid = new Float32Array(NZ).fill(NaN);
  // 몸통 단면의 앞뒤 가운데: 뼈는 등 쪽에 치우쳐 있어서(허리는 등에서 1.6cm) 피부의 앞·뒤 끝을 재서 그 중간을 쓴다. h = -0.4 ~ 1.1
  { const lo = new Float32Array(NZ).fill(9), hi = new Float32Array(NZ).fill(-9); for (const o of meshes) { if (!/Body_\d+_SKIN/i.test([].concat(o.material).map(m => m.name).join())) continue; const q = o.geometry.attributes.position; for (let i = 0; i < q.count; i++) { if (Math.abs(q.getX(i)) > .05) continue; const k = Math.round(((q.getY(i) - P.ul[1]) / span + .4) / 1.5 * (NZ - 1)); if (k < 0 || k >= NZ) continue; const z = q.getZ(i) * F; lo[k] = Math.min(lo[k], z); hi[k] = Math.max(hi[k], z) } }
    for (let k = 0; k < NZ; k++) if (hi[k] > lo[k] + .05) zMid[k] = (hi[k] + lo[k]) / 2; let f = zMid.findIndex(v => !isNaN(v)); for (let k = 0; k < NZ; k++) if (isNaN(zMid[k])) { if (k < f) zMid[k] = zMid[f]; else { let n = k; while (n < NZ && isNaN(zMid[n])) n++; zMid[k] = n < NZ ? lerp(zMid[k - 1], zMid[n], 1 / (n - k + 1)) : zMid[k - 1] } }
    for (let it = 0; it < 6; it++) { const c = zMid.slice(); for (let k = 1; k < NZ - 1; k++) zMid[k] = (c[k - 1] + 2 * c[k] + c[k + 1]) / 4 } }
  const zAx = y => { const t = Math.max(0, Math.min(NZ - 1.001, ((y - P.ul[1]) / span + .4) / 1.5 * (NZ - 1))), k = Math.floor(t); return lerp(zMid[k], zMid[k + 1], t - k) };
  const grp = new Map(), set = (g, L) => { for (const n of L) { const b = raw(n); if (b) grp.set(b, g) } }; set(0, ['hips', 'spine', 'chest', 'upperChest', 'leftShoulder', 'rightShoulder']); set(3, ['neck', 'head']);
  for (const s of ['left', 'right']) { set(1, [s + 'UpperArm', s + 'LowerArm', s + 'Hand']); set(2, [s + 'UpperLeg', s + 'LowerLeg', s + 'Foot', s + 'Toes']) }
  const gOf = b => { let o = b; while (o && !grp.has(o)) o = o.parent; return o ? grp.get(o) : 0 };
  // 가슴에서 가장 앞으로 나온 점(높이·좌우)을 피부에서 찾는다
  const B = { ...S.bust }; if (B.h === undefined) { let best = -9; for (const o of meshes) { if (!/Body_\d+_SKIN/i.test([].concat(o.material).map(m => m.name).join())) continue; const q = o.geometry.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i), h = (y - P.ul[1]) / span; if (h < .55 || h > .9 || Math.abs(q.getX(i)) > .1) continue; const z = q.getZ(i) * F - zAx(y); if (z > best) { best = z; B.h = h; B.x = Math.max(.045, Math.abs(q.getX(i))) } } } B.h ??= .75; B.x ??= .055 }
  const by = P.ul[1] + B.h * span, gl = S.glute, gy = P.ul[1] + gl.h * span, bd = S.blade, dy = P.ul[1] + bd.h * span;
  const limb = (T, J, up) => (x, y, z, o) => { // J = [뿌리, 가운데, 끝], up: 팔이면 1(위아래 = y), 다리면 0(바깥안 = x)
    const a = up ? x : y, r = J.map(j => up ? j[0] : j[1]); let s = (a - r[0]) / (r[1] - r[0]); if (s > 1) s = 1 + (a - r[1]) / (r[2] - r[1]); const i = s < 1 ? 0 : 1, u = Math.max(i ? 0 : -.5, Math.min(i ? 1.4 : 1, s - i)), A = J[i], C = J[i + 1], c1 = up ? lerp(A[1], C[1], u) : lerp(A[0], C[0], u), c2 = lerp(A[2], C[2], u);
    const p = (up ? y : x) - c1, q = z - c2, p2 = c1 + two(p, read(T, s, 1), read(T, s, 2), .012), q2 = c2 + two(q, read(T, s, 3), read(T, s, 4), .012);
    if (up) { o[0] = x; o[1] = p2 + S.lift * sm(Math.max(0, Math.min(1, 1 - Math.abs(s) / .55))) * (p > 0 ? 1 : .5); o[2] = q2 } else { o[0] = p2; o[1] = y; o[2] = q2 } };
  const arm = limb(S.arm, [P.ua, P.la, P.hd], 1), leg = limb(S.leg, [P.ul, P.ll, P.ft], 0);
  const torso = (x, y, z, o) => { const h = (y - P.ul[1]) / span, za = zAx(y), d = z - za; let nx = x * read(S.torso, h, 1), nz = za + two(d, read(S.torso, h, 2), read(S.torso, h, 3), .02) + read(S.torso, h, 4), ny = y;
    const fr = sm(Math.max(0, Math.min(1, d / .05))), bk = sm(Math.max(0, Math.min(1, -d / .04)));
    nz += B.a * fr * G(y - by, y > by ? B.up : B.dn) * G(x - B.x, x < B.x ? B.w * .8 : B.w);
    nz -= gl.a * bk * G(y - gy, y > gy ? gl.up : gl.dn) * G(x - gl.x, gl.w) + bd.a * bk * G(y - dy, .07) * G(x - bd.x, .05);
    // 어깨선: 목 옆에서 어깨 끝으로 갈수록 처지는 것을 살짝 들어 올린다
    ny += S.lift * sm(Math.max(0, Math.min(1, (x - .025) / (P.ua[0] - .025)))) * sm(Math.max(0, Math.min(1, (h - .82) / .16))); o[0] = nx; o[1] = ny; o[2] = nz };
  const nkL = P.head[1] - P.nk[1], neck = (x, y, z, o) => { const t = (y - P.nk[1]) / nkL, k = 1 + (S.neck - 1) * sm(Math.max(0, Math.min(1, (t + .9) / .7))) * sm(Math.max(0, Math.min(1, (.75 - t) / .6))), c = lerp(P.nk[2], P.head[2], Math.max(0, Math.min(1, t))); o[0] = x * k; o[1] = y; o[2] = c + (z - c) * k };
  const FN = [torso, arm, leg, neck], t0 = [0, 0, 0], map = (x, y, z, w, out) => { const sg = x < 0 ? -1 : 1, X = Math.abs(x), Z = z * F; let a = 0, b = 0, c = 0; for (let g = 0; g < 4; g++) if (w[g] > 0) { FN[g](X, y, Z, t0); a += t0[0] * w[g]; b += t0[1] * w[g]; c += t0[2] * w[g] } out[0] = (X + (a - X) * amount) * sg; out[1] = y + (b - y) * amount; out[2] = (Z + (c - Z) * amount) * F };
  const done = new Set(), p0 = [0, 0, 0], p1 = [0, 0, 0], p2 = [0, 0, 0], n = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), W = [0, 0, 0, 0];
  for (const o of meshes) { const g = o.geometry, pos = g.attributes.position, nor = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight; if (!pos || !si || done.has(pos)) continue; done.add(pos); const bg = o.skeleton.bones.map(gOf);
    for (let i = 0; i < pos.count; i++) { W[0] = W[1] = W[2] = W[3] = 0; let sum = 0; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); W[bg[si.getComponent(i, k)]] += w; sum += w } if (!sum) continue; for (let k = 0; k < 4; k++) W[k] /= sum;
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); map(x, y, z, W, p0);
      if (nor) { n.fromBufferAttribute(nor, i); u.set(Math.abs(n.y) < .9 ? 0 : 1, Math.abs(n.y) < .9 ? 1 : 0, 0).cross(n).normalize(); v.copy(n).cross(u); const e = .002; map(x + u.x * e, y + u.y * e, z + u.z * e, W, p1); map(x + v.x * e, y + v.y * e, z + v.z * e, W, p2); u.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]); v.set(p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]); u.cross(v); if (u.lengthSq() > 1e-14) { u.normalize(); if (u.dot(n) < 0) u.negate(); nor.setXYZ(i, u.x, u.y, u.z) } }
      pos.setXYZ(i, p0[0], p0[1], p0[2]) }
    pos.needsUpdate = true; if (nor) nor.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere() }
  return { fem, bust: B };
}
