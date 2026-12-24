// 영업 길드 · 팔 자세 계산: '손이 갈 자리'를 정하면 어깨·팔꿈치·손목을 사람 관절처럼 푼다
// 모든 값은 '왼팔' 기준(+x 바깥, +y 위, +z 앞)이고 오른팔은 거울로 뒤집는다. 길이 단위는 팔 길이(위팔+아래팔 = 1), 원점은 어깨 관절.
//  H(x,y,z) 손목 자리 · O 팔꿈치를 바깥으로 더 벌리기 · N(x,y,z) 손바닥이 향할 쪽 · W 손목 젖히기(+) · D 손목 옆으로(+새끼손가락 쪽)
import * as THREE from 'three';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const sst = x => (x = x < 0 ? 0 : x > 1 ? 1 : x) * x * (3 - 2 * x), cl = (x, a, b) => x < a ? a : x > b ? b : x;
const H = V(), S = V(), v = V(), d = V(), p = V(), E = V(), W = V(), u = V(), f = V(), b = V(), Y = V(), n = V(), a = V(), _m = new THREE.Matrix4(), _e = new THREE.Euler(), _i = Q(), _t = Q();
const X1 = new THREE.Vector3(1, 0, 0), Y1 = new THREE.Vector3(0, 1, 0), Z1 = new THREE.Vector3(0, 0, 1);

/* G = 이 캐릭터의 치수(미터, 가슴뼈 기준): C 쇄골 뿌리, S 쇄골→어깨 관절, la 위팔, lb 아래팔, hw·dp 몸통 반너비·앞 두께, y0·y1 몸통 아래·위 높이
   out = { sh, up, lo, ha } 쿼터니언 4개(어깨뼈·위팔·아래팔·손) */
export function solveArm(G, t, out) {
  const A = G.la + G.lb;
  H.set(t.x, t.y, t.z).multiplyScalar(A).add(G.C).add(G.S);
  // 손목이 몸통 안으로 들어가지 않게: 몸통을 타원 기둥으로 보고 앞으로 밀어낸다
  if (H.y > G.y0 && H.y < G.y1 && t.z > -.05) { const mx = H.x / G.hw; if (Math.abs(mx) < 1) { const zm = G.dp * Math.sqrt(1 - mx * mx) + .035; if (H.z < zm) H.z += (zm - H.z) * sst((1 - Math.abs(mx)) / .25) } }
  v.copy(H).sub(G.C).sub(G.S); const r0 = v.length() / A, dy = v.y / (r0 * A || 1), dz = v.z / (r0 * A || 1);
  // 어깨뼈(쇄골)도 같이 움직인다: 팔을 들면 어깨가 올라가고, 앞으로 뻗으면 어깨가 따라 나온다(견갑-상완 리듬)
  const rz = .34 * sst((dy + .25) / 1.2) * cl(r0 / .6, 0, 1) + (t.S || 0), ry = -.16 * Math.max(0, dz) * cl(r0 / .8, 0, 1) + .08 * Math.max(0, -dz);
  out.sh.setFromEuler(_e.set(0, ry, rz)); S.copy(G.S).applyQuaternion(out.sh).add(G.C);
  v.copy(H).sub(S); const r = cl(v.length(), Math.abs(G.la - G.lb) + .02, A * .9975); d.copy(v).normalize();
  // 팔꿈치가 향할 쪽: 기본은 아래·바깥. 팔을 내리면 뒤로, 머리 위로 들면 바깥·살짝 앞으로, 몸을 가로지르면 더 바깥으로
  const up = d.y; p.set(.42 + .5 * Math.max(0, -d.x), -1, -(.22 + 1.1 * sst((-up - .35) / .6) - .5 * sst((up - .2) / .5)));
  if (t.O) { p.x += t.O * 2; p.y += t.O * .75; p.z *= Math.max(.3, 1 - t.O * .55) }
  p.addScaledVector(d, -p.dot(d)); if (p.lengthSq() < 1e-5) p.set(1, 0, 0).addScaledVector(d, -d.x); p.normalize();
  const ca = cl((G.la * G.la + r * r - G.lb * G.lb) / (2 * G.la * r), -1, 1), sa = Math.sqrt(1 - ca * ca);
  E.copy(S).addScaledVector(d, G.la * ca).addScaledVector(p, G.la * sa); W.copy(S).addScaledVector(d, r);
  u.copy(E).sub(S).normalize(); f.copy(W).sub(E).normalize(); const c = cl(u.dot(f), -1, 1), th = Math.acos(c);
  b.copy(f).addScaledVector(u, -c); if (b.lengthSq() < 1e-6) b.copy(p).negate().addScaledVector(u, p.dot(u)); b.normalize();
  // 위팔: x축 = 팔 방향, z축 = 접히는 쪽 → 팔꿈치는 경첩처럼 한 방향으로만 굽는다
  Y.crossVectors(b, u); _m.makeBasis(u, Y, b); out.up.setFromRotationMatrix(_m).premultiply(_i.copy(out.sh).invert());
  out.lo.setFromAxisAngle(Y1, -th);
  // 손바닥 방향: 아래팔이 도는 만큼(엎침·뒤침 ±85°)만 돌린다
  n.set(t.nx, t.ny, t.nz).addScaledVector(f, -(t.nx * f.x + t.ny * f.y + t.nz * f.z)); a.copy(Y).negate(); let ph = 0;
  if (n.lengthSq() > .01) { n.normalize(); ph = Math.atan2(n.dot(v.crossVectors(f, a)), n.dot(a)); if (ph > 2.6) ph -= Math.PI * 2; ph = cl(ph, -1.5, 1.45) }
  out.ha.setFromAxisAngle(X1, ph).multiply(_t.setFromAxisAngle(Z1, cl(t.W || 0, -1.1, 1.1))).multiply(_t.setFromAxisAngle(Y1, cl(t.D || 0, -.35, .5)));
  return out;
}
export const mirror = q => q.set(q.x, -q.y, -q.z, q.w);
export const armOut = () => ({ sh: Q(), up: Q(), lo: Q(), ha: Q() });
// 걷기·서기용: 어깨 앞뒤 각(th, +앞), 팔꿈치 굽힘(fx), 옆으로 벌림(ab) → 손목 자리
export function swing(G, th, fx, ab, o) { const la = G.la / (G.la + G.lb), lb = 1 - la, t2 = th + fx, ca = Math.cos(ab), ab2 = ab * .55; o.x = la * Math.sin(ab) + lb * Math.sin(ab2) * .6; o.y = -(la * ca * Math.cos(th) + lb * Math.cos(ab2) * Math.cos(t2)); o.z = la * ca * Math.sin(th) + lb * Math.cos(ab2) * Math.sin(t2); return o }
