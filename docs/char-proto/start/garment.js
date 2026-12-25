// 상의 몸통·목둘레 천 만들기.
// VRoid는 옷 밑 피부를 지워 두어서(등허리·골반), 피부를 본떠 만든 옷은 뒤가 뻥 뚫리고 목이 헐렁했다.
// 몸통은 '높이 × 둘레' 격자, 목 둘레는 '방향 × 목에서 거리' 격자로 천을 새로 짜서, 실제 옷처럼 몸을 한 바퀴 감싸고 자연스럽게 늘어지게 한다.
import * as THREE from 'three';
const TAU = Math.PI * 2, sst = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x) };
// 옷 종류별 늘어짐: drop = 가슴·날개뼈 아래로 1m 내려갈 때 안으로 들어오는 양(작을수록 박스핏), flare = 밑단 퍼짐, rise = 엉덩이 위로 올라가며 들어가는 양, wave = 밑단 물결, hang = 어깨·가슴에서 밑단까지 곧게 떨어지는 정도(0 = 몸에 붙음, 1 = 완전히 곧게)
const FIT = { 1: { drop: .3, rise: .4, flare: .002, wave: .002, hang: .4 }, 2: { drop: .14, rise: .22, flare: -.004, wave: .003, hang: .6 }, 3: { drop: .3, rise: .4, flare: -.002, wave: .0015, hang: .45 }, 4: { drop: .28, rise: .38, flare: .003, wave: .0025, hang: .45 }, 5: { drop: .34, rise: .42, flare: .005, wave: .0008, hang: .36 }, 6: { drop: .32, rise: .4, flare: .002, wave: .001, hang: .35 } };

// 여자 몸 모델의 맵시: 가슴 아래에서 허리로 들어왔다가 골반에서 다시 나온다(너무 붙지 않게 여유는 남김). shade = 가슴 밑·허리 그늘 세기
const FITF = { 1: { drop: .5, rise: .5, flare: .003, wave: .0015, hang: .08, shade: .8 }, 2: { drop: .3, rise: .34, flare: -.003, wave: .002, hang: .3, shade: .6 }, 3: { drop: .55, rise: .5, flare: -.001, wave: .001, hang: .06, shade: .85 }, 4: { drop: .44, rise: .44, flare: .003, wave: .002, hang: .14, shade: .75 }, 5: { drop: .46, rise: .5, flare: .006, wave: .0006, hang: .1, shade: .8 }, 6: { drop: .5, rise: .5, flare: .002, wave: .001, hang: .08, shade: .8 } };

// 삼각형들을 격자에 칠한다: map(x,y,z) → [가로칸(한 바퀴 = NA), 세로칸, 값]. 겹치면 큰 값
function raster(T, map, NA, NB) {
  const G = new Float32Array(NA * NB).fill(NaN), p = [0, 0, 0];
  for (let t = 0; t < T.length; t += 9) {
    for (let k = 0; k < 3; k++) p[k] = map(T[t + k * 3], T[t + k * 3 + 1], T[t + k * 3 + 2]);
    const [A, B, C] = p, un = q => q - A[0] > NA / 2 ? q - NA : q - A[0] < -NA / 2 ? q + NA : q, bx = un(B[0]), cx = un(C[0]);
    const x0 = Math.ceil(Math.min(A[0], bx, cx)), x1 = Math.floor(Math.max(A[0], bx, cx)), y0 = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]))), y1 = Math.min(NB - 1, Math.floor(Math.max(A[1], B[1], C[1])));
    if (x1 - x0 > NA / 2) continue; const den = (B[1] - C[1]) * (A[0] - cx) + (cx - bx) * (A[1] - C[1]); if (Math.abs(den) < 1e-9) continue;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const u = ((B[1] - C[1]) * (x - cx) + (cx - bx) * (y - C[1])) / den, v = ((C[1] - A[1]) * (x - cx) + (A[0] - cx) * (y - C[1])) / den, w = 1 - u - v; if (u < -1e-3 || v < -1e-3 || w < -1e-3) continue;
      const i = y * NA + ((x % NA) + NA) % NA, val = u * A[2] + v * B[2] + w * C[2]; if (!(G[i] >= val)) G[i] = val } }
  return G;
}
// 빈 칸을 둘레 값으로 매끈하게 메운다(라플라스)
function fill(G, NA, NB) {
  const hole = [], known = []; for (let i = 0; i < G.length; i++) (isNaN(G[i]) ? hole : known).push(i); if (!known.length) return null; if (!hole.length) return G;
  // 먼저 가까운 값으로 채워 넣고 다듬는다
  let left = hole.slice(); for (let g = 0; g < NA + NB && left.length; g++) { const nx = [], set = []; for (const i of left) { const y = Math.floor(i / NA), x = i % NA; let s = 0, n = 0; for (const j of [y * NA + (x + 1) % NA, y * NA + (x + NA - 1) % NA, y ? i - NA : -1, y < NB - 1 ? i + NA : -1]) if (j >= 0 && !isNaN(G[j])) { s += G[j]; n++ } if (n) set.push([i, s / n]); else nx.push(i) } for (const [i, v] of set) G[i] = v; left = nx }
  for (let it = 0; it < 160; it++) for (const i of hole) { const y = Math.floor(i / NA), x = i % NA; let s = G[y * NA + (x + 1) % NA] + G[y * NA + (x + NA - 1) % NA], n = 2; if (y) { s += G[i - NA]; n++ } if (y < NB - 1) { s += G[i + NA]; n++ } G[i] += 1.5 * (s / n - G[i]) }
  return G;
}
function blur(G, NA, NB, it, w) { const Q = G.slice(); for (let k = 0; k < it; k++) { for (let y = 0; y < NB; y++) for (let x = 0; x < NA; x++) { const i = y * NA + x, u = y ? i - NA : i, d = y < NB - 1 ? i + NA : i; Q[i] = G[i] + w(y, x) * ((G[y * NA + (x + 1) % NA] + G[y * NA + (x + NA - 1) % NA] + G[u] + G[d]) / 4 - G[i]) } G.set(Q) } return G }

// 격자 정점의 뼈 가중치: 가장 가까운 셸 정점 값을 가져와 격자 위에서 부드럽게 섞는다(pin 줄은 셸과 똑같이 움직이게 고정)
function weights(P, NA, NB, wpts, wsk, bones, hipI, pin, toHip) {
  const N = NA * NB, B = new Map(), cell = .03, key = (x, y, z) => ((Math.floor(x / cell) + 512) * 1024 + Math.floor(y / cell) + 512) * 1024 + Math.floor(z / cell) + 512;
  for (let i = 0; i < wpts.length; i += 3) { const k = key(wpts[i], wpts[i + 1], wpts[i + 2]); (B.get(k) || B.set(k, []).get(k)).push(i / 3) }
  const ids = [], col = new Map(), dense = []; const near = new Int32Array(N);
  for (let n = 0; n < N; n++) { const x = P[n * 3], y = P[n * 3 + 1], z = P[n * 3 + 2]; let best = 1e9, bi = -1;
    for (let r = 1; r < 9 && bi < 0; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) { if (r > 1 && Math.max(Math.abs(a), Math.abs(b), Math.abs(c)) < r) continue; const L = B.get(key(x + a * cell, y + b * cell, z + c * cell)); if (L) for (const i of L) { const d = (wpts[i * 3] - x) ** 2 + (wpts[i * 3 + 1] - y) ** 2 + (wpts[i * 3 + 2] - z) ** 2; if (d < best) { best = d; bi = i } } }
    near[n] = bi; const v = new Map(); if (bi >= 0) for (const [bn, w] of wsk[bi]) if (w > 0) { let k = bones.indexOf(bn); if (k < 0) k = hipI; if (!col.has(k)) { col.set(k, ids.length); ids.push(k) } v.set(col.get(k), (v.get(col.get(k)) || 0) + w) } dense.push(v) }
  const K = ids.length || 1; let W = new Float32Array(N * K), Q = new Float32Array(N * K); dense.forEach((v, n) => { for (const [k, w] of v) W[n * K + k] = w });
  for (let it = 0; it < 10; it++) { for (let y = 0; y < NB; y++) for (let x = 0; x < NA; x++) { const n = y * NA + x, f = pin(y) ? 0 : .8, nb = [y * NA + (x + 1) % NA, y * NA + (x + NA - 1) % NA, y ? n - NA : n, y < NB - 1 ? n + NA : n]; for (let k = 0; k < K; k++) { let s = 0; for (const m of nb) s += W[m * K + k]; Q[n * K + k] = W[n * K + k] + f * (s / 4 - W[n * K + k]) } } [W, Q] = [Q, W] }
  // 밑단은 골반에 얹혀 움직인다(바지 허리와 같은 움직임이어야 비져 나오지 않는다)
  if (toHip && col.has(hipI)) { const h = col.get(hipI); for (let n = 0; n < N; n++) { const m = toHip(Math.floor(n / NA)); if (m > 0) { for (let k = 0; k < K; k++) W[n * K + k] *= 1 - m; W[n * K + h] += m } } }
  const si = new Uint16Array(N * 4), sw = new Float32Array(N * 4);
  for (let n = 0; n < N; n++) { const o = []; for (let c = 0; c < Math.min(4, K); c++) { let b = -1; for (let k = 0; k < K; k++) if (!o.includes(k) && (b < 0 || W[n * K + k] > W[n * K + b])) b = k; o.push(b) } let s = 0; for (const k of o) s += W[n * K + k]; if (s < 1e-6) { si[n * 4] = Math.max(0, hipI); sw[n * 4] = 1; continue } o.forEach((k, c) => { si[n * 4 + c] = ids[k] ?? 0; sw[n * 4 + c] = W[n * K + k] / s }) }
  return { si: new THREE.BufferAttribute(si, 4), sw: new THREE.BufferAttribute(sw, 4), near };
}

// 목둘레 고리 재기: 목 밑동의 살갗을 한 바퀴 돌며 앞 -2.2cm, 옆 +2.4cm, 뒤 +0.6cm 높이에서 목이 얼마나 굵은지 보고, 목 안쪽 한 점에서 본 각도를 cos 곡선으로 맞춘다
const NT = 15;
// 고리 바깥으로 덮는 너비: 앞뒤는 0.75rad, 옆은 어깨 끝을 넘지 않게
export function neckDT(W, x, z) { const N = W.nk, d = Math.max(1e-4, Math.hypot(x, z - N.z)), s = (x / d) ** 4, sd = Math.min(.75, Math.atan2(W.X.shoulder * 1.04, .04) - (N.a[0] - N.a[2])); return (.75 + (sd - .75) * s) / NT }
export function neckRing(W, z, r0) {
  const T = [], v = new THREE.Vector3(), NA = 48, y0 = W.neckY - .06, dy = .004, NB = 32, C = W.neckY - .035;
  for (const m of W.skins) { const g = m.geometry, P = g.attributes.position, I = g.index, ms = [].concat(m.material), w = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).toArray(w, i * 3);
    const O = W._idx && W._idx.get(m), src = O ? O.a : I.array, gs = (O ? O.groups : g.groups).length ? (O ? O.groups : g.groups) : [{ start: 0, count: src.length, materialIndex: 0 }];
    for (const q of gs) { if (!/SKIN/i.test((ms[q.materialIndex] || ms[0]).name)) continue; for (let t = q.start; t < q.start + q.count; t += 3) { const a = src[t] * 3, b = src[t + 1] * 3, c = src[t + 2] * 3; if (Math.min(w[a + 1], w[b + 1], w[c + 1]) < y0 - .02 || Math.max(w[a + 1], w[b + 1], w[c + 1]) > W.neckY + .08 || Math.abs(w[a]) > .12) continue; for (const i of [a, b, c]) T.push(w[i], w[i + 1], w[i + 2]) } } }
  const G = fill(raster(T, (x, y, q) => [((Math.atan2(x, q - z) / TAU * NA) % NA + NA) % NA, (y - y0) / dy, Math.hypot(x, q - z)], NA, NB), NA, NB); let a0 = 0, a1 = 0, a2 = 0;
  for (let a = 0; a < NA; a++) { const c = Math.cos(a / NA * TAU), h = .024 + (c > 0 ? (-.022 - .024) * c ** 1.5 : (.006 - .024) * c * c), d = G ? Math.min(r0 * 1.7, Math.max(r0, G[Math.round((h + W.neckY - y0) / dy) * NA + a])) : r0 * 1.3, t = Math.atan2(d, W.neckY + h - C); a0 += t / NA; a1 += 2 * t * c / NA; a2 += 2 * t * Math.cos(2 * a / NA * TAU) / NA }
  return { z, y: C, r0, a: [a0, a1, a2], side: Math.sin(a0 - a2) * (G ? Math.min(r0 * 1.7, Math.max(r0, G[Math.round((.024 + W.neckY - y0) / dy) * NA + NA / 4])) : r0 * 1.3) };
}
// 셸에서 뺄 삼각형: 몸통 격자·목둘레 격자가 대신하는 곳
export function torsoZone(W, def) {
  const yTop = W.shJ.y - (def.armX !== undefined ? .04 : .07), xs = W.X.shoulder * 1.0, N = W.nk;
  // 여자 몸 모델은 이음새가 가슴 한가운데를 지나 각이 졌다 → 앞쪽만 이음새를 쇄골 가까이로 올린다
  const up = W.fem && def.armX === undefined ? .052 : 0, cz = W.spineZ, rise = (x, zz) => up ? up * sst(((zz - cz) / Math.max(1e-4, Math.hypot(x, zz - cz)) - .7) / .2) : 0, top = (x, zz) => yTop + rise(x, zz);
  return { yTop, xs, rise, top, body: (x, y, zz) => y < top(x, zz) - .014, neck: (x, y, z, m = 0) => { if (!N || Math.hypot(x, y - N.y, z - N.z) > .2) return false; return Math.atan2(Math.hypot(x, z - N.z), y - N.y) < W.neckT(x, z) + neckDT(W, x, z) * (NT - 2.8) + m } };
}

/* T = 셸 삼각형(휴식 자세 월드 좌표 9개씩), orig = 원래 하의 삼각형(이보다 바깥으로 덮는다) */
export function torsoGarment(W, def, T, orig, wpts, wnrm, wsk, cl) {
  const z = torsoZone(W, def), cz = W.spineZ, FT = W.fem ? FITF : FIT, fit = def.thin ? { ...FT[1], flare: 0, wave: 0 } : FT[def.kind] || FT[4], mesh = W.skins[0], bones = mesh.skeleton.bones, hipI = bones.indexOf(W.vrm.humanoid.getRawBoneNode('hips'));
  const inv = new THREE.Matrix4().copy(mesh.matrixWorld).invert(), out = [];
  const finish = (P, NA, NB, flip, sk, extra) => { const N = NA * NB, pos = new Float32Array(N * 3), v = new THREE.Vector3(), idx = [];
    for (let i = 0; i < N; i++) { v.fromArray(P, i * 3).applyMatrix4(inv); v.toArray(pos, i * 3) }
    for (let y = 0; y < NB - 1; y++) for (let x = 0; x < NA; x++) { const a = y * NA + x, b = y * NA + (x + 1) % NA, c = a + NA, d = b + NA; if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    // 셸과 만나는 줄은 셸의 법선을 그대로 써서 그늘 경계가 이어지게
    const nr = g.attributes.normal, M3 = new THREE.Matrix3().setFromMatrix4(inv), nw = new Float32Array(N * 3), inv3 = new THREE.Matrix3().setFromMatrix4(mesh.matrixWorld);
    for (let i = 0; i < N; i++) { const t = extra.join(Math.floor(i / NA)), j = sk.near[i]; if (t > 0 && j >= 0) { v.set(wnrm[j * 3], wnrm[j * 3 + 1], wnrm[j * 3 + 2]).applyMatrix3(M3).normalize(); nr.setXYZ(i, nr.getX(i) + (v.x - nr.getX(i)) * t, nr.getY(i) + (v.y - nr.getY(i)) * t, nr.getZ(i) + (v.z - nr.getZ(i)) * t) } v.fromBufferAttribute(nr, i).normalize(); nr.setXYZ(i, v.x, v.y, v.z); v.applyMatrix3(inv3).normalize().toArray(nw, i * 3) }
    g.setAttribute('wpos', new THREE.BufferAttribute(P, 3)); g.setAttribute('skinIndex', sk.si); g.setAttribute('skinWeight', sk.sw); g.setAttribute('cf', new THREE.BufferAttribute(W.cfW(def, P, N), 3));
    g.setAttribute('fo', new THREE.BufferAttribute(extra.fo, 2)); g.setAttribute('ed', new THREE.BufferAttribute(extra.ed, 1)); if (extra.sh) g.setAttribute('sh', new THREE.BufferAttribute(extra.sh, 1));
    const nol = new Float32Array(N); for (let i = 0; i < N; i++) nol[i] = extra.join(Math.floor(i / NA)) > 0 ? 1 : 0; g.setAttribute('nol', new THREE.BufferAttribute(nol, 1));
    return { geo: g, nw } };
  const loops = [];
  // ---- 몸통
  { const NA = 80, dy = .0115, hem = cl[0], y0 = hem - dy * .6, yEnd = z.yTop + .04, NB = Math.ceil((yEnd - y0) / dy) + 1;
    // 세로 칸 높이는 방향마다 조금 다르다: 앞쪽은 이음새가 높아서 칸이 길다 (KY = 배율)
    const KY = new Float32Array(NA), RT = new Float32Array(NA); for (let a = 0; a < NA; a++) { RT[a] = z.rise(Math.sin(a / NA * TAU), cz + Math.cos(a / NA * TAU)); KY[a] = 1 + RT[a] / (yEnd - y0) } const Y = (y, a) => y0 + y * dy * KY[a];
    const map = (x, y, zz) => [((Math.atan2(x, zz - cz) / TAU * NA) % NA + NA) % NA, (y - y0) / dy / (1 + z.rise(x, zz) / (yEnd - y0)), Math.hypot(x, zz - cz)];
    const A = []; for (let t = 0; t < T.length; t += 9) if (Math.min(Math.abs(T[t]), Math.abs(T[t + 3]), Math.abs(T[t + 6])) < z.xs || (Math.max(T[t + 1], T[t + 4], T[t + 7]) < W.armB && Math.max(Math.abs(T[t]), Math.abs(T[t + 3]), Math.abs(T[t + 6])) < z.xs * 1.9)) for (let k = 0; k < 9; k++) A.push(T[t + k]);
    const R = raster(A, map, NA, NB), S = fill(R.slice(), NA, NB); if (!S) return null;
    const under = raster(orig, map, NA, NB), G = S.slice(), cosT = new Float32Array(NA); for (let a = 0; a < NA; a++) cosT[a] = Math.cos(a / NA * TAU);
    // 원래 하의(허리띠·치마 허리)보다 5mm 바깥으로 — 단, 헐렁한 옷이라도 3.5cm까지만
    for (let i = 0; i < G.length; i++) if (under[i] > 0) G[i] = Math.max(G[i], Math.min(under[i] + (def.thin ? .001 : .006), S[i] + .035));
    // 조끼: 겨드랑이 밑 살은 팔로 이어지며 옆으로 뻗는다 → 옆선을 겨드랑이 7cm 아래 폭에서 멈추고, 진동둘레의 깊이도 그 폭에 맞춘다
    if (def.armX !== undefined) { const yr = Math.max(1, Math.round((W.armB - .075 - y0) / dy)); let lim = 0; for (let a = 0; a < NA; a++) lim = Math.max(lim, S[yr * NA + a] * Math.abs(Math.sin(a / NA * TAU))); lim += .004; for (let y = yr; y < NB; y++) for (let a = 0; a < NA; a++) { const s1 = Math.abs(Math.sin(a / NA * TAU)), i = y * NA + a; if (s1 > .1) { S[i] = Math.min(S[i], lim / s1); G[i] = Math.min(G[i], lim / s1) } } out.armW = lim }
    // 천은 오목한 곳(등골·가슴 사이·허리 뒤)에 붙지 않고 건너간다: 단면마다 볼록 껍질
    const h = new Float32Array(NA), H = new Float32Array(NA);
    for (let y = 0; y < NB; y++) { for (let t = 0; t < NA; t++) { let m = 0; for (let a = 0; a < NA; a++) m = Math.max(m, G[y * NA + a] * cosT[(t - a + NA) % NA]); h[t] = m }
      for (let a = 0; a < NA; a++) { let m = 1e9; for (let d = -17; d <= 17; d++) m = Math.min(m, h[(a + d + NA) % NA] / cosT[(d + NA) % NA]); H[a] = m } for (let a = 0; a < NA; a++) G[y * NA + a] += (H[a] - G[y * NA + a]) * .9 }
    // 늘어짐: 가슴·날개뼈에서 아래로 drop만큼만 들어오고, 엉덩이에서 위로도 갑자기 꺼지지 않게
    for (let y = NB - 2; y >= 0; y--) for (let a = 0; a < NA; a++) { const side = Math.abs(Math.sin(a / NA * TAU)); G[y * NA + a] = Math.max(G[y * NA + a], G[(y + 1) * NA + a] - dy * KY[a] * (fit.drop + .3 * side ** 4)) }
    for (let y = 1; y < NB; y++) for (let a = 0; a < NA; a++) G[y * NA + a] = Math.max(G[y * NA + a], G[(y - 1) * NA + a] - dy * KY[a] * fit.rise);
    // 떨어짐: 세로 줄마다 위쪽 볼록선(가슴·날개뼈 ↔ 엉덩이)을 구해 hang만큼 당긴다 — 허리가 잘록하게 꺼지고 밑단만 종처럼 퍼지는 것을 막는다
    if (fit.hang) { const nT = Math.min(NB - 1, Math.round((z.yTop - .05 - y0) / dy)); for (let a = 0; a < NA; a++) { const side = Math.abs(Math.sin(a / NA * TAU)), k = fit.hang * (def.thin ? .5 : 1) * (1 - .55 * side ** 6), st = [];
      for (let y = 0; y <= nT; y++) { const r = G[y * NA + a]; while (st.length > 1) { const [y1, r1] = st[st.length - 1], [y2, r2] = st[st.length - 2]; if ((r1 - r2) * (y - y2) <= (r - r2) * (y1 - y2)) st.pop(); else break } st.push([y, r]) }
      for (let q = 0; q + 1 < st.length; q++) for (let y = st[q][0]; y < st[q + 1][0]; y++) { const i = y * NA + a, r = st[q][1] + (st[q + 1][1] - st[q][1]) * (y - st[q][0]) / (st[q + 1][0] - st[q][0]); G[i] += Math.max(0, r - G[i]) * k } } }
    blur(G, NA, NB, 5, () => .7); if (def.thin) for (let i = 0; i < G.length; i++) G[i] -= .005;
    for (let y = 0; y < NB; y++) {
      for (let a = 0; a < NA; a++) { const yy = Y(y, a), w = Math.max(0, 1 - (yy - hem) / .09), t = sst((yy - (z.yTop + RT[a] - .075)) / .05), an = a / NA * TAU, i = y * NA + a; let r = G[i] + fit.flare * w * w + fit.wave * w * (Math.sin(an * 5 + 1.3) + .7 * Math.sin(an * 9 + 4.1) + .5 * Math.sin(an * 14 + yy * 20)); if (!def.thin) r = Math.max(r, (S[i] + .0055) * sst((hem + .12 - yy) / .05)); r += (S[i] - .0012 - (W.fem ? .0030 : .0018) * sst((yy - z.yTop - RT[a] + (W.fem ? .008 : 0)) / .014) - r) * t; G[i] = r } }
    const N = NA * NB, P = new Float32Array(N * 3), fo = new Float32Array(N * 2), ed = new Float32Array(N), sh = new Float32Array(N);
    // 그늘: 아래로 갈수록 안으로 들어가는 면(가슴 밑)과, 위아래보다 꺼진 곳(허리)
    if (fit.shade) { const st = [], nT = Math.min(NB - 2, Math.round((z.yTop - .02 - y0) / dy)); for (let a = 0; a < NA; a++) { const D = dy * KY[a]; st.length = 0;
        for (let y = 0; y <= nT; y++) { const r = G[y * NA + a]; while (st.length > 1) { const [y1, r1] = st[st.length - 1], [y2, r2] = st[st.length - 2]; if ((r1 - r2) * (y - y2) <= (r - r2) * (y1 - y2)) st.pop(); else break } st.push([y, r]) }
        for (let q = 0; q + 1 < st.length; q++) for (let y = st[q][0]; y < st[q + 1][0]; y++) { const i = y * NA + a, r = st[q][1] + (st[q + 1][1] - st[q][1]) * (y - st[q][0]) / (st[q + 1][0] - st[q][0]), sl = (G[i + NA] - G[i]) / D; sh[i] = Math.min(1, 2.1 * Math.max(0, sl - .04) + .4 * Math.max(0, r - G[i]) / .02) * fit.shade } }
      blur(sh, NA, NB, 5, () => .7) }
    for (let y = 0; y < NB; y++) for (let a = 0; a < NA; a++) { const i = y * NA + a, an = a / NA * TAU, yy = Y(y, a); P[i * 3] = Math.sin(an) * G[i]; P[i * 3 + 1] = yy; P[i * 3 + 2] = cz + Math.cos(an) * G[i];
      const side = Math.abs(Math.sin(an)); fo[i * 2] = Math.min(1, Math.max(0, 1 - (yy - hem) / .09) + .45 * Math.exp(-(((yy - W.Y.spine) / .05) ** 2)) * (.4 + side) + .5 * sst((yy - z.yTop + .06) / .06) * side); fo[i * 2 + 1] = 2; ed[i] = Math.max(0, yy - hem) }
    const sk = weights(P, NA, NB, wpts, wsk, bones, hipI, y => y0 + y * dy > z.yTop - .03, y => sst((hem + .075 - y0 - y * dy) / .055)), F = finish(P, NA, NB, false, sk, { fo, ed, sh, join: y => sst((y0 + y * dy - (z.yTop - .045)) / .02) });
    out.push(F.geo);
    // 밑단 고리
    const pts = [], v = []; for (let a = 0; a < NA; a++) { const r = G[a] + (G[NA + a] - G[a]) * .6 + .0004, an = a / NA * TAU; pts.push([Math.sin(an) * r, hem + .0015, cz + Math.cos(an) * r]); v.push(a) }
    const rn = new Float32Array(NA * 3); for (let a = 0; a < NA; a++) { rn[a * 3] = Math.sin(a / NA * TAU); rn[a * 3 + 2] = Math.cos(a / NA * TAU) }
    loops.push({ pts, v, r: v.map(a => a + NA), typ: 'h', mesh, inv, F: { p: P, n: rn }, si: sk.si, sw: sk.sw, made: 1 });
    // 진단·보조 천 판정용 점
    out.pts = P; out.nrm = F.nw;
  }
  // ---- 목 둘레
  if (W.nk) { const NA = 72, NB = NT, N0 = W.nk, map = (x, y, q) => { const d = Math.hypot(x, q - N0.z), u = y - N0.y; return [((Math.atan2(x, q - N0.z) / TAU * NA) % NA + NA) % NA, (Math.atan2(d, u) - W.neckT(x, q)) / neckDT(W, x, q), Math.hypot(d, u)] };
    const A = []; for (let t = 0; t < T.length; t += 9) if (Math.hypot(T[t], T[t + 1] - N0.y, T[t + 2] - N0.z) < .24) for (let k = 0; k < 9; k++) A.push(T[t + k]);
    const S = fill(raster(A, map, NA, NB), NA, NB);
    if (S) { const G = S.slice(); blur(G, NA, NB, 12, y => y > NB - 3 ? 0 : .7);
      const N = NA * NB, P = new Float32Array(N * 3), fo = new Float32Array(N * 2), ed = new Float32Array(N);
      for (let y = 0; y < NB; y++) for (let a = 0; a < NA; a++) { const i = y * NA + a, an = a / NA * TAU, sx = Math.sin(an), c = Math.cos(an), DT = neckDT(W, sx, N0.z + c), t = W.neckT(sx, N0.z + c) + (y - .15) * DT, r = G[i] - (y > NB - 3 ? .0014 : 0); P[i * 3] = sx * Math.sin(t) * r; P[i * 3 + 1] = N0.y + Math.cos(t) * r; P[i * 3 + 2] = N0.z + c * Math.sin(t) * r; ed[i] = y * DT * r; fo[i * 2] = .1; fo[i * 2 + 1] = 3 }
      const sk = weights(P, NA, NB, wpts, wsk, bones, hipI, y => y > NB - 4), F = finish(P, NA, NB, true, sk, { fo, ed, join: y => sst((y - NB + 4.5) / 2.5) });
      out.push(F.geo);
      const pts = [], v = []; for (let a = 0; a < NA; a++) { const i = a * 3; pts.push([0, 1, 2].map(k => P[i + k] + (P[i + NA * 3 + k] - P[i + k]) * .2)); v.push(a) }
      // 테두리 방향: 바깥으로 살짝 기울고 위로 서게
      const fr = p => { const o = new THREE.Vector3(p[0], 0, p[2] - N0.z).normalize(), S2 = o.clone().multiplyScalar(-.28).add(new THREE.Vector3(0, .96, 0)).normalize(), n = o.multiplyScalar(.96).add(new THREE.Vector3(0, .28, 0)).normalize(); return [n, S2] };
      loops.push({ pts, v, r: v.map(a => a + NA), typ: 'n', mesh, inv, F: { p: P, n: F.nw }, si: sk.si, sw: sk.sw, made: 1, fr }) } }
  // ---- 소맷부리: 자르는 선(x)에서 소매 굵기를 재서 고른 고리로
  if (cl[2] < 1e3 && def.armX === undefined) for (const sg of [1, -1]) { const NA = 28, NB = 9, dx = .005, x0 = cl[2] - .03; let cy = 0, cc = 0, n = 0; const A = [];
    for (let t = 0; t < T.length; t += 9) { const a = T[t] * sg, b = T[t + 3] * sg, c = T[t + 6] * sg; if (Math.max(a, b, c) < x0 - .01 || Math.min(a, b, c) > cl[2] + .03) continue; for (let k = 0; k < 9; k++) A.push(T[t + k]); for (const [q, k] of [[a, 0], [b, 3], [c, 6]]) if (Math.abs(q - cl[2]) < .05) { cy += T[t + k + 1]; cc += T[t + k + 2]; n++ } }
    if (n < 6) continue; cy /= n; cc /= n;
    const G = fill(raster(A, (x, y, q) => [((Math.atan2(q - cc, y - cy) / TAU * NA) % NA + NA) % NA, (x * sg - x0) / dx, Math.hypot(y - cy, q - cc)], NA, NB), NA, NB); if (!G) continue;
    const row = Math.round((cl[2] - x0) / dx); let r = new Float32Array(NA); for (let a = 0; a < NA; a++) r[a] = Math.max(G[(row - 1) * NA + a], G[row * NA + a]); for (let it = 0; it < 6; it++) r = r.map((v, a) => (r[(a + 1) % NA] + r[(a + NA - 1) % NA] + 2 * v) / 4);
    const P = new Float32Array(NA * 3), nr = new Float32Array(NA * 3), pts = [], v = []; for (let a = 0; a < NA; a++) { const c = Math.cos(a / NA * TAU), q = Math.sin(a / NA * TAU); nr[a * 3 + 1] = c; nr[a * 3 + 2] = q; P[a * 3] = sg * (cl[2] - .001); P[a * 3 + 1] = cy + c * (r[a] + .0006); P[a * 3 + 2] = cc + q * (r[a] + .0006); pts.push([P[a * 3], P[a * 3 + 1], P[a * 3 + 2]]); v.push(a) }
    const sk = weights(P, NA, 1, wpts, wsk, bones, hipI, () => false);
    loops.push({ pts, v, r: v, typ: 's', mesh, inv, F: { p: P, n: nr }, si: sk.si, sw: sk.sw, made: 1, fr: p => [new THREE.Vector3(0, p[1] - cy, p[2] - cc).normalize(), new THREE.Vector3(sg, 0, 0)] }) }
  return { geos: out, armW: out.armW, loops, pts: out.pts, nrm: out.nrm, mesh };
}

// 플레어 스커트: 골반에 딱 맞는 허리에서 시작해 주름을 잡으며 퍼진다. 상의 밑단이 허리를 덮는다
export function skirtGeo(W) {
  const cz = W.spineZ, NA = 144, T = [], v = new THREE.Vector3(), top = W.Y.hips + .032, len = (W.Y.hips - W.Y.knee) * .74, NB = 22, dy = (len + .032) / (NB - 1), map = (x, y, q) => [((Math.atan2(x, q - cz) / TAU * NA) % NA + NA) % NA, (top - y) / dy, Math.hypot(x, q - cz)];
  for (const m of W.skins) { const g = m.geometry, P = g.attributes.position, O = W._idx && W._idx.get(m), I = O ? O.a : g.index.array, w = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).toArray(w, i * 3);
    for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3; if (Math.max(w[a + 1], w[b + 1], w[c + 1]) < top - len || Math.min(w[a + 1], w[b + 1], w[c + 1]) > top + .02 || Math.abs(w[a]) > W.legX + .14) continue; for (const i of [a, b, c]) T.push(w[i], w[i + 1], w[i + 2]) } }
  const G = fill(raster(T, map, NA, NB), NA, NB), R = new Float32Array(NA * NB), lx = W.legX, G0 = G.slice(); blur(G, NA, NB, 6, () => .6);
  for (let y = 0; y < NB; y++) for (let a = 0; a < NA; a++) { const i = y * NA + a, an = a / NA * TAU, t = Math.max(0, y * dy - .03 - W.hemLow) / (len - W.hemLow), e = 1 / Math.hypot(Math.sin(an) / (lx + .185), Math.cos(an) / (lx + .15)), body = Math.max(G[i] + .011, G0[i] + .009) + (W.fem ? .002 : .011) * Math.min(1, y * dy / .045);
    R[i] = y ? Math.max(body, R[i - NA] + dy * .1) : body; R[i] = Math.max(R[i], (G[a] + .007) + (e - G[a] - .007) * Math.min(1, t * 1.02) ** .85) }
  const N = NA * NB, P = new Float32Array(N * 3), fo = new Float32Array(N * 2), ed = new Float32Array(N), idx = [];
  for (let y = 0; y < NB; y++) for (let a = 0; a < NA; a++) { const i = y * NA + a, an = a / NA * TAU, t = Math.max(0, y * dy - .035) / len, q = an * 16 + .5 * Math.sin(an * 3), r = R[i] + .015 * Math.sqrt(t) * (Math.sin(q) + .3 * Math.sin(2 * q + .8));
    P[i * 3] = Math.sin(an) * r; P[i * 3 + 1] = top - y * dy + .004 * t * Math.sin(an * 5); P[i * 3 + 2] = cz + Math.cos(an) * r; fo[i * 2] = .2; ed[i] = (NB - 1 - y) * dy;
    if (y < NB - 1) { const b = y * NA + (a + 1) % NA, c = i + NA, d = b + NA; idx.push(i, c, b, b, c, d) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals(); g.setAttribute('wpos', new THREE.BufferAttribute(P.slice(), 3)); g.setAttribute('cf', new THREE.BufferAttribute(W.cfW({}, P, N), 3)); g.setAttribute('fo', new THREE.BufferAttribute(fo, 2)); g.setAttribute('ed', new THREE.BufferAttribute(ed, 1));
  const o = g.clone(), n = g.attributes.normal, p = o.attributes.position; for (let i = 0; i < N; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * .0022, p.getY(i) + n.getY(i) * .0022, p.getZ(i) + n.getZ(i) * .0022);
  return { g, o };
}
