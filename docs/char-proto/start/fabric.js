// 영업 길드 · 옷감 텍스처
// 옷이 '색만 칠한 피부'처럼 보이지 않도록, 천 종류마다 실제 짜임을 흉내 낸 반복 무늬(타일)를 만든다.
// R = 밝기(실 사이 홈은 어둡게), G = 높이(조명이 짜임을 따라 꺾이게), B = 씨실(청바지의 흰 가로실)
// 밉맵을 만들어 멀리서는 자연스럽게 평균색으로 사라진다(셰이더에서 바로 그리던 결은 멀리서 물결무늬가 생겼다).
import * as THREE from 'three';

const N = 256;
// 천 종류별 값: tile = 무늬 한 장의 실제 크기(m), bump = 짜임 높낮이 세기, sheen = 비스듬한 면의 보풀 광택,
// alb = 짜임 명암 세기, heather = 중간 크기(수 cm) 실 염색 얼룩, fold = 접힌 주름 세기, weft = 흰 씨실 비율(청바지), fade = 허벅지·무릎 물빠짐
export const FABRIC = {
  1: { n: '면 저지(티셔츠)', tile: .016, bump: .9, sheen: .12, alb: .34, heather: .05, fold: .75 },
  2: { n: '골지 니트', tile: .03, bump: 1.6, sheen: .2, alb: .55, heather: .04, fold: .45 },
  3: { n: '울 능직(정장)', tile: .02, bump: .6, sheen: .1, alb: .42, heather: .07, fold: .7 },
  4: { n: '데님', tile: .02, bump: .9, sheen: .03, alb: .46, heather: .05, weft: .26, fade: .3, fold: .8 },
  5: { n: '기모 스웨트(후드)', tile: .03, bump: .8, sheen: .2, alb: .36, heather: .04, fold: .8 },
  6: { n: '포플린(셔츠)', tile: .012, bump: .5, sheen: .06, alb: .24, heather: .02, fold: 1 },
  7: { n: '면 능직(치노)', tile: .016, bump: .65, sheen: .05, alb: .32, heather: .05, fold: .8 },
};

const fract = x => x - Math.floor(x), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sst = x => { x = clamp(x); return x * x * (3 - 2 * x) };
function hash(x, y, s = 0) { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295 }
// 이어 붙여도 끊기지 않는 값 잡음 (주기 px, py 칸)
function vnoise(u, v, px, py, s) {
  const x = u * px, y = v * py, xi = Math.floor(x), yi = Math.floor(y), fx = sst(x - xi), fy = sst(y - yi), m = (a, p) => ((a % p) + p) % p;
  const a = hash(m(xi, px), m(yi, py), s), b = hash(m(xi + 1, px), m(yi, py), s), c = hash(m(xi, px), m(yi + 1, py), s), d = hash(m(xi + 1, px), m(yi + 1, py), s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
const fbm = (u, v, p, s, oct = 3) => { let t = 0, w = .5, sum = 0; for (let o = 0; o < oct; o++) { t += vnoise(u, v, p << o, p << o, s + o) * w; sum += w; w *= .5 } return t / sum };

// 편물 코(V자): 칸 안 좌표(0~1)에서 두 다리의 높이
function knitV(fx, fy) {
  const leg = (cx, dir) => { const x = fx - (cx + dir * (fy - .5) * .28); return clamp(1 - (x / .23) ** 2) };
  const h = Math.max(leg(.28, -1), leg(.72, 1)), tuck = clamp(1 - Math.abs(fy - .5) * 2.2);
  return h * (.75 + .25 * tuck);
}
const GEN = {
  // 면 저지: 세로줄(웨일) 8줄 × 코 10단
  1: (u, v) => { const fx = fract(u * 8), fy = fract(v * 10), h = knitV(fx, fy), n = vnoise(u, v, 32, 32, 1); return [.5 + (h - .55) * .7 + (n - .5) * .15, h * .85 + n * .15, 0] },
  // 골지 니트: 겉뜨기 기둥(솟음) 60% + 안뜨기 골(꺼짐) 40%, 4골
  2: (u, v) => { const fx = fract(u * 4), inR = fx < .6, kx = fx / .6, fy = fract(v * 7), n = vnoise(u, v, 16, 16, 2);
    if (!inR) { const g = Math.sin((fx - .6) / .4 * Math.PI); return [.24 + n * .08, .08 + g * .06, 0] }
    const h = knitV(kx, fy) * Math.sin(kx * Math.PI) ** .35; return [.5 + (h - .5) * .7 + (n - .5) * .1, .3 + h * .7, 0] },
  // 울 능직: 45° 가는 사선 6줄 + 섬유 잡음
  3: (u, v) => { const p = fract(u * 6 + v * 6), h = .5 + .5 * Math.cos(p * Math.PI * 2), n = vnoise(u, v, 64, 64, 3); return [.5 + (h - .5) * .5 + (n - .5) * .3, h * .7 + n * .3, 0] },
  // 데님 3/1 능직: 오른쪽 위로 오르는 사선(약 63°), 날실(파랑)이 대부분이고 골에 흰 씨실, 세로 실마다 굵기 차이(슬럽)
  4: (u, v) => { const p = fract(u * 12 + v * 6), h = sst((Math.cos(p * Math.PI * 2) + .35) / 1.2), col = Math.floor(u * 48), sl = vnoise(col / 48, v, 48, 3, 4);
    const weft = sst((.62 - h) / .3) * (.7 + .6 * vnoise(u, v, 24, 96, 5)); return [.5 + (h - .5) * .45 + (sl - .5) * .35, h * .8 + sl * .2, clamp(weft)] },
  // 기모 스웨트: 부드러운 잡음 + 작은 보풀 알갱이
  5: (u, v) => { const n = fbm(u, v, 8, 6, 3), d = vnoise(u, v, 40, 40, 9), pill = sst((d - .82) / .1); return [.5 + (n - .5) * .5 + pill * .18, n * .8 + pill * .3, 0] },
  // 포플린: 가는 바둑판 짜임(칸마다 가로·세로 실이 번갈아 위로), 날실·씨실 색이 살짝 다름
  6: (u, v) => { const cx = Math.floor(u * 12), cy = Math.floor(v * 12), fx = fract(u * 12), fy = fract(v * 12), up = (cx + cy) % 2 === 0;
    const h = up ? Math.sin(fy * Math.PI) : Math.sin(fx * Math.PI), n = vnoise(u, v, 48, 48, 7); return [.5 + (up ? .06 : -.06) + (h - .6) * .35 + (n - .5) * .1, h * .85 + n * .15, 0] },
  // 치노 능직: 정장보다 굵은 사선 5줄
  7: (u, v) => { const p = fract(u * 5 + v * 5), h = sst((Math.cos(p * Math.PI * 2) + .2) / 1.1), n = vnoise(u, v, 40, 40, 8); return [.5 + (h - .5) * .55 + (n - .5) * .2, h * .8 + n * .2, 0] },
};
function mk(data, n, an = 1) {
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = an; t.needsUpdate = true; return t;
}
const cache = {};
export function fabTex(k) {
  if (!GEN[k]) k = 1; if (cache[k]) return cache[k];
  const d = new Uint8Array(N * N * 4), g = GEN[k];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = g((x + .5) / N, (y + .5) / N), i = (y * N + x) * 4; d[i] = clamp(r[0]) * 255; d[i + 1] = clamp(r[1]) * 255; d[i + 2] = clamp(r[2]) * 255; d[i + 3] = 255 }
  return cache[k] = mk(d, N, 2);
}
// 중간 크기 얼룩용 잡음: R·G = 서로 다른 크기의 부드러운 얼룩, B = 세로로 길쭉한 줄(데님 실 굵기 차이)
let NT = null;
export function noiseTex() {
  if (NT) return NT; const n = 128, d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x + .5) / n, v = (y + .5) / n, i = (y * n + x) * 4;
    d[i] = fbm(u, v, 4, 11) * 255; d[i + 1] = fbm(u, v, 8, 21) * 255; d[i + 2] = (vnoise(u, v, 64, 2, 31) * .7 + vnoise(u, v, 128, 4, 32) * .3) * 255; d[i + 3] = 255 }
  return NT = mk(d, n);
}
// 접힌 주름(드레이프): 손으로 칠한 것처럼 위쪽은 또렷하고 아래로 번지는 휘어진 그림자 획을 흩뿌린다. R = 그림자, G = 그림자 바로 위의 밝은 능선
let CT = null;
export function creaseTex() {
  if (CT) return CT; const n = 256, a = new Float32Array(n * n), b = new Float32Array(n * n), K = 30;
  for (let c = 0; c < K; c++) {
    const r = k => hash(c, k, 77), cx = r(1) * n, cy = ((c + r(2) * .8) / K) * n, ang = (r(3) - .5) * 1.15, L = (.16 + r(4) * .34) * n, wd = (.022 + r(5) * .04) * n, cv = (r(6) - .5) * 1.1 / n, dep = .55 + r(7) * .45, ca = Math.cos(ang), sa = Math.sin(ang), B = Math.ceil(L / 2 + wd * 2);
    for (let y = -B; y <= B; y++) for (let x = -B; x <= B; x++) {
      const s = x * ca + y * sa, h = 2 * s / L; if (h <= -1 || h >= 1) continue; const tp = 1 - h * h, w = wd * (.3 + .7 * tp), t = -(-x * sa + y * ca) + cv * s * s;
      const i = ((Math.round(cy + y) % n + n) % n) * n + (Math.round(cx + x) % n + n) % n;
      const sh = t < 0 ? sst(1 + t / (w * .22)) : clamp(1 - t / w) ** 1.4, hi = t < 0 && t > -w ? Math.sin(-t / w * Math.PI) : 0;
      a[i] = Math.max(a[i], sh * dep * Math.sqrt(tp)); b[i] = Math.max(b[i], hi * dep * tp);
    } }
  const d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 3] = 255 }
  return CT = mk(d, n);
}

/* 원래 입고 있는 VRoid 옷(MToon)에도 짜임을 입힌다. 옷 그림(UV)은 그대로 두고 밝기만 짜임대로 흔들며, 흰 옷이 하얗게 날아가지 않게 노출을 누른다 */
const WEAVE_GLSL = `
uniform sampler2D ftex;uniform vec3 fo;
vec3 clothExpo(vec3 c){float l=max(max(c.r,c.g),c.b);return c*(l>.55?(.55+.42*(1.-exp(-(l-.55)/.42)))/l:1.);}`;
// 옷 안쪽 면(앉았을 때 밑단 안감, 소매 속)은 그늘지게 어둡게 한다
export function weaveOriginal(root) {
  root.traverse(o => { if (!o.isMesh || !o.geometry.attributes.uv) return;
    for (const m of [].concat(o.material)) { if (!m || !m.isMToonMaterial || m.isOutline || m.userData.weave || !/(Tops|Bottoms|Onepiece).*CLOTH/i.test(m.name)) continue;
      const F = FABRIC[/Tops/i.test(m.name) ? 1 : 7], u = { ftex: { value: fabTex(/Tops/i.test(m.name) ? 1 : 7) }, fo: { value: new THREE.Vector3(uvScale(o, m) / F.tile / 1.5, F.alb, 0) } };
      m.userData.weave = u; const p0 = m.onBeforeCompile, k0 = m.customProgramCacheKey;
      m.onBeforeCompile = (s, r) => { p0.call(m, s, r); Object.assign(s.uniforms, u);
        s.fragmentShader = s.fragmentShader.replace('void main() {', WEAVE_GLSL + '\nvoid main() {').replace('vec3 col = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;', `vec3 col = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
  { float wv = texture2D( ftex, uv * fo.x ).r - .5; col = clothExpo( col ); col += wv * fo.y * 2. * ( col * .85 + .03 ); if ( ! gl_FrontFacing ) col *= .4; }`) };
      m.customProgramCacheKey = () => k0.call(m) + 'weave2'; m.needsUpdate = true } });
}
// 옷 그림 1칸(UV 0~1)이 실제 몇 m인지: 삼각형 넓이 비로 잰다
function uvScale(o, m) {
  const g = o.geometry, P = g.attributes.position, U = g.attributes.uv, I = g.index, mi = Array.isArray(o.material) ? o.material.indexOf(m) : -1, gr = mi >= 0 ? g.groups.filter(x => x.materialIndex === mi) : [{ start: 0, count: I ? I.count : P.count }];
  let A = 0, B = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (const G of gr) for (let t = G.start; t + 2 < G.start + G.count; t += 9) { const i = I ? I.getX(t) : t, j = I ? I.getX(t + 1) : t + 1, k = I ? I.getX(t + 2) : t + 2;
    a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, j).sub(a); c.fromBufferAttribute(P, k).sub(a); A += b.cross(c).length();
    B += Math.abs((U.getX(j) - U.getX(i)) * (U.getY(k) - U.getY(i)) - (U.getX(k) - U.getX(i)) * (U.getY(j) - U.getY(i))) }
  return B > 0 ? Math.sqrt(A / B) : 1;
}
