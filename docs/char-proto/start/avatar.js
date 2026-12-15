// 영업 길드 · VRoid 아바타 한 명을 다루는 클래스 (자세·표정·시선·동작·옷장·소품)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { Dresser, SLOTS } from './dress.js';
import { Wardrobe, Painter, WEAR } from './wardrobe.js';

const loader = new GLTFLoader(); loader.register(p => new VRMLoaderPlugin(p));
const cache = new Map();
const FING = ['Thumb', 'Index', 'Middle', 'Ring', 'Little'];

export class Avatar {
  static async load(url) {
    // 같은 파일은 한 번만 내려받고, 쓸 때마다 새로 해석한다
    let buf = cache.get(url);
    if (!buf) { buf = fetch(url).then(r => { if (!r.ok) throw new Error('load ' + r.status); return r.arrayBuffer() }); cache.set(url, buf) }
    const gltf = await loader.parseAsync((await buf).slice(0), '');
    const v = gltf.userData.vrm; VRMUtils.removeUnnecessaryVertices(gltf.scene); VRMUtils.rotateVRM0(v);
    return new Avatar(v);
  }
  static async fromBuffer(buf) {
    const gltf = await loader.parseAsync(buf.slice(0), '');
    const v = gltf.userData.vrm; VRMUtils.removeUnnecessaryVertices(gltf.scene); VRMUtils.rotateVRM0(v);
    return new Avatar(v);
  }
  static prefetch(url) { if (!cache.has(url)) cache.set(url, fetch(url).then(r => r.arrayBuffer())) }
  constructor(v) {
    this.vrm = v; this.v0 = v.meta && v.meta.metaVersion === '0'; this.scene = new THREE.Group(); this.scene.add(v.scene); // 바깥 그룹으로만 옮기고 돌린다 (VRM0은 안쪽이 180° 돌아가 있음)
    v.scene.traverse(o => { o.frustumCulled = false });
    v.scene.updateMatrixWorld(true);
    this.ward = new Wardrobe(v); this.paint = new Painter(v.scene);
    this.lookT = new THREE.Object3D(); if (v.lookAt) v.lookAt.target = this.lookT;
    this.act = null; this.actT = 0; this.expr = 'neutral'; this.t = Math.random() * 10; this.blinkT = 1 + Math.random() * 2; this.glance = 0; this.glanceT = 2; this.look = {};
    this.pose(0); v.update(0); v.scene.updateMatrixWorld(true);
    const hb = n => v.humanoid.getRawBoneNode(n);
    this.dresser = new Dresser(v.scene, { head: hb('head'), neck: hb('neck'), torso: [hb('spine'), hb('chest'), hb('upperChest')], hand: hb('rightHand'), eyes: [hb('leftEye'), hb('rightEye')].filter(Boolean), flip: this.v0, headSet: [hb('head'), hb('leftEye'), hb('rightEye'), hb('jaw')] }, { hatS: 1.18, hatY: .08 });
    this.head = hb('head');
    this.headY = hb('head').getWorldPosition(new THREE.Vector3()).y;
  }
  setExpr(e) { this.expr = e; const em = this.vrm.expressionManager; if (!em) return; for (const k of ['happy', 'relaxed', 'surprised', 'sad', 'angry']) em.setValue(k, k === e ? 1 : 0) }
  play(a, then) { this.act = a; this.actT = 0; this.then = then; if (a === 'win') { this.expr0 = this.expr; this.setExpr('happy') } }
  // 옷을 몸에 맞출 때는 원점·정면 상태여야 하므로 잠시 위치를 되돌린다
  rest(fn) { const s = this.scene, p = s.position.clone(), r = s.rotation.y, vis = s.visible; s.position.set(0, 0, 0); s.rotation.y = 0; s.updateMatrixWorld(true); try { fn() } finally { s.position.copy(p); s.rotation.y = r; s.visible = vis; s.updateMatrixWorld(true) } }
  wear(slot, id, c, c2, pat) { this.rest(() => this.ward.set(slot, id, c, c2, pat)) }
  acc(slot, id, c) { this.rest(() => this.dresser.set(slot, id, c)) }
  headPos(v = new THREE.Vector3()) { return this.head.getWorldPosition(v) }
  // 전체 꾸미기 상태 적용/읽기
  apply(st = {}) { this.rest(() => this.apply0(st)) }
  apply0(st) {
    for (const k in WEAR) { const w = (st.wear || {})[k]; this.ward.set(k, w ? w[0] : null, w && w[1], w && w[2], w && w[3]) }
    for (const s of SLOTS) { const a = (st.acc || {})[s.k]; this.dresser.set(s.k, a ? a[0] : null, a && a[1]) }
    for (const k of ['skin', 'HAIR', 'EyeIris', 'Tops', 'Bottoms', 'Shoes']) this.setLook(k, (st.look || {})[k] || null);
  }
  state() { return { wear: this.ward.state(), acc: this.dresser.state(), look: { ...this.look } } }
  setLook(k, v) { if (v) this.look[k] = v; else delete this.look[k]; if (k === 'skin') this.paint.skinTone(v); else this.paint.paint(k, v) }
  pose(dt) {
    const S = this.v0 ? -1 : 1, H = this.vrm.humanoid, B = n => H.getNormalizedBoneNode(n);
    const set = (n, x = 0, y = 0, z = 0) => { const b = B(n); if (b) b.rotation.set(x * S, y, z * S) };
    const t = this.t, br = Math.sin(t * 1.6) * .5 + .5, sway = Math.sin(t * .55);
    let lU = -1.36, rU = 1.36, lL = 0, rL = 0, lF = .18, rF = -.18, armX = .06, sp = .015 * br, hd = Math.sin(t * .7) * .05, hx = Math.sin(t * .9) * .025 + .03, hip = 0, lLeg = 0, rLeg = 0, lKnee = 0, rKnee = 0, bow = 0, hipZ = sway * .025, curl = .25, rHandZ = 0, tilt = 0, turn = 0;
    if (this.act) {
      this.actT += dt; const k = this.actT, a = this.act; let done = false;
      if (a === 'wave') { rU = -1.15; rL = -.9 + Math.sin(k * 10) * .35; rHandZ = .2; tilt = .08; done = k > 2 }
      else if (a === 'jump') { const j = Math.max(0, Math.sin(Math.min(1, k / .7) * Math.PI)); hip = j * .33; lU = -.4; rU = .4; lKnee = rKnee = j * .6; lLeg = rLeg = -j * .3; done = k > .8 }
      else if (a === 'win') { lU = .95 - Math.sin(k * 8) * .1; rU = -.95 + Math.sin(k * 8) * .1; hip = Math.abs(Math.sin(k * 6)) * .06; curl = .9; if (k > 2.4) { done = true; this.setExpr(this.expr0 || 'neutral') } }
      else if (a === 'walk') { const w = Math.sin(k * 6); lLeg = w * .45; rLeg = -w * .45; lKnee = Math.max(0, -w) * .55; rKnee = Math.max(0, w) * .55; armX = w * .35; hip = Math.abs(Math.cos(k * 6)) * .025; hipZ = 0; done = k > 3 }
      else if (a === 'bow') { bow = Math.sin(Math.min(1, k / 1.6) * Math.PI) * .55; lF = rF = .5; done = k > 1.7 }
      else if (a === 'think') { rU = 1.05; rL = -2.0; rF = 0; tilt = .12; hd = .15; done = k > 2.4 }
      else if (a === 'nod') { hx += Math.sin(k * 9) * .12; done = k > 1.2 }
      else if (a === 'shake') { hd = Math.sin(k * 10) * .25; done = k > 1.2 }
      else if (a === 'point') { rU = -.1; rL = -.3; rF = 0; curl = .6; done = k > 2 }
      else if (a === 'sit') { lLeg = rLeg = -1.4; lKnee = rKnee = 1.4; hip = -.45; done = false }
      if (done) { this.act = null; const f = this.then; this.then = null; f && f() }
    }
    set('hips', 0, turn, hipZ * .5);
    set('leftUpperArm', armX, 0, lU); set('rightUpperArm', -armX, 0, rU);
    set('leftLowerArm', 0, lL - lF, 0); set('rightLowerArm', 0, rL - rF, 0); set('rightHand', 0, 0, rHandZ);
    set('spine', bow * .5 + sp * .05, 0, -hipZ * .6); set('chest', bow * .5 - sp * .05, 0, 0); set('upperChest', -sp * .04, 0, 0);
    set('neck', hx, 0, 0); set('head', hx * .5, hd, hd * .3 + tilt);
    set('leftUpperLeg', lLeg, 0, -hipZ * .3); set('rightUpperLeg', rLeg, 0, -hipZ * .3); set('leftLowerLeg', lKnee, 0, 0); set('rightLowerLeg', rKnee, 0, 0);
    set('leftFoot', -lKnee * .3, 0, 0); set('rightFoot', -rKnee * .3, 0, 0);
    for (const side of ['left', 'right']) { const sg = side === 'left' ? 1 : -1; for (const f of FING) for (const [s, m] of [['Proximal', 1], ['Intermediate', 1.1], ['Distal', .8]]) { const n = side + f + s; if (f === 'Thumb') set(n, 0, sg * curl * .4 * m, 0); else set(n, 0, 0, sg * curl * m * (f === 'Index' ? .8 : 1)) } }
    const h = B('hips'); if (h) h.position.y = (h.userData.y0 ??= h.position.y) + hip;
  }
  update(dt, cam) {
    this.t += dt; this.pose(dt);
    this.glanceT -= dt; if (this.glanceT < 0) { this.glance = this.glance ? 0 : 1; this.glanceT = this.glance ? .7 + Math.random() * .6 : 2.5 + Math.random() * 3; this.off = new THREE.Vector3((Math.random() - .5) * .5, (Math.random() - .3) * .25, 0) }
    if (this.lookAt) this.lookT.position.copy(this.lookAt); else if (cam) this.lookT.position.copy(cam.position); if (this.glance && this.off) this.lookT.position.add(this.off);
    this.lookT.updateMatrixWorld();
    this.blinkT -= dt; const bl = this.blinkT < 0 ? Math.sin(Math.min(1, -this.blinkT / .15) * Math.PI) : 0; if (this.blinkT < -.15) this.blinkT = 2 + Math.random() * 3.5;
    const em = this.vrm.expressionManager; if (em) { em.setValue('blink', this.expr === 'happy' ? 0 : bl); if (this.expr === 'neutral') em.setValue('relaxed', .18) }
    this.vrm.update(dt); this.dresser.tick(dt);
  }
  dispose() { this.scene.removeFromParent(); VRMUtils.deepDispose(this.vrm.scene) }
}
