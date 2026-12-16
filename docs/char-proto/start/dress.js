// 영업 길드 · 3D 아바타 꾸미기 (공용 모듈)
// 어떤 리그(VRM, glTF)든 '머리·몸통·손' 뼈만 알려 주면, 정점을 재서 소품 크기와 위치를 맞춰 붙인다.
import * as THREE from 'three';

/* ---------- 재질: 툰 + 외곽선 ---------- */
const grad = (() => { const d = new Uint8Array([90, 170, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t })();
const OUT = new THREE.ShaderMaterial({
  uniforms: { th: { value: .035 }, col: { value: new THREE.Color('#3a2733') } },
  vertexShader: 'uniform float th;void main(){vec3 p=position+normal*th;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
  fragmentShader: 'uniform vec3 col;void main(){gl_FragColor=vec4(col,1.);}', side: THREE.BackSide
});
const toon = (c, o = {}) => new THREE.MeshToonMaterial({ color: c, gradientMap: grad, ...o });
function M(geo, color, o = {}) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(geo, color.isMaterial ? color : toon(color, o.mat)); g.add(m);
  if (o.out !== false) { const l = new THREE.Mesh(geo, OUT); g.add(l) }
  if (o.p) g.position.set(...o.p); if (o.r) g.rotation.set(...o.r); if (o.s) (typeof o.s === 'number' ? g.scale.setScalar(o.s) : g.scale.set(...o.s));
  g.userData.tint = o.tint !== false ? m : null; return g;
}
const add = (p, ...c) => { c.forEach(x => p.add(x)); return p };
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t };
const G = THREE;
const heartShape = () => { const s = new G.Shape(); s.moveTo(0, -.32); s.bezierCurveTo(-.5, .02, -.3, .38, 0, .17); s.bezierCurveTo(.3, .38, .5, .02, 0, -.32); return s };

/* ---------- 소품 목록 (단위: 머리=반지름1, 몸통=반폭1, 손=1) ---------- */
export const SLOTS = [
  { k: 'head', n: '모자·머리', c: '#ff2e88' }, { k: 'face', n: '얼굴', c: '#17151f' },
  { k: 'neck', n: '목·가슴', c: '#2f4b9a' }, { k: 'back', n: '등', c: '#ff8a3d' }, { k: 'hand', n: '손', c: '#1d2a5c' }];
export const ACC = {
  head: {
    beanie: { n: '🧶 비니', f: c => add(new G.Group(), M(new G.SphereGeometry(1.1, 32, 16, 0, Math.PI * 2, 0, Math.PI * .5), c, { p: [0, .02, 0], s: [1, 1, 1] }), M(new G.CylinderGeometry(1.13, 1.15, .32, 32, 1, true), '#fffaf0', { p: [0, .1, 0], tint: false, mat: { side: G.DoubleSide } }), M(new G.SphereGeometry(.26, 16, 10), '#fffaf0', { p: [0, 1.14, 0], tint: false })) },
    cap: { n: '🧢 볼캡', f: c => add(new G.Group(), M(new G.SphereGeometry(1.08, 32, 16, 0, Math.PI * 2, 0, Math.PI * .5), c, { p: [0, .06, 0] }), M(new G.CylinderGeometry(.85, .85, .06, 32, 1, false, -Math.PI / 2, Math.PI), c, { p: [0, .12, .72], r: [-.18, 0, 0], s: [1, 1, .95] }), M(new G.SphereGeometry(.1, 8, 6), '#fff', { p: [0, 1.14, 0], tint: false })) },
    beret: { n: '🎨 베레모', f: c => add(new G.Group(), M(new G.SphereGeometry(1, 32, 16), c, { p: [-.12, .82, -.05], s: [1.2, .42, 1.2], r: [0, 0, .22] }), M(new G.CylinderGeometry(.05, .07, .18, 8), c, { p: [-.2, 1.22, -.05] })) },
    cat: {
      n: '🐱 고양이 귀', f: c => {
        const ear = x => add(new G.Group(), M(new G.ConeGeometry(.32, .6, 4), c, { r: [0, Math.PI / 4, 0] }), M(new G.ConeGeometry(.18, .36, 4), '#ffc2d6', { p: [0, -.04, .1], r: [0, Math.PI / 4, 0], tint: false, out: false }));
        const a = ear(); a.position.set(-.58, 1.0, .05); a.rotation.z = .5; const b = ear(); b.position.set(.58, 1.0, .05); b.rotation.z = -.5;
        return add(new G.Group(), M(new G.TorusGeometry(1.04, .055, 8, 40, Math.PI), c, { p: [0, .05, .05] }), a, b)
      }
    },
    crown: { n: '👑 왕관', f: c => { const g = add(new G.Group(), M(new G.CylinderGeometry(.5, .45, .3, 24, 1, true), c, { mat: { side: G.DoubleSide } })); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.add(M(new G.ConeGeometry(.1, .28, 6), c, { p: [Math.sin(a) * .48, .28, Math.cos(a) * .48] })); g.add(M(new G.SphereGeometry(.07, 8, 6), ['#ff2e88', '#18d2dc'][i % 2], { p: [Math.sin(a) * .5, 0, Math.cos(a) * .5], tint: false, out: false })) } g.position.y = .86; g.rotation.z = -.12; return add(new G.Group(), g) }, c: '#ffc53d' },
    ribbon: { n: '🎀 리본', f: c => { const g = new G.Group(); g.add(M(new G.ConeGeometry(.3, .5, 4), c, { p: [-.26, 0, 0], r: [0, 0, Math.PI / 2], s: [1, 1, .5] }), M(new G.ConeGeometry(.3, .5, 4), c, { p: [.26, 0, 0], r: [0, 0, -Math.PI / 2], s: [1, 1, .5] }), M(new G.SphereGeometry(.12, 10, 8), c)); g.position.set(.62, .78, .1); g.rotation.set(0, .4, -.5); return add(new G.Group(), g) } },
    phones: { n: '🎧 헤드폰', f: c => add(new G.Group(), M(new G.TorusGeometry(1.1, .07, 8, 40, Math.PI), c, { p: [0, .05, 0] }), M(new G.CylinderGeometry(.32, .32, .2, 24), c, { p: [-1.08, 0, 0], r: [0, 0, Math.PI / 2] }), M(new G.CylinderGeometry(.32, .32, .2, 24), c, { p: [1.08, 0, 0], r: [0, 0, Math.PI / 2] }), M(new G.CylinderGeometry(.22, .22, .22, 20), '#18d2dc', { p: [1.12, 0, 0], r: [0, 0, Math.PI / 2], tint: false, out: false }), M(new G.CylinderGeometry(.22, .22, .22, 20), '#18d2dc', { p: [-1.12, 0, 0], r: [0, 0, Math.PI / 2], tint: false, out: false })), c: '#17151f' },
  },
  face: {
    round: { n: '👓 동그란 안경', f: c => glasses(c, false) },
    sun: { n: '🕶️ 선글라스', f: c => glasses(c, true) },
    heart: { n: '💗 하트 선글', f: c => { const g = glasses(c, true, true); return g }, c: '#ff2e88' },
  },
  neck: {
    tie: { n: '👔 넥타이', f: c => { const s = new G.Shape(); s.moveTo(-.09, 0); s.lineTo(.09, 0); s.lineTo(.17, -.9); s.lineTo(0, -1.08); s.lineTo(-.17, -.9); s.closePath(); return add(new G.Group(), M(new G.ExtrudeGeometry(s, { depth: .04, bevelEnabled: false }), c, { p: [0, -.12, 0], r: [-.12, 0, 0] }), M(new G.BoxGeometry(.24, .16, .1), c)) } },
    bow: { n: '🎀 나비넥타이', f: c => add(new G.Group(), M(new G.ConeGeometry(.16, .28, 4), c, { p: [-.15, 0, 0], r: [0, 0, Math.PI / 2], s: [1, 1, .5] }), M(new G.ConeGeometry(.16, .28, 4), c, { p: [.15, 0, 0], r: [0, 0, -Math.PI / 2], s: [1, 1, .5] }), M(new G.SphereGeometry(.07, 8, 6), c)), c: '#d9143a' },
    scarf: { n: '🧣 머플러', f: c => { const t = tex(64, 64, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#0003'; for (let i = 0; i < 64; i += 16) g.fillRect(i, 0, 7, 64) }); t.wrapS = t.wrapT = G.RepeatWrapping; t.repeat.set(8, 1); return add(new G.Group(), M(new G.TorusGeometry(.5, .17, 12, 32), toon(c, { map: t }), { r: [Math.PI / 2, 0, 0], s: [1, 1, 1.4], p: [0, .02, -.45] }), M(new G.BoxGeometry(.3, .75, .1), toon(c, { map: t }), { p: [.25, -.38, .02], r: [.05, 0, .12] })) }, c: '#e0485b', at: 'neckc' },
    badge: {
      n: '🪪 사원증', f: c => {
        const card = tex(200, 280, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 200, 280); g.fillStyle = '#17151f'; g.fillRect(0, 0, 200, 70); g.fillStyle = '#ffb627'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.fillText('영업 길드', 100, 48); g.fillStyle = '#ffd7e8'; g.beginPath(); g.arc(100, 140, 42, 0, 7); g.fill(); g.fillStyle = '#17151f'; g.font = 'bold 30px sans-serif'; g.fillText('ADVISOR', 100, 230); g.fillStyle = '#ff2e88'; g.fillRect(30, 248, 140, 10) });
        const str = (x, r) => M(new G.CylinderGeometry(.025, .025, .9, 6), c, { p: [x, -.36, 0], r: [-.08, 0, r], out: false });
        return add(new G.Group(), str(-.2, -.45), str(.2, .45), M(new G.BoxGeometry(.4, .56, .02), new G.MeshBasicMaterial({ map: card }), { p: [0, -1.02, .06], r: [-.12, 0, 0], tint: false }))
      }, c: '#ff2e88'
    },
    sash: { n: '🏅 MVP 어깨띠', f: c => { const t = tex(512, 64, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 64); g.fillStyle = '#ffd25e'; g.fillRect(0, 0, 512, 8); g.fillRect(0, 56, 512, 8); g.fillStyle = '#5a1020'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.fillText('★ 이달의 MVP ★', 256, 46) }); return add(new G.Group(), M(new G.BoxGeometry(3.0, .36, .05), toon(c, { map: t }), { p: [0, -1.3, .1], r: [-.08, 0, -.8] })) }, c: '#d9143a' },
  },
  back: {
    pack: { n: '🎒 백팩', f: c => add(new G.Group(), M(new G.BoxGeometry(1.2, 1.35, .6), c, { p: [0, 0, -.32] }), M(new G.BoxGeometry(.85, .55, .22), '#fffaf0', { p: [0, -.28, -.7], tint: false }), M(new G.BoxGeometry(1.2, .12, .64), '#17151f', { p: [0, .5, -.32], tint: false })) },
    wing: {
      n: '🪽 천사 날개', f: c => {
        const s = new G.Shape(); s.moveTo(0, 0); s.bezierCurveTo(.6, .9, 1.7, 1.2, 2.0, .9); s.bezierCurveTo(1.6, .5, 1.8, .2, 1.4, .05); s.bezierCurveTo(1.6, -.3, 1.2, -.6, .9, -.55); s.bezierCurveTo(.9, -.9, .4, -.9, 0, 0);
        const geo = new G.ExtrudeGeometry(s, { depth: .08, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 2 });
        const L = M(geo, c, { p: [.15, .2, -.6], r: [0, -.5, 0] }), Rw = M(geo, c, { p: [-.15, .2, -.6], r: [0, Math.PI + .5, 0] });
        L.userData.flap = 1; Rw.userData.flap = -1; const g = add(new G.Group(), L, Rw); g.userData.wings = [L, Rw]; return g
      }, c: '#ffffff'
    },
    cape: { n: '🦸 망토', f: c => add(new G.Group(), M(new G.CylinderGeometry(1.05, 1.9, 3.4, 24, 1, true, Math.PI * .62, Math.PI * .76), c, { p: [0, -1.4, .15], mat: { side: G.DoubleSide } })), c: '#c8102e', at: 'cape' },
    cross: { n: '👜 크로스백', f: c => add(new G.Group(), M(new G.BoxGeometry(.18, 3.0, .05), c, { p: [0, -.25, .05], r: [0, 0, .62] }), M(new G.BoxGeometry(.75, .55, .28), c, { p: [.85, -1.45, .25] }), M(new G.BoxGeometry(.75, .2, .3), '#17151f', { p: [.85, -1.25, .26], tint: false })), c: '#8a5a3c', at: 'front' },
  },
  hand: {
    pen: { n: '🖋️ 만년필 창', f: c => add(new G.Group(), M(new G.CylinderGeometry(.16, .16, 4.2, 14), c, { p: [0, .6, 0] }), M(new G.CylinderGeometry(.19, .19, .25, 14), '#ffc53d', { p: [0, 1.6, 0], tint: false }), M(new G.CylinderGeometry(.19, .19, .2, 14), '#ffc53d', { p: [0, -1.2, 0], tint: false }), M(new G.ConeGeometry(.24, .9, 14), '#ffc53d', { p: [0, 3.15, 0], tint: false }), M(new G.SphereGeometry(.2, 14, 10), '#18d2dc', { p: [0, 2.3, 0], tint: false })) },
    case: { n: '💼 서류가방', f: c => add(new G.Group(), M(new G.BoxGeometry(1.5, 1.05, .4), c, { p: [0, -.75, 0] }), M(new G.TorusGeometry(.22, .06, 6, 16, Math.PI), '#17151f', { p: [0, -.22, 0], tint: false }), M(new G.BoxGeometry(.25, .2, .44), '#ffc53d', { p: [0, -.45, 0], tint: false })), c: '#5a3a28' },
    coffee: { n: '☕ 커피', f: c => add(new G.Group(), M(new G.CylinderGeometry(.42, .32, 1.1, 18), '#fffaf0', { tint: false }), M(new G.CylinderGeometry(.43, .4, .4, 18), c, { p: [0, .05, 0] }), M(new G.CylinderGeometry(.46, .44, .14, 18), '#3a2733', { p: [0, .6, 0], tint: false })), c: '#2f8f6a', at: 'grip' },
    tablet: { n: '📱 태블릿', f: c => { const scr = tex(120, 160, g => { g.fillStyle = '#17151f'; g.fillRect(0, 0, 120, 160); g.fillStyle = '#18d2dc'; g.fillRect(14, 20, 92, 14); g.fillStyle = '#ff2e88'; [50, 80, 30, 95].forEach((h, i) => g.fillRect(18 + i * 22, 140 - h, 14, h)) }); return add(new G.Group(), M(new G.BoxGeometry(1.0, 1.35, .08), c, { r: [0, 0, 0] }), M(new G.PlaneGeometry(.86, 1.2), new G.MeshBasicMaterial({ map: scr }), { p: [0, 0, .045], tint: false, out: false })) }, c: '#e8e6f0', at: 'grip' },
    flower: { n: '💐 꽃다발', f: c => { const g = add(new G.Group(), M(new G.ConeGeometry(.6, 1.4, 12, 1, true), c, { p: [0, -.1, 0], r: [Math.PI, 0, 0], mat: { side: G.DoubleSide } })); const cols = ['#ff2e88', '#ffb627', '#ffffff', '#ff6b9a', '#ffd25e']; for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, r = i ? .32 : 0; g.add(M(new G.SphereGeometry(.24, 10, 8), cols[i % 5], { p: [Math.cos(a) * r, .7 + (i ? 0 : .1), Math.sin(a) * r], tint: false })) } return g }, c: '#a8e6cf', at: 'grip' },
  },
};
function glasses(c, dark, heart) {
  const g = new G.Group();
  const lens = heart ? new G.ShapeGeometry(heartShape()) : new G.CircleGeometry(.27, 24);
  for (const x of [-.36, .36]) {
    g.add(M(heart ? new G.ExtrudeGeometry(heartShape(), { depth: .04, bevelEnabled: false }) : new G.TorusGeometry(.27, .02, 6, 32), c, { p: [x, 0, heart ? -.02 : 0], out: false }));
    if (dark || heart) g.add(M(lens, new G.MeshBasicMaterial({ color: heart ? '#ff7ab0' : '#17151f', transparent: true, opacity: .82 }), { p: [x, 0, .03], tint: false, out: false }));
    g.add(M(new G.BoxGeometry(.04, .04, 1.1), c, { p: [x * 1.95, .05, -.55], out: false }));
  }
  g.add(M(new G.BoxGeometry(.18, .035, .035), c, { p: [0, .06, 0], out: false }));
  return g;
}

/* ---------- 코디 세트 ---------- */
export const SETS = [
  { n: '🏢 출근룩', head: null, face: null, neck: ['badge'], back: null, hand: ['case'], tint: { top: '#ffffff', bottom: '#2a3350' } },
  { n: '🏆 시상식', head: ['crown'], face: null, neck: ['sash'], back: ['cape'], hand: ['flower'], tint: { top: '#17151f', bottom: '#17151f' } },
  { n: '☀️ 주말 나들이', head: ['cap', '#18d2dc'], face: ['sun'], neck: null, back: ['cross'], hand: ['coffee'], tint: { top: '#ffd25e', bottom: '#7fb0ff' } },
  { n: '❄️ 겨울 영업', head: ['beanie', '#2f4b9a'], face: ['round', '#8a5a3c'], neck: ['scarf'], back: null, hand: ['tablet'], tint: { top: '#c9b8a8', bottom: '#4a3340' } },
  { n: '⚔️ 길드 기사', head: ['phones'], face: null, neck: ['tie', '#ffb627'], back: ['wing'], hand: ['pen'], tint: { top: '#2f4b9a', bottom: '#17151f' } },
  { n: '🐱 귀염 모드', head: ['cat', '#ffb0c8'], face: ['heart'], neck: ['bow', '#ff2e88'], back: ['pack', '#ffb0c8'], hand: null, tint: { top: '#ffe0ec', bottom: '#ffffff' } },
];
export const PALETTE = ['#17151f', '#ffffff', '#ff2e88', '#ffb627', '#18d2dc', '#2f4b9a', '#d9143a', '#2f8f6a', '#8a5a3c', '#ffb0c8', '#b48cff', '#c9b8a8'];

/* ---------- 몸 재기 ---------- */
const v3 = () => new THREE.Vector3();
function sub(bone) { const s = new Set(); bone && bone.traverse(o => { if (o.isBone || o.type === 'Bone' || o.isObject3D) s.add(o) }); return s }
const frameOf = (root, rig) => { const F = root.matrixWorld.clone(); if (rig.flip) F.multiply(new THREE.Matrix4().makeRotationY(Math.PI)); return F };
export function measure(root, rig) {
  root.updateMatrixWorld(true);
  const head = rig.headSet ? new Set(rig.headSet.filter(Boolean)) : sub(rig.head), hand = sub(rig.hand), torso = new Set(rig.torso.filter(Boolean));
  const H = [], T = [], P = [], all = new THREE.Box3();
  const tmp = v3();
  root.traverse(m => {
    if (!m.isSkinnedMesh || !isVisible(m)) return;
    m.skeleton.update();
    const pos = m.geometry.attributes.position, si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight;
    const step = Math.max(1, Math.floor(pos.count / 30000));
    for (let i = 0; i < pos.count; i += step) {
      let bi = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; bi = si.getComponent(i, k) } }
      const b = m.skeleton.bones[bi];
      m.getVertexPosition(i, tmp); m.localToWorld(tmp); all.expandByPoint(tmp);
      if (head.has(b)) H.push(tmp.clone()); else if (hand.has(b)) P.push(tmp.clone()); else if (torso.has(b)) T.push(tmp.clone());
    }
  });
  // root 기준 좌표(캐릭터 앞 = +Z)로 바꿔서 잰다
  const inv = frameOf(root, rig).invert(), L = a => a.map(p => p.applyMatrix4(inv));
  L(H); L(T); L(P);
  const hb = rig.head.getWorldPosition(v3()).applyMatrix4(inv);
  const bb = a => a.reduce((b, p) => b.expandByPoint(p), new THREE.Box3());
  const hB = bb(H), top = hB.max.y, hh = top - hb.y;
  const up = bb(H.filter(p => p.y > hb.y + hh * .35));
  const w = (up.max.x - up.min.x) / 2, cx = (up.max.x + up.min.x) / 2, cz = (up.max.z + up.min.z) / 2, d = (up.max.z - up.min.z) / 2;
  const headC = new THREE.Vector3(cx, top - w * 1.0, cz);
  let eyeY, eyeZ, eyeX = null;
  if (rig.eyes && rig.eyes.length) { const e = rig.eyes.map(b => b.getWorldPosition(v3()).applyMatrix4(inv)); eyeY = (e[0].y + e[1].y) / 2; if (e.length > 1) eyeX = (e[0].x + e[1].x) / 2 }
  else eyeY = hb.y + hh * (rig.eyeK ?? .36);
  const near = H.filter(p => Math.abs(p.y - eyeY) < hh * .08 && Math.abs(p.x - cx) < w * .5);
  eyeZ = near.length ? Math.max(...near.map(p => p.z)) : cz + d;
  const tB = bb(T.length ? T : H), tw = Math.max((tB.max.x - tB.min.x) / 2, w * .5);
  const tcx = (tB.max.x + tB.min.x) / 2;
  const upT = T.filter(p => p.y > tB.max.y - (tB.max.y - tB.min.y) * .45);
  const frontZ = upT.length ? Math.max(...upT.map(p => p.z)) : tB.max.z, backZ = upT.length ? Math.min(...upT.map(p => p.z)) : tB.min.z;
  const neckY = Math.min(hb.y, tB.max.y);
  const handPts = P.length ? P.sort((a, b) => a.y - b.y).slice(0, Math.max(1, Math.ceil(P.length * (rig.handLow || 1)))) : [rig.hand.getWorldPosition(v3()).applyMatrix4(inv)];
  const hp = handPts.reduce((a, p) => a.add(p), v3()).multiplyScalar(1 / handPts.length);
  return { headC, w, d, eyeY, eyeZ, eyeX, tw, tcx, frontZ, backZ, neckY, tTop: tB.max.y, tMid: (tB.max.y + tB.min.y) / 2, tBot: tB.min.y, hand: hp, height: all.max.y - all.min.y, hb };
}
function isVisible(o) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true }

/* ---------- 입히기 ---------- */
export class Dresser {
  constructor(root, rig, tune = {}) { this.root = root; this.rig = rig; this.tune = tune; this.on = {}; this.m = measure(root, rig); this.t = 0 }
  anchor(slot, at) {
    const m = this.m, tu = this.tune, a = new THREE.Group(); let bone;
    if (slot === 'head') { a.position.copy(m.headC); a.position.y += (tu.hatY || 0) * m.w; a.scale.set(m.w * (tu.hatS || 1), m.w * (tu.hatS || 1), Math.max(m.d, m.w * .85) * (tu.hatS || 1)); bone = this.rig.head }
    else if (slot === 'face') { a.position.set(m.eyeX ?? m.headC.x, m.eyeY + ((tu.eyeY || 0) + .015) * m.w, m.eyeZ + (.02 + (tu.eyeZ || 0)) * m.w); a.scale.setScalar(m.w * .84 * (tu.glS || 1)); bone = this.rig.head }
    else if (slot === 'neck') {
      if (at === 'neckc') { a.position.set(m.tcx, m.neckY - m.tw * .05, (m.frontZ + m.backZ) / 2 + (m.frontZ - m.backZ) * .2); a.scale.setScalar(m.tw * .8) }
      else { a.position.set(m.tcx, m.neckY - m.tw * .12, m.frontZ + m.tw * .03); a.scale.setScalar(m.tw * .8) }
      bone = this.rig.torso.filter(Boolean).at(-1)
    }
    else if (slot === 'back') {
      if (at === 'cape') a.position.set(m.tcx, m.tTop - m.tw * .15, m.backZ); else if (at === 'front') a.position.set(m.tcx, m.tTop - m.tw * .2, m.frontZ); else a.position.set(m.tcx, (m.tTop + m.tMid) / 2, m.backZ);
      a.scale.setScalar(m.tw * .8); bone = this.rig.torso.filter(Boolean).at(-1)
    }
    else { a.position.copy(m.hand); if (at === 'grip') a.position.z += m.tw * .22; a.scale.setScalar(m.tw * .72 * (tu.handS || 1)); bone = this.rig.hand }
    const F = frameOf(this.root, this.rig), fp = v3(), fq = new THREE.Quaternion(), fs = v3(); F.decompose(fp, fq, fs);
    a.position.applyMatrix4(F); a.scale.multiplyScalar(fs.x); a.quaternion.copy(fq);
    a.updateMatrixWorld(); bone.attach(a); return a;
  }
  set(slot, id, color) {
    const cur = this.on[slot]; if (cur) { cur.obj.removeFromParent(); this.on[slot] = null }
    if (!id) return; const def = ACC[slot][id]; if (!def) return;
    const c = color || def.c || SLOTS.find(s => s.k === slot).c;
    const obj = def.f(c); const a = this.anchor(slot, def.at); a.add(obj); a.traverse(o => o.frustumCulled = false);
    this.on[slot] = { id, color: c, obj: a };
  }
  color(slot, c) { const cur = this.on[slot]; if (!cur) return; cur.color = c; cur.obj.traverse(o => { const t = o.userData.tint; if (t) t.material.color.set(c) }) }
  state() { const s = {}; for (const k in this.on) if (this.on[k]) s[k] = [this.on[k].id, this.on[k].color]; return s }
  tick(dt) { this.t += dt; const b = this.on.back; if (b && b.id === 'wing') b.obj.traverse(o => { if (o.userData.flap) o.rotation.y = (o.userData.flap > 0 ? -.5 : Math.PI + .5) + Math.sin(this.t * 3) * .18 * o.userData.flap }) }
}

/* ---------- 옷 색 바꾸기 (재질 이름으로 부위 찾기) ---------- */
export const PARTS = [{ k: 'top', n: '상의', re: /top|shirt|huku|wear|body_nm|jacket|cloth_?top|body_?cloth|^shirt/i }, { k: 'bottom', n: '하의', re: /bottom|pants|skirt|leg/i }, { k: 'shoes', n: '신발', re: /shoe|boot|feet|foot/i }, { k: 'hair', n: '머리', re: /hair/i }];
export class Tinter {
  constructor(root, map) {
    this.g = {}; const seen = new Set();
    root.traverse(o => { if (!o.isMesh || !o.visible) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach(mt => {
      if (!mt || seen.has(mt) || /outline/i.test(mt.name)) return; seen.add(mt);
      const key = map ? map(mt.name) : (PARTS.find(p => p.re.test(mt.name)) || {}).k; if (!key) return;
      (this.g[key] ||= []).push({ mt, c0: mt.color.clone(), s0: mt.shadeColorFactor ? mt.shadeColorFactor.clone() : null })
    }) });
  }
  has(k) { return !!this.g[k] }
  set(k, hex) {
    (this.g[k] || []).forEach(({ mt, c0, s0 }) => {
      if (!hex) { mt.color.copy(c0); if (s0) mt.shadeColorFactor.copy(s0); return }
      const c = new THREE.Color(hex); const lum = c0.r + c0.g + c0.b;
      // 텍스처가 있으면 곱하기, 없으면 바로 칠하기
      if (mt.map) mt.color.copy(c); else mt.color.copy(c);
      if (s0) mt.shadeColorFactor.copy(c).multiplyScalar(.72);
    });
  }
}
