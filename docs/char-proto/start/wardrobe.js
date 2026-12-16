// 영업 길드 · VRoid 옷장
// VRoid 아바타의 몸 메시에서 부위(몸통·팔·다리·발·손)를 골라 살짝 부풀린 '몸에 붙는 옷'을 만든다.
// 같은 뼈대로 움직이므로 걷고 뛰어도 옷이 따라온다. 남녀 아바타 모두 같은 방식.
import * as THREE from 'three';

const grad = (() => { const d = new Uint8Array([120, 200, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t })();

/* ---------- 무늬 (멈춘 자세 기준 좌표로 그려서 옷을 따라 움직임) ---------- */
export const PATTERNS = [
  { k: 0, n: '민무늬' }, { k: 1, n: '가로 줄무늬' }, { k: 2, n: '체크' }, { k: 3, n: '도트' }, { k: 4, n: '청바지' }, { k: 5, n: '니트 골지' }, { k: 6, n: '헤링본' }];
function clothMat(color, color2, pat, pt) {
  const m = new THREE.MeshToonMaterial({ color, gradientMap: grad });
  // pt: 정장 V넥 칠하기 {va:[y0,폭], vb:[y0,폭]|null, z:가슴앞 기준, shirt:색}
  m.userData.u = { c2: { value: new THREE.Color(color2) }, pat: { value: pat },
    vOn: { value: pt ? 1 : 0 }, vA: { value: new THREE.Vector4(pt ? pt.va[0] : 0, pt ? pt.va[1] : 0, pt ? pt.z : 0, pt ? pt.w : 1) },
    vB: { value: new THREE.Vector4(pt && pt.vb ? pt.vb[0] : 0, pt && pt.vb ? pt.vb[1] : 0, pt && pt.vb ? 1 : 0, 0) }, cS: { value: new THREE.Color(pt ? pt.shirt : '#ffffff') }, hm: { value: new THREE.Vector4(-1e3, 1e3, 1e3, 0) } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;attribute vec3 wpos;varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;vW = wpos;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRest;varying vec3 vW;uniform vec3 c2;uniform float pat;uniform float vOn;uniform vec4 vA;uniform vec4 vB;uniform vec3 cS;uniform vec4 hm;
float hsh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
if(hm.w>.5&&(vW.y<hm.x||vW.y>hm.y||abs(vW.x)>hm.z))discard;
{vec3 p=vRest*60.;float k=0.;
 if(pat==1.)k=step(.5,fract(p.y*.5));
 else if(pat==2.){float a=step(.5,fract(p.x*.35)),b=step(.5,fract(p.y*.35));k=(a+b)*.5;}
 else if(pat==3.){vec2 q=fract(vec2(p.x+p.z,p.y)*.6)-.5;k=1.-step(.18,length(q));}
 else if(pat==4.){k=hsh(floor(vec2(p.x*6.+p.z*6.,p.y*14.)))*.5+step(.9,fract(p.y*1.6+p.x*.3))*.5;}
 else if(pat==5.){float q=(p.x+p.z)*.7;float fw=fwidth(q);k=smoothstep(.5-fw,.5+fw,fract(q))*smoothstep(.5+fw,.5-fw,fract(q)-.45)*0.+smoothstep(.45-fw,.45+fw,abs(fract(q)-.5)*2.);}
 else if(pat==6.){float r=floor(p.y*.8);k=step(.5,fract((p.x+p.z)*1.2+(mod(r,2.)<1.?p.y*.8:-p.y*.8)));}
 diffuseColor.rgb=mix(diffuseColor.rgb,c2,k*(pat==4.?.35:pat==5.?.3:1.));}
if(vOn>.5&&vW.z>vA.z){float ea=min((vW.y-vA.x)*vA.y,vA.w)-abs(vW.x);
 if(ea>0.){vec3 jc=diffuseColor.rgb;vec3 col=cS;
  if(vB.z>.5){float eb=(vW.y-vB.x)*vB.y-abs(vW.x);if(eb<=0.)col=jc*.72;else if(eb<.0035)col=mix(col,vec3(.12),.7);}
  if(abs(vW.x)<.0025&&vW.y<vA.x+.12&&vB.z<.5)col*=.8;
  diffuseColor.rgb=ea<.004?mix(col,jc*.45,.85):col;}}`);
  };
  m.customProgramCacheKey = () => 'cloth';
  return m;
}
function outlineMat() {
  return new THREE.ShaderMaterial({
    uniforms: { th: { value: .0018 }, col: { value: new THREE.Color('#2a1d24') }, hm: { value: new THREE.Vector4(-1e3, 1e3, 1e3, 0) } }, side: THREE.BackSide,
    vertexShader: `#include <common>
#include <skinning_pars_vertex>
uniform float th;attribute vec3 wpos;varying vec3 vW;void main(){vW=wpos;
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
vec3 p=transformed+normalize(objectNormal)*th;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: 'uniform vec3 col;uniform vec4 hm;varying vec3 vW;void main(){if(hm.w>.5&&(vW.y<hm.x||vW.y>hm.y||abs(vW.x)>hm.z))discard;gl_FragColor=vec4(col,1.);}'
  });
}

/* ---------- 옷 목록 ---------- */
// part: 어느 부위에서 만들지 / off: 몸에서 띄우는 거리(m) / hide: 숨길 원래 옷
export const WEAR = {
  top: {
    n: '상의', hide: /Tops/i, fillRe: /Tops/i, items: {
      tee: { n: '👕 반팔 티', bones: ['torso', 'shoulder', 'upperArmHalf'], off: .015, c: '#ffffff', c2: '#2f4b9a', pat: 0 },
      shirt: { n: '👔 긴팔 셔츠', bones: ['torso', 'shoulder', 'upperArm', 'lowerArm'], off: .015, c: '#eef3ff', c2: '#9bb3e0', pat: 0, collar: 1 },
      knit: { n: '🧶 니트', bones: ['torso', 'shoulder', 'upperArm', 'lowerArm'], off: .014, c: '#c9b8a8', c2: '#b3a190', pat: 5 },
      suit: { n: '🤵 정장', bones: ['torso', 'shoulder', 'upperArm', 'lowerArm'], off: .016, c: '#1d2a5c', c2: '#26356f', pat: 0, paint: { v: [.55, .25], shirt: '#ffffff' } },
      semi: { n: '🧥 세미정장', bones: ['torso', 'shoulder', 'upperArm', 'lowerArm'], off: .016, c: '#b59b80', c2: '#9c8268', pat: 0, paint: { v: [.75, .06], w: .1, shirt: '#dfe9ff' } },
      three: { n: '🎩 쓰리피스 정장', bones: ['torso', 'shoulder', 'upperArm', 'lowerArm'], off: .017, c: '#2b2f3a', c2: '#3a4050', pat: 0, paint: { v: [.62, .1], vest: [.36, .2], shirt: '#ffffff' } },
      hood: { n: '🧥 후드티', bones: ['torso', 'shoulder', 'upperArm', 'lowerArm'], off: .016, c: '#ff8a3d', c2: '#ffb627', pat: 0, long: 1 },
      vest: { n: '🦺 조끼', bones: ['torso'], off: .02, c: '#8a5a3c', c2: '#6b432c', pat: 6, vneck: 1 },
    }
  },
  bottom: {
    n: '하의', hide: /Bottoms/i, items: {
      slacks: { n: '👖 정장 바지', bones: ['hipsLow', 'upperLeg', 'lowerLeg'], off: .011, c: '#1d2a5c', c2: '#26356f', pat: 0 },
      jeans: { n: '👖 청바지', bones: ['hipsLow', 'upperLeg', 'lowerLeg'], off: .011, c: '#3f63a8', c2: '#c9d6f0', pat: 4 },
      shorts: { n: '🩳 반바지', bones: ['hipsLow', 'upperLegHalf'], off: .012, c: '#c9b8a8', c2: '#a8957f', pat: 0 },
      check: { n: '📐 체크 바지', bones: ['hipsLow', 'upperLeg', 'lowerLeg'], off: .011, c: '#5a1020', c2: '#2a0710', pat: 2 },
      skirt: { n: '👗 플레어 스커트', g: 'f', skirt: 1, c: '#ff6b9a', c2: '#ffffff', pat: 0 },
    }
  },
  shoes: {
    n: '신발', hide: /Shoes/i, items: {
      sneak: { n: '👟 운동화', bones: ['foot', 'ankle'], off: .016, c: '#ffffff', c2: '#ff2e88', pat: 0, sole: 1 },
      loafer: { n: '👞 구두', bones: ['foot'], off: .013, c: '#3a2216', c2: '#2a160c', pat: 0, sole: 1 },
      boots: { n: '🥾 부츠', bones: ['foot', 'calf'], off: .016, c: '#6b432c', c2: '#4a2c1a', pat: 0, sole: 1 },
      heels: { n: '👠 플랫슈즈', bones: ['foot'], off: .012, c: '#d9143a', c2: '#ffffff', pat: 0 },
    }
  },
  gloves: {
    n: '장갑·양말', hide: null, items: {
      gloves: { n: '🧤 장갑', bones: ['hand'], off: .006, c: '#ffffff', c2: '#ffffff', pat: 0 },
      socks: { n: '🧦 긴 양말', bones: ['calf'], off: .006, c: '#17151f', c2: '#ffffff', pat: 0, under: 1 },
      tights: { n: '🦵 스타킹', bones: ['upperLeg', 'lowerLeg', 'hipsLow'], off: .004, c: '#2a1d24', c2: '#2a1d24', pat: 0, under: 1 },
    }
  },
};

/* ---------- 부위 나누기 ---------- */
const v3 = () => new THREE.Vector3();
const dom = (si, sw, i) => { let bi = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; bi = si.getComponent(i, k) } } return bi };
export class Wardrobe {
  constructor(vrm) {
    this.vrm = vrm; this.on = {}; this.hidden = new Set();
    const H = vrm.humanoid, raw = n => H.getRawBoneNode(n);
    vrm.scene.updateMatrixWorld(true);
    // 피부 메시(옷 원본)와 원래 옷 메시 찾기
    this.skins = []; this.orig = [];
    vrm.scene.traverse(o => { if (!o.isSkinnedMesh) return; const ms = [].concat(o.material), n = ms.map(m => m.name).join(); if (/Body_\d+_SKIN/i.test(n)) this.skins.push(o); if (/Tops|Bottoms|Shoes/i.test(n)) this.orig.push(o) });
    // 뼈 묶음
    const sets = {
      torso: ['spine', 'chest', 'upperChest'], hips: ['hips'], shoulder: ['leftShoulder', 'rightShoulder'],
      upperArm: ['leftUpperArm', 'rightUpperArm'], lowerArm: ['leftLowerArm', 'rightLowerArm'],
      upperLeg: ['leftUpperLeg', 'rightUpperLeg'], lowerLeg: ['leftLowerLeg', 'rightLowerLeg'], foot: ['leftFoot', 'rightFoot', 'leftToes', 'rightToes'],
      hand: ['leftHand', 'rightHand'].concat(['Thumb', 'Index', 'Middle', 'Ring', 'Little'].flatMap(f => ['Proximal', 'Intermediate', 'Distal', 'Metacarpal'].flatMap(s => ['left' + f + s, 'right' + f + s])))
    };
    // 가슴·치마 같은 보조 뼈(J_Sec_…)는 가장 가까운 사람 뼈로 본다
    const hum = new Set(); for (const n of Object.keys(H.humanBones || {}).concat(Object.values(sets).flat(), ['hips', 'neck', 'head', 'leftFoot', 'rightFoot', 'leftHand', 'rightHand'])) { const b = raw(n); if (b) hum.add(b) }
    this.upc = new Map(); this.up = b => { if (!b) return b; let c = this.upc.get(b); if (c) return c; c = b; while (c && !hum.has(c)) c = c.parent; c = c || b; this.upc.set(b, c); return c };
    this.B = {}; for (const k in sets) this.B[k] = new Set(sets[k].map(raw).filter(Boolean));
    // 기준 높이 (휴식 자세 = T자세)
    const wy = n => { const b = raw(n); return b ? b.getWorldPosition(v3()).y : 0 };
    this.Y = { hips: wy('hips'), knee: wy('leftLowerLeg'), ankle: wy('leftFoot'), elbow: wy('leftLowerArm'), upperLeg: wy('leftUpperLeg') };
    this.X = { elbow: Math.abs(raw('leftLowerArm').getWorldPosition(v3()).x), shoulder: Math.abs(raw('leftUpperArm').getWorldPosition(v3()).x), hand: Math.abs(raw('leftHand').getWorldPosition(v3()).x) };
    this.legX = Math.abs(raw('leftUpperLeg').getWorldPosition(v3()).x); this.hipsInv = new THREE.Matrix4().copy(raw('hips').matrixWorld).invert();
    // 몸 굵기 지도: 뼈마다 (길이 방향 t, 둘레 각도) 칸에 피부까지의 거리를 기록해 둔다.
    // VRoid는 옷 밑 피부를 지우는 경우가 있어서(어깨 구멍 등), 원래 옷 메시를 이 굵기로 '몸에 붙여' 구멍을 메운다.
    const CH = { hips: 'spine', spine: 'chest', chest: 'upperChest', upperChest: 'neck', leftShoulder: 'leftUpperArm', rightShoulder: 'rightUpperArm', leftUpperArm: 'leftLowerArm', rightUpperArm: 'rightLowerArm', leftLowerArm: 'leftHand', rightLowerArm: 'rightHand', leftUpperLeg: 'leftLowerLeg', rightUpperLeg: 'rightLowerLeg', leftLowerLeg: 'leftFoot', rightLowerLeg: 'rightFoot', leftFoot: 'leftToes', rightFoot: 'rightToes' };
    this.ax = new Map();
    for (const k in CH) { const a = raw(k), b = raw(CH[k]) || (k === 'chest' ? raw('neck') : null); if (!a || !b) continue; const s0 = a.getWorldPosition(v3()), s1 = b.getWorldPosition(v3()); const d = s1.clone().sub(s0); const L = d.length(); d.normalize(); const ref = Math.abs(d.z) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1); const u = ref.clone().sub(d.clone().multiplyScalar(ref.dot(d))).normalize(), w = d.clone().cross(u); this.ax.set(a, { s0, d, L, u, w, bins: new Float32Array(12 * 16), cnt: new Uint16Array(12 * 16) }) }
    this.hash = new Map(); const cell = .02, key = (x, y, z) => ((Math.floor(x / cell) * 73856093) ^ (Math.floor(y / cell) * 19349663) ^ (Math.floor(z / cell) * 83492791));
    this.key = key; this.cell = cell;
    for (const mesh of this.skins) { const g = mesh.geometry, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, P = v3();
      for (let i = 0; i < pos.count; i++) { P.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld); const kk = key(P.x, P.y, P.z); (this.hash.get(kk) || this.hash.set(kk, []).get(kk)).push(P.x, P.y, P.z);
        const bone = this.up(mesh.skeleton.bones[dom(si, sw, i)]), A = this.ax.get(bone); if (!A) continue; const c = this.cyl(A, P); if (!c) continue; A.bins[c.b] += c.r; A.cnt[c.b]++ } }
    for (const A of this.ax.values()) { for (let b = 0; b < A.bins.length; b++) if (A.cnt[b]) A.bins[b] /= A.cnt[b];
      // 빈 칸은 가까운 칸 값으로 채우기 (같은 높이의 다른 각도 우선)
      for (let pass = 0; pass < 8; pass++) for (let t = 0; t < 12; t++) for (let a = 0; a < 16; a++) { const b = t * 16 + a; if (A.cnt[b]) continue; let sum = 0, n = 0; for (const [dt, da] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const tt = t + dt, aa = (a + da + 16) % 16; if (tt < 0 || tt > 11) continue; const bb = tt * 16 + aa; if (A.cnt[bb]) { sum += A.bins[bb]; n++ } } if (n) { A.bins[b] = sum / n; A.cnt[b] = 1 } } }
    this.chestZ = raw('upperChest') ? raw('upperChest').getWorldPosition(v3()).z : 0; this.neckY = wy('neck');
    this.Y.spine = wy('spine'); this.Y.chest = raw('chest') ? wy('chest') : null; this.spineZ = raw('spine').getWorldPosition(v3()).z;
  }
  cyl(A, P) { const q = P.clone().sub(A.s0), t = q.dot(A.d) / A.L; if (t < -.15 || t > 1.15) return null; const pr = q.clone().sub(A.d.clone().multiplyScalar(q.dot(A.d))); const r = pr.length(); const ang = Math.atan2(pr.dot(A.w), pr.dot(A.u)); const ti = Math.min(11, Math.max(0, Math.floor(t * 12))), ai = Math.min(15, Math.floor((ang + Math.PI) / (Math.PI * 2) * 16)); return { b: ti * 16 + ai, r, t, pr } }
  nearSkin(P, d) { const c = this.cell, k = this.key; let best = 1e9; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) { const a = this.hash.get(k(P.x + x * c, P.y + y * c, P.z + z * c)); if (!a) continue; for (let i = 0; i < a.length; i += 3) { const dd = (a[i] - P.x) ** 2 + (a[i + 1] - P.y) ** 2 + (a[i + 2] - P.z) ** 2; if (dd < best) best = dd } } return Math.sqrt(best) < d }
  vkeep(def, P) { return !def.vin || this.vcut({ vneck: 1, vw: def.vin[0] + .1, vy: def.vin[1] - .035 }, P) }
  vcut(def, P) { if (!def.vneck) return false; const y0 = this.Y.hips + (def.vy ?? .12); return P.z > this.chestZ && P.y > y0 && Math.abs(P.x) < (P.y - y0) * (def.vw ?? .55) }
  // 정점이 이 옷 부위에 속하는지
  test(rules, mesh, i, P, bone) {
    bone = this.up(bone);
    const Y = this.Y, X = this.X, B = this.B, ax = Math.abs(P.x);
    for (const r of rules) {
      if (r === 'torso' && (B.torso.has(bone) || (B.hips.has(bone) && P.y > Y.hips - .02)) && P.y < this.neckY - .015) return true;
      if (r === 'hipsLow' && B.hips.has(bone) && P.y <= Y.hips + .04) return true;
      if (r === 'shoulder' && B.shoulder.has(bone)) return true;
      if (r === 'upperArm' && B.upperArm.has(bone)) return true;
      if (r === 'upperArmHalf' && B.upperArm.has(bone) && ax < (X.shoulder + X.elbow) / 2 + .02) return true;
      if (r === 'lowerArm' && B.lowerArm.has(bone) && ax < X.hand - .015) return true;
      if (r === 'upperLeg' && B.upperLeg.has(bone)) return true;
      if (r === 'upperLegHalf' && B.upperLeg.has(bone) && P.y > (Y.upperLeg + Y.knee) / 2 - .02) return true;
      if (r === 'lowerLeg' && B.lowerLeg.has(bone) && P.y > Y.ankle + .01) return true;
      if (r === 'foot' && B.foot.has(bone)) return true;
      if (r === 'ankle' && B.lowerLeg.has(bone) && P.y < Y.ankle + .06) return true;
      if (r === 'calf' && B.lowerLeg.has(bone) && P.y < Y.knee - .03) return true;
      if (r === 'hand' && B.hand.has(bone)) return true;
    }
    return false;
  }
  // 밑단을 반듯하게 자르는 경계 [아래 y, 위 y, 팔 x] (휴식 T자세 기준)
  clip(def) {
    const b = def.bones || [], Y = this.Y, X = this.X; let y0 = -1e3, y1 = 1e3, x1 = 1e3, on = false;
    if (b.includes('torso')) { on = true; y0 = Y.hips + .01; y1 = this.neckY - .02; x1 = b.includes('upperArmHalf') ? (X.shoulder + X.elbow) / 2 : b.includes('lowerArm') ? X.hand - .03 : b.includes('shoulder') ? X.shoulder + .03 : 1e3 }
    else if (b.includes('hipsLow')) { on = true; y1 = Y.hips + .03; y0 = b.includes('lowerLeg') ? Y.ankle + .025 : b.includes('upperLegHalf') ? (Y.upperLeg + Y.knee) / 2 : -1e3 }
    else if (b.includes('foot') || b.includes('calf')) { on = true; y1 = b.includes('calf') && !b.includes('foot') ? Y.knee - .05 : b.includes('calf') ? Y.knee - .06 : b.includes('ankle') ? Y.ankle + .045 : Y.ankle + .02 }
    return on ? [y0, y1, x1] : null;
  }
  // 월드 정점(wp)을 용접해 Taubin 스무딩 → (상의) 가슴 아래 드레이프 → 법선 방향으로 off만큼 띄운다
  drape(def, wp, idx, n) {
    const used = new Uint8Array(n); for (const i of idx) used[i] = 1;
    const id = new Int32Array(n).fill(-1), map = new Map(); let W = 0;
    for (let i = 0; i < n; i++) if (used[i]) { const k = Math.round(wp[i * 3] * 2e3) + ',' + Math.round(wp[i * 3 + 1] * 2e3) + ',' + Math.round(wp[i * 3 + 2] * 2e3); let j = map.get(k); if (j === undefined) { j = W++; map.set(k, j) } id[i] = j }
    const P = new Float32Array(W * 3); for (let i = 0; i < n; i++) if (id[i] >= 0) { const j = id[i]; P[j * 3] = wp[i * 3]; P[j * 3 + 1] = wp[i * 3 + 1]; P[j * 3 + 2] = wp[i * 3 + 2] }
    const O = P.slice(), nb = Array.from({ length: W }, () => new Set());
    const ec = new Map(), ek = (a, b) => a < b ? a * 1e7 + b : b * 1e7 + a;
    for (let t = 0; t < idx.length; t += 3) { const a = id[idx[t]], b = id[idx[t + 1]], c = id[idx[t + 2]]; nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); for (const k of [ek(a, b), ek(b, c), ek(c, a)]) ec.set(k, (ec.get(k) || 0) + 1) }
    // 구멍·가장자리 정점은 고정 (스무딩이 구멍을 넓히지 않게)
    const lock = new Uint8Array(W); for (const [k, v] of ec) if (v === 1) { lock[Math.floor(k / 1e7)] = 1; lock[k % 1e7] = 1 }
    const NB = nb.map(x => [...x].filter(j => j >= 0)), T = new Float32Array(W * 3), it = def.smooth ?? 14;
    const step = f => { for (let j = 0; j < W; j++) { const L = NB[j]; if (!L.length || lock[j]) { T[j * 3] = P[j * 3]; T[j * 3 + 1] = P[j * 3 + 1]; T[j * 3 + 2] = P[j * 3 + 2]; continue } let x = 0, y = 0, z = 0; for (const k of L) { x += P[k * 3]; y += P[k * 3 + 1]; z += P[k * 3 + 2] } const q = 1 / L.length; T[j * 3] = P[j * 3] + f * (x * q - P[j * 3]); T[j * 3 + 1] = P[j * 3 + 1] + f * (y * q - P[j * 3 + 1]); T[j * 3 + 2] = P[j * 3 + 2] + f * (z * q - P[j * 3 + 2]) } P.set(T) };
    for (let k = 0; k < it; k++) { step(.6); step(-.62) }
    // 가슴 아래 드레이프: 앞쪽 정점을 위에서부터 훑으며 천이 아래로 떨어지는 '커튼' 높이를 유지
    if ((def.bones || []).includes('torso')) {
      const top = this.neckY - .1, bot = this.Y.hips - .05, xw = this.X.shoulder * .95, cols = new Map(), ord = [];
      for (let j = 0; j < W; j++) { const x = P[j * 3], y = P[j * 3 + 1], z = P[j * 3 + 2]; if (y < bot || y > top || Math.abs(x) > xw || z < this.chestZ - .06) continue; ord.push(j) }
      ord.sort((a, b) => P[b * 3 + 1] - P[a * 3 + 1]);
      for (const j of ord) { const c = Math.round(P[j * 3] / .02), y = P[j * 3 + 1]; let C = cols.get(c); if (!C) { C = { z: P[j * 3 + 2], y }; cols.set(c, C) } const cz = C.z - .45 * (C.y - y); if (P[j * 3 + 2] < cz) P[j * 3 + 2] = cz; C.z = P[j * 3 + 2]; C.y = y }
    }
    // 용접된 법선 (면적 가중)
    const Nw = new Float32Array(W * 3), e1 = v3(), e2 = v3(), A = v3(), B = v3(), C = v3();
    for (let t = 0; t < idx.length; t += 3) { const a = id[idx[t]], b = id[idx[t + 1]], c = id[idx[t + 2]]; A.fromArray(P, a * 3); B.fromArray(P, b * 3); C.fromArray(P, c * 3); e1.subVectors(B, A); e2.subVectors(C, A); e1.cross(e2); for (const v of [a, b, c]) { Nw[v * 3] += e1.x; Nw[v * 3 + 1] += e1.y; Nw[v * 3 + 2] += e1.z } }
    const out = new Float32Array(n * 3), on = new Float32Array(n * 3), orig = new Float32Array(n * 3), off = def.off;
    for (let i = 0; i < n; i++) { const j = id[i]; if (j < 0) continue; A.fromArray(Nw, j * 3).normalize(); out[i * 3] = P[j * 3] + A.x * off; out[i * 3 + 1] = P[j * 3 + 1] + A.y * off; out[i * 3 + 2] = P[j * 3 + 2] + A.z * off; on[i * 3] = A.x; on[i * 3 + 1] = A.y; on[i * 3 + 2] = A.z; orig[i * 3] = O[j * 3]; orig[i * 3 + 1] = O[j * 3 + 1]; orig[i * 3 + 2] = O[j * 3 + 2] }
    return { p: out, n: on, o: orig, used };
  }
  // 입은 옷이 덮는 몸 피부 삼각형을 숨긴다 (옷 밑에서 몸이 비치거나 튀어나오지 않게)
  updateBody() {
    for (const mesh of this.skins) {
      const g = mesh.geometry; if (!this._idx) this._idx = new Map();
      let o = this._idx.get(mesh); if (!o) { o = { a: g.index.array.slice(), groups: g.groups.map(x => ({ ...x })) }; this._idx.set(mesh, o) }
      const cov = []; for (const k in this.on) { const c = this.on[k] && this.on[k].obj.userData.cover && this.on[k].obj.userData.cover.get(mesh); if (c) cov.push(c) }
      const hid = i => { for (const c of cov) if (c[i]) return true; return false };
      const ms = [].concat(mesh.material), src = o.a, out = [], groups = [];
      const grs = o.groups.length ? o.groups : [{ start: 0, count: src.length, materialIndex: 0 }];
      for (const gr of grs) { const st = out.length, skin = /SKIN/i.test((ms[gr.materialIndex] || ms[0]).name);
        for (let t = gr.start; t < gr.start + gr.count; t += 3) { const a = src[t], b = src[t + 1], c = src[t + 2]; if (skin && cov.length && hid(a) && hid(b) && hid(c)) continue; out.push(a, b, c) }
        groups.push({ start: st, count: out.length - st, materialIndex: gr.materialIndex }) }
      g.setIndex(out); g.clearGroups(); if (o.groups.length) for (const x of groups) g.addGroup(x.start, x.count, x.materialIndex);
    }
  }
  build(def) {
    const grp = new THREE.Group(); grp.name = 'wear'; grp.userData.parts = [];
    const pt = def.paint ? { va: [this.Y.hips + def.paint.v[1], def.paint.v[0]], vb: def.paint.vest ? [this.Y.hips + def.paint.vest[1], def.paint.vest[0]] : null, z: this.chestZ, w: def.paint.w || .075, shirt: def.paint.shirt } : null;
    const mat = clothMat(def.c, def.c2, def.pat, pt), out = outlineMat(); out.uniforms.col.value.set(def.c).multiplyScalar(.62).lerp(new THREE.Color('#2a1d24'), .2); // 검은 선 대신 옷 색의 어두운 톤
    const cl = this.clip(def); if (cl) { mat.userData.u.hm.value.set(cl[0], cl[1], cl[2], 1); out.uniforms.hm.value.set(cl[0], cl[1], cl[2], 1) }
    grp.userData.cover = new Map();
    const wpts = [];
    for (const mesh of this.skins) {
      const g = mesh.geometry, pos = g.attributes.position, nor = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
      const inv = new THREE.Matrix4().copy(mesh.matrixWorld).invert(), M = mesh.matrixWorld;
      const ok = new Uint8Array(pos.count), P = v3(), wp = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        let bi = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; bi = si.getComponent(i, k) } }
        P.fromBufferAttribute(pos, i).applyMatrix4(M); wp[i * 3] = P.x; wp[i * 3 + 1] = P.y; wp[i * 3 + 2] = P.z;
        // V넥: 가슴 앞 가운데를 비워서 안쪽 옷이 보이게
        if (this.vcut(def, P) || !this.vkeep(def, P)) { ok[i] = 0; continue }
        ok[i] = this.test(def.bones, mesh, i, P, mesh.skeleton.bones[bi]) ? 1 : 0;
      }
      const O0 = this._idx && this._idx.get(mesh), idx = [], src = O0 ? { count: O0.a.length, getX: t => O0.a[t] } : g.index;
      // 이 메시의 몸 피부 그룹만 (옷·신발 그룹 제외)
      const g0 = O0 ? O0.groups : g.groups, groups = g0.length ? g0 : [{ start: 0, count: src.count, materialIndex: 0 }];
      const ms = [].concat(mesh.material);
      const seenStart = new Set();
      for (const gr of groups) {
        if (seenStart.has(gr.start)) continue; seenStart.add(gr.start);
        const mt = ms[gr.materialIndex] || ms[0]; if (!/SKIN/i.test(mt.name)) continue;
        for (let t = gr.start; t < gr.start + gr.count; t += 3) { const a = src.getX(t), b = src.getX(t + 1), c = src.getX(t + 2); if (ok[a] + ok[b] + ok[c] >= 2) idx.push(a, b, c) }
      }
      if (!idx.length) continue;
      // 몸 곡선을 그대로 따라가지 않도록: 정점을 용접해 부드럽게 다듬고(Taubin), 가슴 아래는 천이 떨어지듯 채운 뒤 바깥으로 띄운다
      const F = this.drape(def, wp, idx, pos.count);
      for (let i = 0; i < pos.count; i++) if (F.used[i]) wpts.push(F.p[i * 3], F.p[i * 3 + 1], F.p[i * 3 + 2]);
      const ng = new THREE.BufferGeometry();
      const np = pos.clone(), nn = nor.clone(), Q = v3(), N3 = new THREE.Matrix3().setFromMatrix4(inv);
      for (let i = 0; i < np.count; i++) { if (!F.used[i]) continue; Q.set(F.p[i * 3], F.p[i * 3 + 1], F.p[i * 3 + 2]).applyMatrix4(inv); np.setXYZ(i, Q.x, Q.y, Q.z); Q.set(F.n[i * 3], F.n[i * 3 + 1], F.n[i * 3 + 2]).applyMatrix3(N3).normalize(); nn.setXYZ(i, Q.x, Q.y, Q.z) }
      ng.setAttribute('position', np); ng.setAttribute('normal', nn); ng.setAttribute('skinIndex', si); ng.setAttribute('skinWeight', sw); ng.setAttribute('wpos', new THREE.BufferAttribute(wp, 3)); ng.setIndex(idx);
      ng.computeBoundingSphere();
      // 이 옷이 덮는 몸 피부 (가장자리 1.5cm는 남겨 구멍이 안 보이게)
      const cov = new Uint8Array(pos.count), c0 = cl || [-1e3, 1e3, 1e3], m = .015;
      for (let i = 0; i < pos.count; i++) if (ok[i] && F.used[i]) { const y = F.o[i * 3 + 1], x = Math.abs(F.o[i * 3]); if (y > c0[0] + m && y < c0[1] - m && x < c0[2] - m) cov[i] = 1 }
      grp.userData.cover.set(mesh, cov);
      for (const m of [mat, out]) { const sm = new THREE.SkinnedMesh(ng, m); sm.bind(mesh.skeleton, mesh.bindMatrix); sm.frustumCulled = false; sm.renderOrder = 2; mesh.parent.add(sm); grp.userData.parts = (grp.userData.parts || []).concat(sm) }
    }
    // 허리 받침 천: VRoid가 옷 밑 피부를 지운 모델은 허리 앞이 비어 안쪽(뒤판 외곽선)이 비친다 → 셸 바로 안쪽에 얇은 원통을 깔아 구멍을 막는다
    if ((def.bones || []).includes('torso') && wpts.length) this.waist(def, grp, mat, wpts);
    // 피부가 지워진 곳(옷 밑)은 원래 옷 메시를 몸 굵기로 당겨 붙여 메운다
    if (def.fill !== false) for (const mesh of this.orig) {
      const mn = [].concat(mesh.material).map(m => m.name).join(); if (!def.fillRe || !def.fillRe.test(mn)) continue;
      const g = mesh.geometry, pos = g.attributes.position, nor = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
      const M = mesh.matrixWorld, inv = new THREE.Matrix4().copy(M).invert(), np = pos.clone(), ok = new Uint8Array(pos.count), P = v3(), wp = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        P.fromBufferAttribute(pos, i).applyMatrix4(M); const bone = mesh.skeleton.bones[dom(si, sw, i)];
        if (!this.test(def.bones.filter(b => !/lowerArm|upperArmHalf/.test(b)), mesh, i, P, bone)) continue;
        if (this.vcut(def, P) || !this.vkeep(def, P)) continue;
        const A = this.ax.get(this.up(bone)); if (!A) continue; const c = this.cyl(A, P); if (!c || c.r < 1e-4) continue;
        const r = A.bins[c.b] || c.r; // 피부가 없는 구역은 원래 옷 표면 그대로
        const Q = A.s0.clone().add(A.d.clone().multiplyScalar(Math.min(1.1, Math.max(-.1, c.t)) * A.L)).add(c.pr.clone().normalize().multiplyScalar(Math.min(c.r, r + def.off * .7)));
        if (!def.vin && this.nearSkin(Q, .005)) continue; // 피부가 있는 곳은 피부 옷이 이미 덮음 (안쪽 옷은 같은 색이라 겹쳐도 됨)
        wp[i * 3] = Q.x; wp[i * 3 + 1] = Q.y; wp[i * 3 + 2] = Q.z; Q.applyMatrix4(inv); np.setXYZ(i, Q.x, Q.y, Q.z); ok[i] = 1;
      }
      const idx = [], src = g.index, E = (u, w) => Math.hypot(wp[u * 3] - wp[w * 3], wp[u * 3 + 1] - wp[w * 3 + 1], wp[u * 3 + 2] - wp[w * 3 + 2]), O = (u, w) => { P.fromBufferAttribute(pos, u).applyMatrix4(M); const x = P.x, y = P.y, z = P.z; P.fromBufferAttribute(pos, w).applyMatrix4(M); return Math.hypot(P.x - x, P.y - y, P.z - z) };
      // 늘어난 삼각형(뼈 축이 엉뚱하게 잡혀 등 뒤로 튀어나온 조각)은 버린다
      const okT = (u, w) => { const e = E(u, w); return e < .035 || e < O(u, w) * 1.8 };
      for (let t = 0; t < src.count; t += 3) { const a = src.getX(t), b = src.getX(t + 1), c = src.getX(t + 2); if (ok[a] && ok[b] && ok[c] && okT(a, b) && okT(b, c) && okT(c, a)) idx.push(a, b, c) }
      if (!idx.length) continue;
      const ng = new THREE.BufferGeometry(); ng.setAttribute('position', np); ng.setAttribute('normal', nor); ng.setAttribute('skinIndex', si); ng.setAttribute('skinWeight', sw); ng.setAttribute('wpos', new THREE.BufferAttribute(wp, 3)); ng.setIndex(idx); ng.computeVertexNormals();
      const m2 = mat.clone(); m2.side = THREE.DoubleSide; m2.userData = mat.userData; m2.onBeforeCompile = mat.onBeforeCompile; m2.customProgramCacheKey = mat.customProgramCacheKey;
      const sm = new THREE.SkinnedMesh(ng, m2); sm.bind(mesh.skeleton, mesh.bindMatrix); sm.frustumCulled = false; mesh.parent.add(sm); grp.userData.parts.push(sm); grp.userData.extra = (grp.userData.extra || []).concat(m2);
    }
    grp.userData.mat = mat; return grp;
  }
  waist(def, grp, mat, pts) {
    const H = this.vrm.humanoid, raw = n => H.getRawBoneNode(n), mesh = this.skins[0], bones = mesh.skeleton.bones;
    // 뼈 위치는 만들 때(휴식 자세) 재 둔 값을 쓴다: 허브의 SD 모드에서는 실제 뼈 높이가 달라진다
    const ys = this.Y.spine, yc = this.Y.chest ?? ys + .12;
    const y0 = this.Y.hips + .01, y1 = Math.min(this.neckY - .13, yc + .06), NB = 8, SEG = 28, xw = Math.max(this.X.shoulder * .9, .16), cz = this.spineZ;
    if (!(y1 > y0 + .05)) return;
    let R = [];
    for (let b = 0; b <= NB; b++) { const y = y0 + (y1 - y0) * b / NB, h = (y1 - y0) / NB * .7; let xm = 0, zf = -1e3, zb = 1e3, n = 0;
      for (let i = 0; i < pts.length; i += 3) { if (Math.abs(pts[i + 1] - y) > h || Math.abs(pts[i]) > xw) continue; xm = Math.max(xm, Math.abs(pts[i])); zf = Math.max(zf, pts[i + 2]); zb = Math.min(zb, pts[i + 2]); n++ }
      R.push(n > 8 && xm > .04 ? { xm, zf, zb } : null) }
    for (let pass = 0; pass < NB; pass++) R = R.map((r, b) => r || R[b - 1] || R[b + 1] || null);
    if (R.some(r => !r)) return;
    const bi = n => { let b = raw(n), k = -1; while (b && (k = bones.indexOf(b)) < 0) b = b.parent; return Math.max(0, k) };
    const iH = bi('hips'), iS = bi('spine'), iC = raw('chest') ? bi('chest') : iS;
    const inv = new THREE.Matrix4().copy(mesh.matrixWorld).invert(), N = (NB + 1) * (SEG + 1);
    const pos = new Float32Array(N * 3), wpos = new Float32Array(N * 3), sk = new Float32Array(N * 4), sw = new Float32Array(N * 4), P = v3();
    for (let b = 0; b <= NB; b++) { const y = y0 + (y1 - y0) * b / NB, r = R[b], rx = r.xm * .97 - .003, df = Math.max(r.zf - cz, rx * .68) * .97 - .003, db = Math.max(cz - r.zb, rx * .45) * .97 - .003;
      let a0, a1, t; if (y < ys) { a0 = iH; a1 = iS; t = (y - this.Y.hips) / Math.max(.01, ys - this.Y.hips) } else { a0 = iS; a1 = iC; t = (y - ys) / Math.max(.01, yc - ys) } t = Math.min(1, Math.max(0, t));
      for (let j = 0; j <= SEG; j++) { const a = j / SEG * Math.PI * 2, c = Math.cos(a), k = b * (SEG + 1) + j;
        P.set(Math.sin(a) * rx, y, cz + c * (c > 0 ? df : db)); wpos.set([P.x, P.y, P.z], k * 3); P.applyMatrix4(inv); pos.set([P.x, P.y, P.z], k * 3);
        sk.set([a0, a1, 0, 0], k * 4); sw.set([1 - t, t, 0, 0], k * 4) } }
    const idx = []; for (let b = 0; b < NB; b++) for (let j = 0; j < SEG; j++) { const p = b * (SEG + 1) + j, q = p + SEG + 1; idx.push(p, q, p + 1, p + 1, q, q + 1) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('wpos', new THREE.BufferAttribute(wpos, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(sk, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(idx); g.computeVertexNormals();
    const sm = new THREE.SkinnedMesh(g, mat); sm.bind(mesh.skeleton, mesh.bindMatrix); sm.frustumCulled = false; sm.renderOrder = 1; mesh.parent.add(sm); grp.userData.parts.push(sm);
  }
  skirt(def, dresserAnchor) {
    // 플레어 스커트: 엉덩이 뼈에 붙는 원뿔 (다리가 움직여도 자연스럽게 보이도록 길이를 무릎 위로)
    const H = this.vrm.humanoid, hips = H.getRawBoneNode('hips'); const m = clothMat(def.c, def.c2, def.pat); m.side = THREE.DoubleSide;
    const top = this.Y.hips + .06, len = (top - this.Y.knee) * .78;
    const lx = this.legX;
    const g = new THREE.CylinderGeometry(lx + .07, lx + .2, len, 36, 4, true); g.translate(0, -len / 2, 0);
    const pos = g.attributes.position; for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); pos.setX(i, pos.getX(i) * (1 + .04 * Math.sin(Math.atan2(pos.getZ(i), pos.getX(i)) * 12) * (-y / len))); pos.setZ(i, pos.getZ(i) * (1 + .04 * Math.sin(Math.atan2(pos.getZ(i), pos.getX(i)) * 12) * (-y / len)) * .85) }
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, m); const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#2a1d24', side: THREE.BackSide })); o.scale.setScalar(1.01);
    const a = new THREE.Group(); a.add(mesh, o); a.position.set(0, top, 0); a.quaternion.copy(this.vrm.scene.getWorldQuaternion(new THREE.Quaternion())); a.updateMatrix();
    a.matrix.premultiply(this.hipsInv); a.matrix.decompose(a.position, a.quaternion, a.scale); hips.add(a);
    a.traverse(x => x.frustumCulled = false); a.userData.mat = m; a.userData.parts = [a]; return a;
  }
  set(slot, id, c, c2, pat) {
    const cur = this.on[slot]; if (cur) { cur.obj.userData.parts.forEach(p => p.removeFromParent()); this.on[slot] = null }
    this.applyHide();
    if (!id) { this.updateBody(); return } const def0 = WEAR[slot].items[id]; if (!def0) return;
    const def = { ...def0, fillRe: WEAR[slot].fillRe, c: c || def0.c, c2: c2 || def0.c2, pat: pat ?? def0.pat };
    let obj;
    if (def.layers) { obj = new THREE.Group(); obj.userData.parts = []; obj.userData.mats = [];
      for (const L of def.layers) { const ld = { ...def, ...L, layers: null, c: L.fixed ? L.c : def.c, pat: L.fixed ? 0 : def.pat }; const o = this.build(ld); obj.userData.parts.push(...o.userData.parts); obj.userData.mats.push({ mat: o.userData.mat, extra: o.userData.extra || [], main: !L.fixed }) } }
    else { obj = def.skirt ? this.skirt(def) : this.build(def); obj.userData.mats = [{ mat: obj.userData.mat, extra: obj.userData.extra || [], main: true }] }
    this.on[slot] = { id, c: def.c, c2: def.c2, pat: def.pat, obj }; this.applyHide(); this.updateBody();
  }
  applyHide() {
    const hide = Object.keys(this.on).filter(k => this.on[k] && WEAR[k].hide).map(k => WEAR[k].hide);
    // 스커트는 원래 하의를 숨기지 않으면 겹치므로 숨김. 단, 상의를 숨겨도 몸 피부 메시는 그대로 둔다.
    this.vrm.scene.traverse(o => {
      if (!o.isMesh || !o.geometry || o.name === 'wear') return;
      const ms = [].concat(o.material); if (ms.length < 2 && !/Tops|Bottoms|Shoes/i.test(ms[0] && ms[0].name)) return;
      // 그룹(재질) 단위로 숨기기: 숨길 재질을 투명으로
      ms.forEach(m => { if (!/Tops|Bottoms|Shoes/i.test(m.name)) return; const h = hide.some(r => r.test(m.name)); if (m.userData.vis0 === undefined) m.userData.vis0 = m.visible; m.visible = h ? false : m.userData.vis0 });
    });
  }
  color(slot, c, c2, pat) { const cur = this.on[slot]; if (!cur) return; if (c) cur.c = c; if (c2) cur.c2 = c2; if (pat !== undefined) cur.pat = pat;
    for (const L of cur.obj.userData.mats) { if (!L.main) continue; const m = L.mat; if (c) { m.color.set(c); L.extra.forEach(e => e.color.set(c)) } if (c2) m.userData.u.c2.value.set(c2); if (pat !== undefined) m.userData.u.pat.value = pat } }
  state() { const s = {}; for (const k in this.on) if (this.on[k]) { const o = this.on[k]; s[k] = [o.id, o.c, o.c2, o.pat] } return s }
}

/* ---------- 원래 옷·머리·눈 다시 칠하기 (그림의 밝기는 살리고 색만 바꿈) ---------- */
export const RECOLOR = [
  { k: 'Tops', n: '원래 상의' }, { k: 'Bottoms', n: '원래 하의' }, { k: 'Shoes', n: '원래 신발' }, { k: 'HAIR', n: '머리' }, { k: 'EyeIris', n: '눈동자' }];
export class Painter {
  constructor(root) {
    this.mats = {}; const seen = new Set();
    root.traverse(o => { if (!o.isMesh) return; [].concat(o.material).forEach(m => { if (!m || seen.has(m) || !m.map) return; seen.add(m); for (const r of RECOLOR) if (new RegExp(r.k).test(m.name)) (this.mats[r.k] ||= []).push({ m, map0: m.map, sh0: m.shadeMultiplyTexture, c0: m.color.clone(), s0: m.shadeColorFactor && m.shadeColorFactor.clone() }) }) });
    this.skin = []; root.traverse(o => { if (!o.isMesh) return; [].concat(o.material).forEach(m => { if (m && /SKIN/i.test(m.name) && !this.skin.find(s => s.m === m)) this.skin.push({ m, c0: m.color.clone(), s0: m.shadeColorFactor && m.shadeColorFactor.clone() }) }) });
    this.cache = new Map();
  }
  has(k) { return !!this.mats[k] }
  paint(k, hex) {
    for (const e of this.mats[k] || []) {
      const { m, map0 } = e;
      if (!hex) { m.map = map0; if ('shadeMultiplyTexture' in m) m.shadeMultiplyTexture = e.sh0; m.needsUpdate = true; continue }
      const key = map0.uuid + hex; let t = this.cache.get(key);
      if (!t) {
        const img = map0.image, w = img.width, h = img.height, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, w, h), a = d.data, col = new THREE.Color(hex), L = .2126 * col.r + .7152 * col.g + .0722 * col.b;
        // 원래 밝기(명암)를 0~1로 펴서 새 색에 곱하기. 어두운 옷도 새 색이 보이도록 밝기를 끌어올림.
        let mx = 0; for (let i = 0; i < a.length; i += 4) if (a[i + 3] > 10) mx = Math.max(mx, .2126 * a[i] + .7152 * a[i + 1] + .0722 * a[i + 2]);
        mx = Math.max(mx, 1);
        for (let i = 0; i < a.length; i += 4) { const l = (.2126 * a[i] + .7152 * a[i + 1] + .0722 * a[i + 2]) / mx, s = .45 + .65 * Math.pow(l, .8); a[i] = Math.min(255, col.r * 255 * s); a[i + 1] = Math.min(255, col.g * 255 * s); a[i + 2] = Math.min(255, col.b * 255 * s) }
        g.putImageData(d, 0, 0); t = new THREE.CanvasTexture(c); t.flipY = map0.flipY; t.colorSpace = map0.colorSpace; t.wrapS = map0.wrapS; t.wrapT = map0.wrapT; this.cache.set(key, t);
      }
      m.map = t; if ('shadeMultiplyTexture' in m) m.shadeMultiplyTexture = t; m.needsUpdate = true;
    }
  }
  skinTone(hex) { for (const s of this.skin) { if (!hex) { s.m.color.copy(s.c0); if (s.s0) s.m.shadeColorFactor.copy(s.s0); continue } const c = new THREE.Color(hex); s.m.color.copy(c); if (s.s0) s.m.shadeColorFactor.copy(s.s0).multiply(c) } }
}
