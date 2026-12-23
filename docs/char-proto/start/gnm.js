// 영업 길드 · GNM 실측 마네킹 (GNM Body v4, Google, Apache-2.0)
// gnm_body.glb: 실제 사람 3D 스캔 통계로 만든 평균 몸(피부만) + 뼈 64개 + GNM 꼬임 보조뼈 28개 + 체형 모프 7종.
// - 같은 모션캡처(motion.js)로 움직인다: 뼈 이름을 VRM 휴머노이드 이름에 맞춰 둠(extras.gnm.humanoid)
// - GNM 방식 꼬임(swing-twist): 위팔·허벅지는 자기 꼬임을 뿌리에서 0 → 0.25 → 0.5 → 0.75로, 아래팔·정강이는 손·발의 꼬임을 같은 비율로 나눠 받는다
// - 체형: 꾸미기 슬라이더(키·팔/다리 길이·어깨·골반·몸통)와 성별을 모프 + 관절 위치로 반영
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const _q = new THREE.Quaternion(), _t = new THREE.Quaternion(), _v = new THREE.Vector3();

export class GnmBody {
  static async load(url) { const g = await new GLTFLoader().loadAsync(url); return new GnmBody(g) }
  constructor(gltf) {
    this.scene = new THREE.Group(); const root = gltf.scene; this.scene.add(root);
    const ex = (gltf.parser.json.scenes[0].extras || {}).gnm; this.ex = ex;
    root.traverse(o => { if (o.isSkinnedMesh) this.mesh = o; o.frustumCulled = false });
    const m = this.mesh;
    // 재질: 게임 그림체(툰)에 맞춘 밝은 점토색 + 테두리선 대신 은은한 림
    const grad = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 235, 235, 235, 255, 255, 255, 255, 255]), 4, 1); grad.magFilter = grad.minFilter = THREE.NearestFilter; grad.needsUpdate = true;
    m.material = new THREE.MeshToonMaterial({ color: '#cfd8e6', gradientMap: grad });
    m.castShadow = true;
    this.bone = {}; for (const b of m.skeleton.bones) this.bone[b.name] = b;
    this.hb = {}; for (const g in ex.humanoid) if (this.bone[g]) this.hb[ex.humanoid[g]] = this.bone[g];
    // 휴식 위치(관절)와 모프별 관절 이동량
    this.rest = {}; for (const b of m.skeleton.bones) this.rest[b.name] = b.position.clone();
    this.mi = {}; (ex.morphs || []).forEach((d, i) => this.mi[d.name] = i);
    this.tw = (ex.twist || []).map(t => ({ ...t, b: this.bone[t.bone], c: this.bone[t.ctrl], d: this.bone[t.driver], ax: new THREE.Vector3(...t.axis) }));
    this.legL0 = ex.measure.leg; this.w = {}; this.t = 0; this.hip0 = this.hb.hips.position.clone();
  }
  // 체형: w = { tall, armL, legL, sh, hip, fem, build } (모프 단위). 관절도 같은 비율로 옮기고, 휴식 자세에서 바인드 행렬을 다시 잰다
  setMorph(w) {
    const key = JSON.stringify(w); if (key === this._wk) return; this._wk = key;
    const m = this.mesh, ex = this.ex; this.w = { ...w };
    // 바인드 행렬은 마네킹 자신의 좌표계에서 재야 한다(바깥 그룹이 돌아가 있으면 회전이 두 번 들어가 몸이 찢어짐)
    const S = this.scene, sp = S.position.clone(), sq = S.quaternion.clone(), ss = S.scale.clone(); S.position.set(0, 0, 0); S.quaternion.identity(); S.scale.set(1, 1, 1);
    for (const k in this.mi) m.morphTargetInfluences[this.mi[k]] = w[k] || 0;
    const sk = m.skeleton, saved = sk.bones.map(b => b.quaternion.clone());
    for (const b of sk.bones) { b.position.copy(this.rest[b.name]); b.quaternion.identity() }
    // 모프의 관절 이동(세계 좌표 변화) → 부모 기준 이동으로 바꿔 더한다(휴식 자세는 회전이 0이라 그대로 빼면 된다)
    const dW = {}; for (const d of ex.morphs) { const s = w[d.name] || 0; if (!s) continue; for (const j in d.joints) { const a = dW[j] ??= [0, 0, 0], v = d.joints[j]; a[0] += v[0] * s; a[1] += v[1] * s; a[2] += v[2] * s } }
    for (const b of sk.bones) { const me = dW[b.name] || dW[(this.tw.find(t => t.bone === b.name) || {}).ctrl] || [0, 0, 0], pn = b.parent && b.parent.isBone ? b.parent.name : null, pa = pn ? (dW[pn] || dW[(this.tw.find(t => t.bone === pn) || {}).ctrl] || [0, 0, 0]) : [0, 0, 0]; b.position.x += me[0] - pa[0]; b.position.y += me[1] - pa[1]; b.position.z += me[2] - pa[2] }
    this.scene.updateMatrixWorld(true); sk.calculateInverses();
    this.hip0 = this.hb.hips.position.clone(); sk.bones.forEach((b, i) => b.quaternion.copy(saved[i])); S.position.copy(sp); S.quaternion.copy(sq); S.scale.copy(ss); S.updateMatrixWorld(true);
    const dl = this.ex.morphs.reduce((s, d) => s + (w[d.name] || 0) * (d.rel.leg || 0), 0); this.legL = this.legL0 * (1 + dl);
  }
  // 게임 체형 값(avatar.js bodyScale 결과 + 키 cm + 성별)을 GNM 모프로 바꾼다
  setBody(g, B, ht) {
    const M = this.ex.morphs, rel = n => (M.find(d => d.name === n) || { rel: {} }).rel;
    const tall = ((ht || (g === 'm' ? 176 : 162)) - this.ex.stature * 100) / 10;
    this.setMorph({ tall, fem: g === 'm' ? -1.6 : 2.2, armL: ((B.armL || 1) - 1) / rel('armL').arm, legL: ((B.legL || 1) - 1) / rel('legL').leg,
      sh: ((B.sh || 1) - 1) / rel('sh').sh * .6, hip: ((B.hip || 1) - 1) / rel('hip').hip * .6, build: ((B.tr || 1) - 1) * 6 + ((B.arm || 1) - 1) * 2 + ((B.leg || 1) - 1) * 2 });
  }
  // 모션캡처 한 프레임(motion.js sample 결과)을 입힌다. 엉덩이 이동은 이 몸의 다리 길이로
  applyMotion(M, A) {
    if (!A) return;
    M.bones.forEach((n, i) => { const b = this.hb[n]; if (b) b.quaternion.copy(A.q[i]) });
    const h = this.hb.hips, L = this.legL || this.legL0; h.position.set(this.hip0.x + A.hip.x * L, this.hip0.y + A.hip.y * L, this.hip0.z + A.hip.z * L);
    this.twist();
  }
  // GNM swing-twist: 보조뼈 회전 = 뼈 축 둘레로 (frac-1)·θ(자기 꼬임) 또는 frac·θ(아래 관절의 꼬임)
  twist() {
    for (const t of this.tw) {
      const q = t.d.quaternion, d = q.x * t.ax.x + q.y * t.ax.y + q.z * t.ax.z, th = 2 * Math.atan2(d, q.w);
      const a = t.driver === t.ctrl ? (t.frac - 1) * th : t.frac * th;
      t.b.quaternion.setFromAxisAngle(t.ax, isFinite(a) ? a : 0);
    }
  }
  // 키(m), 다리 길이 등 지금 체형의 실측값
  measure() {
    const W = this.w, r = k => this.ex.morphs.reduce((s, d) => s + (W[d.name] || 0) * (d.rel[k] || 0), 0), m0 = this.ex.measure;
    return { H: this.ex.stature + (W.tall || 0) * .1, leg: m0.leg * (1 + r('leg')), arm: m0.arm * (1 + r('arm')), sh: m0.sh * (1 + r('sh')), hip: m0.hip * (1 + r('hip')) };
  }
}
