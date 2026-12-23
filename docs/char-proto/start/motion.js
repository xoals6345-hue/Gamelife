// 영업 길드 · 사람 모션캡처 동작(CC0, Quaternius Universal Animation Library)을 VRM 정규화 뼈에 입히는 도구
// motion.json: 뼈마다 'T자세 대비 지역 회전'(정면 +Z, 왼쪽 +X 기준)을 프레임별로 담았다. VRM0은 x,z 부호를 뒤집어 쓴다.
import * as THREE from 'three';

const dec = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Int16Array(u.buffer) };

export class Motion {
  static async load(url) { const j = await (await fetch(url)).json(); return new Motion(j) }
  constructor(j) {
    this.fps = j.fps; this.bones = j.bones; this.parents = j.parents; this.clips = {};
    for (const k in j.clips) { const c = j.clips[k]; this.clips[k] = { ...c, q: dec(c.q), hip: dec(c.hip) } }
    this.nb = this.bones.length;
  }
  has(k) { return !!this.clips[k] }
  // 시간 t(초)의 자세를 out에 채운다: out.q[i] = 뼈 i의 지역 회전(Quaternion), out.hip = 엉덩이 이동(다리 길이 단위)
  sample(k, t, out) {
    const c = this.clips[k]; if (!c) return null;
    const n = c.n, nb = this.nb; let f = t * this.fps;
    if (c.loop) { f %= n; if (f < 0) f += n } else f = Math.max(0, Math.min(n - 1, f));
    const f0 = Math.floor(f), f1 = c.loop ? (f0 + 1) % n : Math.min(n - 1, f0 + 1), a = f - f0;
    out.q ??= this.bones.map(() => new THREE.Quaternion()); out.hip ??= new THREE.Vector3();
    const Q = c.q, s = 1 / 32767;
    for (let i = 0; i < nb; i++) {
      const o0 = (f0 * nb + i) * 4, o1 = (f1 * nb + i) * 4;
      let x1 = Q[o1], y1 = Q[o1 + 1], z1 = Q[o1 + 2], w1 = Q[o1 + 3];
      if (Q[o0] * x1 + Q[o0 + 1] * y1 + Q[o0 + 2] * z1 + Q[o0 + 3] * w1 < 0) { x1 = -x1; y1 = -y1; z1 = -z1; w1 = -w1 }
      out.q[i].set((Q[o0] + (x1 - Q[o0]) * a) * s, (Q[o0 + 1] + (y1 - Q[o0 + 1]) * a) * s, (Q[o0 + 2] + (z1 - Q[o0 + 2]) * a) * s, (Q[o0 + 3] + (w1 - Q[o0 + 3]) * a) * s).normalize();
    }
    const H = c.hip, h = 1 / 16383, p0 = f0 * 3, p1 = f1 * 3;
    out.hip.set((H[p0] + (H[p1] - H[p0]) * a) * h, (H[p0 + 1] + (H[p1 + 1] - H[p0 + 1]) * a) * h, (H[p0 + 2] + (H[p1 + 2] - H[p0 + 2]) * a) * h);
    return out;
  }
}

// GNM 방식 꼬임 나누기(swing-twist): 손목의 비틀림(아래팔 축 둘레 회전)을 손목 한 곳이 다 받으면 사탕 껍질처럼 비틀려 가늘어진다.
// GNM Body는 아래팔에 보조 뼈(0.25·0.5·0.75)를 두어 꼬임을 나눠 받는다. VRM에는 보조 뼈가 없으므로 아래팔 뼈가 몫(fr)을 넘겨받는다.
// 두 회전이 같은 축이라 곱하면 손의 최종 방향은 그대로다: lower·T(fr·θ) · T(−fr·θ)·hand = lower·hand
const _t = new THREE.Quaternion(), _ax = new THREE.Vector3();
export function shareTwist(lower, hand, axis, fr) {
  if (!lower || !hand) return;
  const q = hand.quaternion, d = q.x * axis.x + q.y * axis.y + q.z * axis.z, th = 2 * Math.atan2(d, q.w);
  if (!isFinite(th) || Math.abs(th) < 1e-4) return;
  _t.setFromAxisAngle(axis, th * fr); lower.quaternion.multiply(_t);
  _t.setFromAxisAngle(axis, -th * fr); q.premultiply(_t);
}
