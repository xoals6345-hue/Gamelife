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
    beanie: { n: '🧶 비니', at: 'skull', f: (c, m) => hat(m, k => { const top = k.p(0, Math.PI / 2, .016), rim = -.012, band = k.ring(rim, rim + .034, .011, .017); return [M(k.dome(.0095, .008, 0), k.t(c)), M(band, k.t('#fffaf0'), { tint: false }), M(new G.SphereGeometry(.026 * k.u, 18, 12), '#fffaf0', { p: [top[0], top[1] + .014 * k.u, top[2]], tint: false })] }) },
    cap: { n: '🧢 볼캡', at: 'skull', f: (c, m) => hat(m, k => { const top = k.p(0, Math.PI / 2, .009); return [M(k.dome(.0085, .002, -.004), k.t(c)), M(k.visor(.062, 1.02), k.t(c)), M(k.ring(-.004, .012, .0085, .0105), k.t(c)), M(new G.SphereGeometry(.007 * k.u, 10, 8), '#fff', { p: top, tint: false })] }) },
    beret: { n: '🎨 베레모', at: 'skull', f: (c, m) => hat(m, k => { const t = k.p(0, Math.PI / 2, 0), b = k.p(Math.PI / 2, .35, 0), g = add(new G.Group(), M(new G.SphereGeometry(1, 36, 18), c, { s: [Math.abs(b[0]) * 1.14, .036 * k.u, Math.abs(b[0]) * 1.12] }), M(new G.CylinderGeometry(.0035 * k.u, .005 * k.u, .016 * k.u, 8), c, { p: [0, .04 * k.u, 0] })); g.position.set(t[0] - .014 * k.u, t[1] - .016 * k.u, t[2] - .006 * k.u); g.rotation.set(-.1, 0, .2); return [M(k.dome(.007, 0, .05), k.t(c)), g] }) },
    cat: {
      n: '🐱 고양이 귀', at: 'skull', f: (c, m) => hat(m, k => {
        const ear = sg => { const q = k.p(sg * Math.PI / 2, 1.02, .003), g = add(new G.Group(), M(new G.ConeGeometry(.031 * k.u, .058 * k.u, 4), c, { p: [0, .024 * k.u, 0], r: [0, Math.PI / 4, 0], s: [1, 1, .62] }), M(new G.ConeGeometry(.018 * k.u, .036 * k.u, 4), '#ffc2d6', { p: [0, .019 * k.u, .0115 * k.u], r: [0, Math.PI / 4, 0], s: [1, 1, .5], tint: false, out: false })); g.position.set(...q); g.rotation.z = -sg * .42; return g };
        return [M(k.arc(.004, .0048, -.1), k.t(c)), ear(1), ear(-1)]
      })
    },
    crown: { n: '👑 왕관', at: 'skull', f: (c, m) => hat(m, k => { const g = add(new G.Group(), M(new G.CylinderGeometry(.5, .45, .3, 24, 1, true), c, { mat: { side: G.DoubleSide } })); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.add(M(new G.ConeGeometry(.1, .28, 6), c, { p: [Math.sin(a) * .48, .28, Math.cos(a) * .48] })); g.add(M(new G.SphereGeometry(.07, 8, 6), ['#ff2e88', '#18d2dc'][i % 2], { p: [Math.sin(a) * .5, 0, Math.cos(a) * .5], tint: false, out: false })) } const t = k.p(0, Math.PI / 2, 0); g.position.set(t[0], t[1] + .003 * k.u, t[2]); g.rotation.z = -.1; g.scale.setScalar(.105 * k.u); return [g] }), c: '#ffc53d' },
    ribbon: { n: '🎀 리본', at: 'skull', f: (c, m) => hat(m, k => { const g = new G.Group(); g.add(M(new G.ConeGeometry(.3, .5, 4), c, { p: [-.26, 0, 0], r: [0, 0, -Math.PI / 2], s: [1, 1, .5] }), M(new G.ConeGeometry(.3, .5, 4), c, { p: [.26, 0, 0], r: [0, 0, Math.PI / 2], s: [1, 1, .5] }), M(new G.SphereGeometry(.12, 10, 8), c)); g.position.set(...k.p(.85, .74, .008)); g.rotation.set(-.35, .7, -.4); g.scale.setScalar(.095 * k.u); return [g] }) },
    phones: { n: '🎧 헤드폰', at: 'skull', f: (c, m) => hat(m, k => { const o = [M(k.arc(.008, .0065, k.earEl), k.t(c))]; for (const sg of [1, -1]) { const e = k.ear(sg); o.push(M(new G.CylinderGeometry(.034 * k.u, .034 * k.u, .022 * k.u, 28), c, { p: e, r: [0, 0, Math.PI / 2] }), M(new G.CylinderGeometry(.023 * k.u, .023 * k.u, .0245 * k.u, 24), '#18d2dc', { p: [e[0] + sg * .0012 * k.u, e[1], e[2]], r: [0, 0, Math.PI / 2], tint: false, out: false })) } return o }), c: '#17151f' },
  },
  face: {
    round: { n: '👓 동그란 안경', f: (c, m) => glasses(c, 'round', m), at: 'eyes' },
    sun: { n: '🕶️ 선글라스', f: (c, m) => glasses(c, 'sun', m), at: 'eyes' },
    heart: { n: '💗 하트 선글', f: (c, m) => glasses(c, 'heart', m), at: 'eyes', c: '#ff2e88' },
  },
  neck: {
    tie: { n: '👔 넥타이', f: c => { const s = new G.Shape(); s.moveTo(-.09, 0); s.lineTo(.09, 0); s.lineTo(.17, -.9); s.lineTo(0, -1.08); s.lineTo(-.17, -.9); s.closePath(); return add(new G.Group(), M(new G.ExtrudeGeometry(s, { depth: .04, bevelEnabled: false }), c, { p: [0, -.12, 0], r: [-.12, 0, 0] }), M(new G.BoxGeometry(.24, .16, .1), c)) } },
    bow: { n: '🎀 나비넥타이', f: c => add(new G.Group(), M(new G.ConeGeometry(.16, .28, 4), c, { p: [-.15, 0, 0], r: [0, 0, -Math.PI / 2], s: [1, 1, .5] }), M(new G.ConeGeometry(.16, .28, 4), c, { p: [.15, 0, 0], r: [0, 0, Math.PI / 2], s: [1, 1, .5] }), M(new G.SphereGeometry(.07, 8, 6), c)), c: '#d9143a' },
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
// 모자: 머리카락 겉면을 방향별로 잰 값(m.skull)으로 만들어, 어떤 머리 모양에도 뜨지 않게 씌운다.
// 단위는 외곽선 두께가 다른 소품과 같도록 '머리 반폭 = 1' (k.u = 1m가 몇 단위인지)
function hat(m, build) {
  const g = new G.Group(), S = m && m.skull; if (!S) return g; const u = 1 / m.w, { NA, NE, R, c } = S;
  const rad = (az, el) => { const a = ((az / (Math.PI * 2)) % 1 + 1) % 1 * NA, e = Math.min(1, Math.max(0, el / (Math.PI / 2))) * (NE - 1), a0 = Math.floor(a) % NA, a1 = (a0 + 1) % NA, fa = a - Math.floor(a), e0 = Math.floor(e), e1 = Math.min(NE - 1, e0 + 1), fe = e - e0; return (R[e0][a0] * (1 - fa) + R[e0][a1] * fa) * (1 - fe) + (R[e1][a0] * (1 - fa) + R[e1][a1] * fa) * fe };
  // 방향(az: 앞 0·왼쪽 +90°, el: 위로) + 띄우는 거리(m) → 위치
  const p = (az, el, off = 0) => { const r = rad(az, el) + off, h = Math.cos(el) * r; return [(c[0] + Math.sin(az) * h) * u, (c[1] + Math.sin(el) * r) * u, (c[2] + Math.cos(az) * h) * u] };
  // 같은 높이 y(m, 모자 밑단 기준)에서의 바깥 위치
  const at = (az, y, off) => { const r0 = rad(az, 0), el = Math.atan2(Math.max(0, y), r0), h = Math.cos(el) * rad(az, el) + off; return [(c[0] + Math.sin(az) * h) * u, (c[1] + y) * u, (c[2] + Math.cos(az) * h) * u] };
  const grid = (nu, nv, f, wrap) => { const P = [], I = [], w = wrap ? nu : nu + 1; for (let j = 0; j <= nv; j++) for (let i = 0; i < w; i++) P.push(...f(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i, b = j * w + (i + 1) % w, d = a + w, e = b + w; I.push(a, b, d, b, e, d) } const q = new G.BufferGeometry(); q.setAttribute('position', new G.Float32BufferAttribute(P, 3)); q.setIndex(I); q.computeVertexNormals(); return q };
  const TAU = Math.PI * 2;
  const k = { u, p, t: c => { const t = toon(c); t.userData.unit = u; return lift(t, .026, true) },
    dome: (off, puff, y0) => grid(48, 16, (a, t) => { const az = a * TAU; if (t < .06) return at(az, y0, off); const e0 = Math.atan2(Math.max(0, y0), rad(az, 0)), el = e0 + (Math.PI / 2 - e0) * (t - .06) / .94; return p(az, Math.min(Math.PI / 2 - 1e-3, el), off + puff * Math.sin(el)) }, true),
    // 밑단 띠: 안→밖→안으로 닫힌 고리
    ring: (y0, y1, a, b) => { const Q = [[y0, a - .006], [y0 - .001, (a + b) / 2], [y0 + .002, b], [y1 - .002, b], [y1 + .001, (a + b) / 2], [y1, a - .006]]; return grid(48, Q.length - 1, (x, t) => { const q = Q[Math.round(t * (Q.length - 1))]; return at(x * TAU, q[0], q[1]) }, true) },
    // 챙: 앞이마에서 앞으로 나와 살짝 아래로 휜다
    visor: (len, half) => { const Q = [[0, .002], [.35, .0025], [.7, .002], [1, .0008], [1, -.0008], [.7, -.002], [.35, -.0025], [0, -.002]]; return grid(22, Q.length - 1, (x, t) => { const s = 1 - x * 2, az = s * half, q = Q[Math.round(t * (Q.length - 1))], b = at(az, 0, .006), l = len * q[0] * Math.sqrt(Math.max(0, 1 - Math.abs(s) ** 2.6)); return [b[0] + Math.sin(az) * l * .35 * u, b[1] + (.002 + q[1] - .26 * l - .012 * s * s * q[0]) * u, b[2] + l * u] }) },
    arc: (off, r, e0) => { const P = []; for (let i = 0; i <= 24; i++) { const t = i / 24, el = e0 + (Math.PI - 2 * e0) * t, sg = el < Math.PI / 2 ? 1 : -1, e = sg > 0 ? el : Math.PI - el, q = p(sg * Math.PI / 2, Math.max(0, e), off); if (e < 0) q[1] += Math.sin(e) * rad(sg * Math.PI / 2, 0) * u; P.push(new G.Vector3(...q)) } return new G.TubeGeometry(new G.CatmullRomCurve3(P), 48, r * u, 9) },
    earEl: Math.min(0, Math.atan2(S.ear[1] - c[1] + .02, S.ear[0])), ear: sg => [(c[0] + sg * (S.ear[0] + .011)) * u, S.ear[1] * u, (c[2] * .5 + S.ear[2] * .5) * u] };
  return add(g, ...build(k));
}

// 안경: 눈·코·얼굴 옆면·귀를 잰 값(m.face, 단위 m, 머리뼈 원점)으로 만든다.
// 알 중심 = 눈 흰자 중심, 알 앞면 = 속눈썹·볼에 닿지 않는 가장 가까운 거리, 다리 = 관자놀이를 따라 귀까지.
// 앞머리가 안경테를 군데군데 끊어 먹지 않게, 앞에서 볼 때만 앞판을 3.4cm 앞에 있는 것처럼 깊이를 당겨 그린다.
const lift = (m, d = .034, all = false) => { m.onBeforeCompile = s => { s.vertexShader = 'uniform float uUnit;\n' + s.vertexShader; s.uniforms.uUnit = { value: m.userData.unit || 1 }; s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
{vec3 hf=(modelViewMatrix*vec4(0.,0.,1.,0.)).xyz;float hs=length(hf);vec4 bp=projectionMatrix*(mvPosition+vec4(0.,0.,${d.toFixed(3)}*hs*uUnit*${all ? '1.' : 'smoothstep(.2,.7,hf.z/max(hs,1e-5))'},0.));gl_Position.z=bp.z/bp.w*gl_Position.w;}`) }; m.customProgramCacheKey = () => 'lift' + d + all; return m };
let GLARE = null; const glare = () => GLARE ||= tex(128, 128, g => { g.clearRect(0, 0, 128, 128); g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(0, 0, 128, 128); g.translate(64, 64); g.rotate(.6); g.fillStyle = 'rgba(255,255,255,.34)'; g.fillRect(-34, -90, 13, 180); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(-15, -90, 5, 180) });
let SUN = null; const sunTex = () => SUN ||= tex(64, 128, g => { const q = g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, 'rgba(18,16,26,.94)'); q.addColorStop(1, 'rgba(48,40,60,.86)'); g.fillStyle = q; g.fillRect(0, 0, 64, 128); g.translate(32, 64); g.rotate(.55); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(-16, -90, 9, 180) });
function glasses(c, kind, m) {
  const f = m && m.face, g = new G.Group(); if (!f) return g;
  const sun = kind === 'sun', heart = kind === 'heart', rx = Math.min(f.cx - .0065, f.hw * (sun ? 1.32 : 1.25)), ry = heart ? rx * .98 : sun ? rx * .84 : rx * .96, cx = f.cx, cy = f.cy - (heart ? .001 : 0), W = .15, tube = sun ? .0023 : heart ? .002 : .0017;
  // 알 테두리 모양 (알 중심 기준)
  const N = 48, P = []; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, C = Math.cos(a), S = Math.sin(a);
    if (heart) { const t = a - Math.PI / 2, x = 16 * Math.sin(t) ** 3, y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); P.push([x / 16 * rx, (y + 2.5) / 14.5 * ry]) }
    else { const n = sun ? 3.1 : 2.15, k = (Math.abs(C) ** n + Math.abs(S) ** n) ** (-1 / n), narrow = sun ? 1 - .08 * Math.max(0, -S) : 1; P.push([C * k * rx * narrow, S * k * ry]) } }
  // 앞면 거리: 알 안쪽의 볼·속눈썹보다 3mm 앞. 알은 얼굴 곡선을 따라 바깥쪽이 뒤로 9도쯤 감긴다
  const tw = Math.tan(W); let z0 = f.bridge + .006; for (const p of f.pts) { const x = Math.abs(p[0]) - cx, y = p[1] - cy; if ((x / (rx + .002)) ** 2 + (y / (ry + .002)) ** 2 > 1) continue; z0 = Math.max(z0, p[2] + .003 + tw * x) } z0 = Math.min(z0, f.bridge + .02);
  const V = (x, y, z) => new G.Vector3(x, y, z), rim = pts => new G.TubeGeometry(new G.CatmullRomCurve3(pts, true), 64, tube, 8, true), bar = (pts, r, n = 20) => new G.TubeGeometry(new G.CatmullRomCurve3(pts), n, r, 7);
  const front = lift(toon(c)), back = toon(c), put = (geo, mat, tint) => { const o = M(geo, mat, { out: false, tint }); g.add(o); return o };
  const lens = new G.ShapeGeometry(new G.Shape(P.map(p => new G.Vector2(p[0], p[1])))); { const u = lens.attributes.uv, q = lens.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, q.getX(i) / rx * .5 + .5, q.getY(i) / ry * .5 + .5) }
  const lm = lift(new G.MeshBasicMaterial(heart ? { color: '#ff7ab0', transparent: true, opacity: .8, depthWrite: false, side: G.DoubleSide } : { map: sun ? sunTex() : glare(), transparent: true, depthWrite: false, side: G.DoubleSide }));
  const yt = cy + ry * (sun ? .55 : heart ? .5 : .34);
  for (const sg of [1, -1]) {
    const at = (x, y) => V(sg * (cx + x * Math.cos(W)), cy + y, z0 - x * Math.sin(W));
    put(rim(P.map(p => at(p[0], p[1]))), front);
    const L = put(lens, lm, false); L.position.set(sg * cx, cy, z0); L.rotation.y = sg * W; L.children[0].renderOrder = 12;
    // 엔드피스: 알 바깥에서 관자놀이까지 얼굴 곡선보다 6mm 띄워 돈다 → 다리: 귀 위까지, 끝은 귀 뒤로 굽는다
    let e = P[0]; for (const p of P) if (Math.abs(p[1] - (yt - cy)) < ry * .16 && p[0] > e[0] * .5 && (e === P[0] || p[0] > e[0])) e = p; const E = at(e[0], yt - cy), ex = Math.abs(E.x), hx = Math.max(ex + .004, f.side(yt, .07) + .0045), A = [E]; for (let k = 1; k <= 4; k++) { const x = ex + (hx - ex) * k / 4, zf = f.front(Math.min(x, hx - .004), yt); A.push(V(sg * x, yt, Math.min(A[A.length - 1].z - .001, Math.max(zf !== null ? zf + .006 : -1, A[A.length - 1].z - .009)))) }
    put(bar(A, tube * 1.05), back);
    const h = A[A.length - 1], ye = f.ear[1], ze = f.ear[2], T = [h]; for (let k = 1; k <= 5; k++) { const t = k / 5, z = h.z + (ze - h.z) * t, y = yt + (ye - yt) * t; T.push(V(sg * Math.max(hx - .004 * t, f.side(y, Math.max(z, .012)) + .003), y, z)) } const l = T[T.length - 1]; T.push(V(l.x - sg * .003, ye - .012, ze - .012), V(l.x - sg * .005, ye - .026, ze - .017)); put(bar(T, tube * .95, 40), back);
    // 코받침
    if (!sun) { const n = V(sg * .0075, cy - ry * .3, Math.max(f.front(.0075, cy - ry * .3) ?? 0, z0 - .012) + .0015); const o = put(new G.SphereGeometry(.0019, 10, 8), new G.MeshBasicMaterial({ color: '#d8cfc6', transparent: true, opacity: .55 }), false); o.position.copy(n); o.scale.set(.7, 1.7, 1) }
  }
  // 코다리: 두 알 안쪽 끝을 살짝 위로 휘어 잇는다
  const ix = cx - rx * Math.cos(W), yb = cy + ry * (sun ? .42 : heart ? .28 : .2), xi = heart ? cx - rx * .93 : ix; put(bar([V(-xi - .001, yb, z0 + .001), V(-xi * .45, yb + .0035, z0 + .0035), V(xi * .45, yb + .0035, z0 + .0035), V(xi + .001, yb, z0 + .001)], tube), front);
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
// headOnly: 머리뼈에 붙은 정점만 재서 빨리 끝낸다
export function measure(root, rig, fit = true, headOnly = false) {
  root.updateMatrixWorld(true);
  const head = rig.headSet ? new Set(rig.headSet.filter(Boolean)) : sub(rig.head), hand = sub(rig.hand), torso = new Set(rig.torso.filter(Boolean));
  const H = [], T = [], P = [], all = new THREE.Box3();
  const tmp = v3();
  root.traverse(m => {
    // 다른 캐릭터에게서 옮겨 붙인 머리카락(민혁)은 뼈 없이 머리뼈에 바로 달린 메시라 따로 잰다
    if (headOnly && m.isMesh && !m.isSkinnedMesh && isVisible(m)) { let up = m; while (up && up !== rig.head) up = up.parent; if (up) { const q = m.geometry.attributes.position; for (let i = 0; i < q.count; i++) H.push(tmp.fromBufferAttribute(q, i).applyMatrix4(m.matrixWorld).clone()) } return }
    if (!m.isSkinnedMesh || !isVisible(m)) return;
    m.skeleton.update();
    const pos = m.geometry.attributes.position, si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight;
    const step = Math.max(1, Math.floor(pos.count / 30000));
    for (let i = 0; i < pos.count; i += step) {
      let bi = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; bi = si.getComponent(i, k) } }
      const b = m.skeleton.bones[bi]; if (headOnly && !head.has(b)) continue;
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
  const face = fit ? faceFit(root, inv, hb) : null;
  return { headC, w, d, eyeY, eyeZ, eyeX, tw, tcx, frontZ, backZ, neckY, tTop: tB.max.y, tMid: (tB.max.y + tB.min.y) / 2, tBot: tB.min.y, hand: hp, height: all.max.y - all.min.y, hb, face, skull: skullFit(H, hb, face, w) };
}
// 얼굴 재기: 눈 흰자의 중심·크기, 얼굴 앞면/옆면, 귀 (머리뼈 원점, root 좌표). VRoid 재질 이름으로 찾고, 없으면 null
function faceFit(root, inv, hb) {
  const W = [], pts = [], T = [], ear = [], v = v3();
  root.traverse(o => { if (!o.isSkinnedMesh) return; const ms = [].concat(o.material), g = o.geometry; if (!g.index) return;
    ms.forEach((m, mi) => { const nm = m.name || ''; if (m.isOutline || !/EyeWhite|Eyelash|Face_\d+_SKIN/i.test(nm)) return; const I = g.index, C = new Map(), at = i => { let p = C.get(i); if (!p) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld).applyMatrix4(inv).sub(hb); p = [v.x, v.y, v.z]; C.set(i, p) } return p };
      const gs = g.groups.length ? g.groups.filter(q => q.materialIndex === mi) : [{ start: 0, count: I.count }]; for (const q of gs) for (let t = q.start; t < q.start + q.count; t += 3) { const a = at(I.getX(t)), b = at(I.getX(t + 1)), c = at(I.getX(t + 2)); if (/SKIN/i.test(nm)) T.push([a, b, c]) }
      for (const p of C.values()) { if (/EyeWhite/i.test(nm)) W.push(p); else { pts.push(p); if (/SKIN/i.test(nm) && p[2] < .002 && p[2] > -.035 && Math.abs(p[0]) > .058) ear.push(p) } } }) });
  if (W.length < 8 || !T.length) return null;
  const mm = (A, k) => A.reduce((r, p) => [Math.min(r[0], p[k]), Math.max(r[1], p[k])], [1e9, -1e9]), X = mm(W.map(p => [Math.abs(p[0])]), 0), Y = mm(W, 1);
  // 삼각형을 한 평면에 눕혀 (p, q)를 덮는 것 중 가장 바깥 값
  const cast = (i, j, k, p, q, sgn, ok) => { let r = null; for (const [a, b, c] of T) { if (ok && !ok(a, b, c)) continue; const d = (b[j] - c[j]) * (a[i] - c[i]) + (c[i] - b[i]) * (a[j] - c[j]); if (Math.abs(d) < 1e-12) continue; const u = ((b[j] - c[j]) * (p - c[i]) + (c[i] - b[i]) * (q - c[j])) / d, w = ((c[j] - a[j]) * (p - c[i]) + (a[i] - c[i]) * (q - c[j])) / d; if (u < -.001 || w < -.001 || u + w > 1.001) continue; const z = (u * a[k] + w * b[k] + (1 - u - w) * c[k]) * sgn; if (r === null || z > r) r = z } return r };
  const front = (x, y) => cast(0, 1, 2, x, y, 1), side = (y, z) => cast(1, 2, 0, y, z, 1) ?? .085, cx = (X[0] + X[1]) / 2, cy = (Y[0] + Y[1]) / 2 - .001;
  // 귀: 관자놀이보다 6mm 넘게 튀어나온 피부의 높이 범위. 안경다리는 귀 위쪽(80%) 틈에 걸리고, 헤드폰은 귀 가운데를 덮는다
  const E = ear.filter(p => Math.abs(p[0]) > side(p[1], .02) + .006 && Math.abs(p[1] - cy) < .05).map(p => p[1]).sort((a, b) => a - b), ey = E.length > 6 ? [E[Math.floor(E.length * .03)], E[Math.floor(E.length * .97)]] : [cy - .025, cy + .025];
  return { cx, cy, hw: (X[1] - X[0]) / 2, hh: (Y[1] - Y[0]) / 2, pts: pts.filter(p => p[2] > .06 && Math.abs(p[0]) > .009), front, side, bridge: front(0, cy) ?? .11, ear: [0, ey[0] + (ey[1] - ey[0]) * .8, -.002], earC: [0, (ey[0] + ey[1]) / 2 + .004, -.006], earR: ey };
}
// 머리 겉면 재기: 모자 밑단(눈썹 위) 중심에서 방향별로 머리카락까지의 거리. 리본·묶은 머리처럼 튀어나온 것은 잘라 낸다
function skullFit(H, hb, face, w) {
  if (!face) return null; const NA = 36, NE = 10, med = a => a.length ? a.sort((x, y) => x - y)[a.length >> 1] : null, y0 = face.cy + .04, Q = H.map(p => [p.x - hb.x, p.y - hb.y, p.z - hb.z]).filter(p => Math.abs(p[0]) < .2 && Math.abs(p[2]) < .24);
  const lev = Q.filter(p => Math.abs(p[1] - y0) < .02 && Math.abs(p[0]) < .03).map(p => p[2]).sort((a, b) => a - b); if (lev.length < 8) return null; const zf = lev[Math.floor(lev.length * .97)], zb = lev[Math.floor(lev.length * .03)], c = [0, y0, (zf + Math.max(zb, zf - .27)) / 2], B = Array.from({ length: NE }, () => Array.from({ length: NA }, () => []));
  for (const p of Q) { const x = p[0], y = p[1] - y0, z = p[2] - c[2]; if (y < -.012) continue; const h = Math.hypot(x, z), r = Math.hypot(h, y), el = Math.atan2(Math.max(0, y), h) / (Math.PI / 2) * (NE - 1), az = ((Math.atan2(x, z) / (Math.PI * 2)) % 1 + 1) % 1 * NA; B[Math.round(el)][Math.round(az) % NA].push(r) }
  const R = B.map(row => row.map(b => b.length ? b.sort((x, y) => x - y)[Math.floor((b.length - 1) * .93)] : 0));
  const tip = R[NE - 1].filter(Boolean), t = tip.length ? med(tip) : w; for (let e = 0; e < NE; e++) { const row = R[e].filter(Boolean), md = row.length ? med(row) : t; for (let a = 0; a < NA; a++) R[e][a] = R[e][a] ? Math.min(R[e][a], md * 1.14) : 0; for (let a = 0; a < NA; a++) if (!R[e][a]) { let l = 0, r = 0; for (let d = 1; d < NA && !(l && r); d++) { l ||= R[e][(a - d + NA) % NA]; r ||= R[e][(a + d) % NA] } R[e][a] = Math.max(l, r) || md } }
  R[NE - 1].fill(Math.max(...[t, med(R[NE - 2].slice()) * .97]));
  for (let k = 0; k < 3; k++) { const o = R.map(r => r.slice()); for (let e = 0; e < NE - 1; e++) for (let a = 0; a < NA; a++) { const n = (o[e][(a + 1) % NA] + o[e][(a - 1 + NA) % NA] + (o[Math.max(0, e - 1)][a]) + o[e + 1][a]) / 4; R[e][a] = Math.max(n, o[e][a] * .5 + n * .5) } }
  // 귀 덮개 자리: 귀 높이에서 머리카락 바깥 너비
  const E = Q.filter(p => Math.abs(p[1] - face.earC[1]) < .025 && Math.abs(p[2] - face.earC[2]) < .03).map(p => Math.abs(p[0])).sort((a, b) => a - b), ex = E.length ? Math.min(E[Math.floor(E.length * .95)], face.side(face.earC[1], .02) + .045) : .1;
  return { NA, NE, R, c, ear: [ex, face.earC[1], face.earC[2]] };
}
function isVisible(o) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true }

/* ---------- 입히기 ---------- */
// 머리는 고개를 똑바로 둔 처음 자세(T자세)에서 따로 잰다. 편하게 선 자세는 고개가 5도쯤 기울어 있어서,
// 그때 잰 값으로 안경을 만들면 얼굴보다 5mm 옆으로 밀리고 기울어 한쪽 다리가 피부에 묻힌다
const HEAD = ['headC', 'w', 'd', 'eyeY', 'eyeZ', 'eyeX', 'hb', 'face', 'skull'];
export function measureHead(root, rig) { const m = measure(root, rig, true, true); return { m: Object.fromEntries(HEAD.map(k => [k, m[k]])), rel: rig.head.matrixWorld.clone().invert().multiply(frameOf(root, rig)) } }
export class Dresser {
  constructor(root, rig, tune = {}, head = null) { this.root = root; this.rig = rig; this.tune = tune; this.on = {}; this.m = measure(root, rig, !head); if (head) Object.assign(this.m, head.m); this.t = 0;
    // 치수를 잰 순간(기본 자세)의 '뼈 → 몸 기준' 관계를 기억한다: 고개를 돌리거나 숙인 순간에 소품을 바꿔도 비뚤게 붙지 않는다
    this.rel = new Map(); const F = frameOf(root, rig); for (const b of [rig.head, rig.hand, ...rig.torso].filter(Boolean)) this.rel.set(b, b.matrixWorld.clone().invert().multiply(F)); if (head) this.rel.set(rig.head, head.rel) }
  anchor(slot, at) {
    const m = this.m, tu = this.tune, a = new THREE.Group(); let bone;
    if (slot === 'head' && at === 'skull') { a.position.copy(m.hb); a.scale.setScalar(m.w); bone = this.rig.head }
    else if (slot === 'head') { a.position.copy(m.headC); a.position.y += (tu.hatY || 0) * m.w; a.scale.set(m.w * (tu.hatS || 1), m.w * (tu.hatS || 1), Math.max(m.d, m.w * .85) * (tu.hatS || 1)); bone = this.rig.head }
    else if (slot === 'face' && at === 'eyes' && m.face) { a.position.copy(m.hb); bone = this.rig.head }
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
    a.updateMatrix(); a.matrix.premultiply(this.rel.get(bone)); a.matrix.decompose(a.position, a.quaternion, a.scale); bone.add(a); return a;
  }
  set(slot, id, color) {
    const cur = this.on[slot]; if (cur) { cur.obj.removeFromParent(); this.on[slot] = null }
    if (!id) return; const def = ACC[slot][id]; if (!def) return;
    const c = color || def.c || SLOTS.find(s => s.k === slot).c;
    const obj = def.f(c, this.m); const a = this.anchor(slot, def.at); a.add(obj); a.traverse(o => o.frustumCulled = false);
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
