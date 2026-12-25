// 원래 옷 '그림' 지우기.
// VRoid 캐릭터는 스타킹·레깅스·양말·장갑·목줄·목걸이·속옷 끈을 옷 모델이 아니라 피부 텍스처에 그려 둔다.
// 그래서 옷 메시를 숨겨도 그림은 그대로 남았다 → 그 자리에 새 옷을 입으면 해당 부위의 그림을 살색으로 덮는다.
// 몸통(가슴~골반)의 안쪽 옷 그림은 항상 남겨 둔다: 새 옷이 덮는 곳이고, 맨몸이 보일 일이 없게 하려는 것이다.
import * as THREE from 'three';
const S = 1024;
let BASE = null; const ALL = new Set();
// skin-base.jpg: 손·발·다리의 은은한 음영(아래팔 살색 = 흰색). 없으면 민무늬 살색으로 칠한다
export function setSkinBase(img) { BASE = img }
export function loadSkinBase(url) { return new Promise((ok, no) => { const i = new Image(); i.onload = () => { BASE = i; for (const r of ALL) { const p = r.deref(); if (p) p.refresh(); else ALL.delete(r) } ok(i) }; i.onerror = () => no(new Error('skin-base.jpg')); i.src = url }) }

const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c };
const med = a => { a.sort((x, y) => x - y); return a[a.length >> 1] };
export class SkinPaint {
  constructor(W) {
    this.W = W; this.key = ''; this.mats = [];
    for (const m of W.skins) for (const t of [].concat(m.material)) if (/Body_\d+_SKIN/i.test(t.name) && t.map && t.map.image && !this.mats.includes(t)) this.mats.push(t);
    this.ok = this.mats.length > 0; if (!this.ok) return;
    ALL.add(new WeakRef(this));
    this.t0 = this.mats[0].map; this.n0 = this.mats[0].normalMap || null;
  }
  // 삼각형을 부위별로 나눠 UV 위에 흰색으로 칠한 가림판을 만든다 (한 번만)
  prep() {
    if (this.M) return; const W = this.W, V = new THREE.Vector3(), im = this.t0.image, B = W.B;
    const kinds = ['leg', 'ankle', 'foot', 'arm', 'hand', 'neck'], M = this.M = {}, X = {}; for (const k of kinds) { M[k] = cv(S); const x = X[k] = M[k].getContext('2d', { willReadFrequently: true }); x.fillStyle = x.strokeStyle = '#fff'; x.lineWidth = 5; x.lineJoin = 'round' }
    const fore = [];
    for (const m of W.skins) { const g = m.geometry, P = g.attributes.position, U = g.attributes.uv, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, O = W._idx && W._idx.get(m), I = O ? O.a : g.index.array, bn = m.skeleton.bones, n = P.count, y = new Float32Array(n), b = new Array(n);
      for (let i = 0; i < n; i++) { y[i] = V.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).y; let bi = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; bi = si.getComponent(i, k) } } b[i] = W.up(bn[bi]) }
      const kind = i => B.foot.has(b[i]) ? 'foot' : B.lowerLeg.has(b[i]) || B.upperLeg.has(b[i]) ? 'leg' : B.hand.has(b[i]) ? 'hand' : B.upperArm.has(b[i]) || B.lowerArm.has(b[i]) ? 'arm' : (B.neck.has(b[i]) || B.torso.has(b[i]) || B.shoulder.has(b[i])) && y[i] > W.neckY - .07 ? 'neck' : B.shoulder.has(b[i]) ? 'arm' : null;
      for (let t = 0; t < I.length; t += 3) { const q = [I[t], I[t + 1], I[t + 2]], ks = q.map(kind); let k = ks[0] && ks[0] === ks[1] ? ks[0] : ks[2] && (ks[2] === ks[0] || ks[2] === ks[1]) ? ks[2] : ks.find(v => v); if (!k) continue;
        const u = q.map(i => [U.getX(i), U.getY(i)]), cu = (u[0][0] + u[1][0] + u[2][0]) / 3, cw = (u[0][1] + u[1][1] + u[2][1]) / 3;
        // 목덜미에 그려진 머리카락은 남긴다
        if (k === 'neck' && cw < .0875 && (cu > .23 && cu < .3 || cu > .7 && cu < .77)) continue;
        if (k === 'leg' && Math.min(y[q[0]], y[q[1]], y[q[2]]) < W.Y.ankle + .075) k = 'ankle';
        if (k === 'arm' && B.lowerArm.has(b[q[0]])) fore.push([cu, cw]);
        const x = X[k]; x.beginPath(); u.forEach((p, j) => j ? x.lineTo(p[0] * S, p[1] * S) : x.moveTo(p[0] * S, p[1] * S)); x.closePath(); x.fill(); x.stroke() } }
    // 살색 = 아래팔 그림의 가운뎃값
    const c = cv(S), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, S, S); this.D = x.getImageData(0, 0, S, S).data; const D = this.D, R = [[], [], []];
    for (const [u, v] of fore) { const i = (Math.min(S - 1, Math.floor(v * S)) * S + Math.min(S - 1, Math.floor(u * S))) * 4; if (D[i + 3] > 200) for (let k = 0; k < 3; k++) R[k].push(D[i + k]) }
    this.skin = R[0].length ? R.map(med) : [250, 226, 208];
    // 그림인지 살인지: 살색에서 많이 벗어난 점 (검은 끈·흰 글씨·분홍 별·목걸이)
    const sk = this.skin; this.isPaint = i => { if (D[i + 3] < 128) return false; for (let k = 0; k < 3; k++) { const r = (D[i + k] + 6) / (sk[k] + 6); if (r < .66 || r > 1.34) return true } return false };
    const share = k => { const m = X[k].getImageData(0, 0, S, S).data; let n = 0, p = 0; for (let i = 0; i < m.length; i += 16) if (m[i + 3] > 128) { n++; if (this.isPaint(i)) p++ } return n ? p / n : 0 };
    this.share = {}; for (const k of kinds) this.share[k] = share(k);
    // 팔·목은 그려진 부분만(조금 넓혀서) 지우고, 다리·발·손은 통째로 갈아 끼운다(반투명 스타킹 무늬가 살색과 섞여 있어서)
    for (const k of ['arm', 'neck']) { const m = X[k].getImageData(0, 0, S, S), d = m.data, A = new Uint8Array(S * S), Q = new Uint8Array(S * S), r = 7; for (let i = 0; i < S * S; i++) if (d[i * 4 + 3] > 128 && this.isPaint(i * 4)) A[i] = 1;
      for (let y = 0; y < S; y++) { let last = -99; for (let q = 0; q < S; q++) { if (A[y * S + q]) last = q; if (q - last <= r) Q[y * S + q] = 1 } last = 9999; for (let q = S - 1; q >= 0; q--) { if (A[y * S + q]) last = q; if (last - q <= r) Q[y * S + q] = 1 } }
      A.fill(0); for (let q = 0; q < S; q++) { let last = -99; for (let y = 0; y < S; y++) { if (Q[y * S + q]) last = y; if (y - last <= r) A[y * S + q] = 1 } last = 9999; for (let y = S - 1; y >= 0; y--) { if (Q[y * S + q]) last = y; if (last - y <= r) A[y * S + q] = 1 } }
      for (let i = 0; i < S * S; i++) d[i * 4 + 3] = A[i] && d[i * 4 + 3] > 128 ? 255 : 0; X[k].putImageData(m, 0, 0) }
    this.tights = this.share.leg > .5 && this.share.foot > .5; this.D = null;
    if (BASE) { const b = this.base = cv(S), q = b.getContext('2d'); q.fillStyle = `rgb(${this.skin.join()})`; q.fillRect(0, 0, S, S); q.globalCompositeOperation = 'multiply'; q.drawImage(BASE, 0, 0, S, S) }
  }
  // 음영 그림이 늦게 도착하면 다시 칠한다
  refresh() { if (!this.key) return; this.key = '-'; this.M = null; this.update() }
  // 가림판(1024px 6장)은 옷을 다 고른 뒤에는 필요 없으니 4초 뒤 비운다: 화면에 동료가 여러 명일 때 메모리를 아끼려고
  rest() { clearTimeout(this.tmr); this.tmr = setTimeout(() => { this.M = this.base = this.tm = null }, 4000) }
  // 지금 입은 옷(W.on)에 맞춰 지울 부위를 정한다
  update() {
    if (!this.ok) return; const on = this.W.on, any = on.top || on.bottom || on.shoes || on.gloves; if (!any && !this.key) return;
    let ks = []; if (any) { this.prep(); const g = on.gloves && on.gloves.id;
      if (on.top) ks.push('arm', 'neck', 'hand'); if (g === 'gloves' && !on.top) ks.push('hand');
      const legs = on.bottom || g === 'tights' || g === 'socks'; if (legs) ks.push('leg'); if (this.tights ? legs : on.shoes || legs && g) ks.push('ankle', 'foot');
      ks = ks.filter(k => this.share[k] > .004) }
    this.rest(); const key = ks.join(); if (key === this.key) return; this.key = key;
    if (!key) { this.use(this.t0, this.n0); return }
    const im = this.t0.image, w = im.width || 2048;
    if (!this.cc) { this.cc = cv(w); this.t1 = this.like(this.t0, this.cc); if (this.n0) { this.nc = cv(S); this.n1 = this.like(this.n0, this.nc) } }
    this.tm ||= cv(S); const mk = this.tm.getContext('2d'); mk.globalCompositeOperation = 'source-over'; mk.clearRect(0, 0, S, S); for (const k of ks) mk.drawImage(this.M[k], 0, 0);
    // 가림판 모양대로 살색 층을 오려 원래 그림 위에 덮는다
    if (this.n0) { const x = this.nc.getContext('2d'), f = cv(S), y = f.getContext('2d'); y.drawImage(this.tm, 0, 0); y.globalCompositeOperation = 'source-in'; y.fillStyle = 'rgb(128,128,255)'; y.fillRect(0, 0, S, S); x.globalCompositeOperation = 'source-over'; x.drawImage(this.n0.image, 0, 0, S, S); x.drawImage(f, 0, 0); this.n1.needsUpdate = true }
    mk.globalCompositeOperation = 'source-in'; if (this.base) mk.drawImage(this.base, 0, 0); else { mk.fillStyle = `rgb(${this.skin.join()})`; mk.fillRect(0, 0, S, S) }
    const x = this.cc.getContext('2d'); x.clearRect(0, 0, w, w); x.drawImage(im, 0, 0, w, w); x.imageSmoothingQuality = 'high'; x.drawImage(this.tm, 0, 0, w, w); this.t1.needsUpdate = true; this.use(this.t1, this.n1 || null);
  }
  like(t, c) { const n = new THREE.CanvasTexture(c); for (const k of ['wrapS', 'wrapT', 'magFilter', 'minFilter', 'anisotropy', 'flipY', 'colorSpace', 'channel', 'generateMipmaps']) n[k] = t[k]; n.offset.copy(t.offset); n.repeat.copy(t.repeat); return n }
  use(t, n) { for (const m of this.mats) { m.map = t; if (m.shadeMultiplyTexture !== undefined) m.shadeMultiplyTexture = t; if (this.n0) m.normalMap = n } }
}
