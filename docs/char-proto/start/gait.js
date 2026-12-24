// 영업 길드 · 걷기: 사람 보행의 평균 관절 각도(정상 보행 자료의 일반적인 곡선)를 바탕으로 한 주기를 미리 계산해 둔다
// 위상 p: 0 = 뒤꿈치 착지, 0~0.62 디딤(뒤꿈치 → 발바닥 → 발끝 순서로 구름), 0.62~1 들림. 디딤발은 땅에 '일정한 속도'로 붙어 있으므로 그 속도로 앞으로 가면 미끄러지지 않는다.
const D2R = Math.PI / 180, STANCE = .62, N = 96;
const sst = x => (x = x < 0 ? 0 : x > 1 ? 1 : x) * x * (3 - 2 * x);
// 주기 곡선: [위상, 각도(도)] 점을 부드럽게 잇는다(주기적 3차 에르미트)
function curve(P) { const n = P.length, x = i => P[((i % n) + n) % n][0] + Math.floor(i / n), y = i => P[((i % n) + n) % n][1], m = i => (y(i + 1) - y(i - 1)) / (x(i + 1) - x(i - 1));
  return p => { p -= Math.floor(p); let i = -1; while (i + 1 < n && P[i + 1][0] <= p) i++; const x0 = x(i), h = x(i + 1) - x0, t = (p - x0) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * y(i) + (t3 - 2 * t2 + t) * h * m(i) + (-2 * t3 + 3 * t2) * y(i + 1) + (t3 - t2) * h * m(i + 1) } }
// 엉덩관절 각은 골반 기준 → 골반이 앞으로 기운 만큼(약 10°)을 빼면 허벅지가 수직과 이루는 각
const HIP = curve([[0, 29], [.08, 26], [.2, 15], [.3, 5], [.4, -4], [.5, -10], [.56, -8], [.62, 0], [.7, 15], [.78, 26], [.86, 31], [.93, 30.5]]);
const KNEE = curve([[0, 4], [.06, 11], [.13, 16], [.21, 13], [.31, 7], [.41, 5], [.5, 11], [.56, 23], [.62, 40], [.68, 54], [.73, 59], [.8, 48], [.87, 26], [.94, 7], [.975, 3]]);
// 발바닥과 땅 사이 각(+ = 발끝이 들림)
const PITCH = curve([[0, 19], [.035, 10], [.075, 0], [.12, 0], [.24, 0], [.35, 0], [.41, -3], [.47, -12], [.53, -28], [.58, -45], [.63, -57], [.68, -54], [.74, -37], [.8, -18], [.86, -2], [.92, 11], [.97, 19]]);

/* G: { a 허벅지, b 정강이, fz 발목→발볼 앞 거리, fy 발목 높이, kn 디딤 무릎 굽힘 배율 }, amp: 보폭 배율(1 = 보통 걸음)
   돌려주는 값: 위상별 발목 자리 z(엉덩관절 기준 앞), lift(발바닥이 평평할 때보다 들린 높이), ab(발 각도, + = 발끝이 내려감), hip(엉덩이 높이 - 선 키), stride(한 주기에 가는 거리) */
export function makeGait(G, amp) {
  const L = G.a + G.b, fz = G.fz, fy = G.fy, hb = Math.min(.05, fz * .42), stride = (G.sc ?? 1.5) * L * amp, X0 = stride * .215, kq = .35 + .65 * amp, pq = .3 + .7 * amp;
  const pit = p => PITCH(p) * D2R * pq, hipA = p => (HIP(p) - 10) * D2R * amp, kn = G.kn ?? 1, kneeA = p => KNEE(p) * D2R * (p > .5 && p < .95 ? kq : .5 + .5 * amp) * (p < .5 ? kn + (1 - kn) * sst((p - .36) / .14) : 1);
  // 디딤발: 땅에 붙은 채 뒤로. 발끝이 들려 있으면 뒤꿈치를, 뒤꿈치가 들려 있으면 발볼을 축으로 구른다
  const plant = p => { const th = pit(p), z0 = X0 - stride * p; if (th >= 0) return [z0 - hb + hb * Math.cos(th) - fy * Math.sin(th), hb * Math.sin(th) + fy * Math.cos(th) - fy]; const q = -th; return [z0 + fz - (fz * Math.cos(q) - fy * Math.sin(q)), fz * Math.sin(q) + fy * Math.cos(q) - fy] };
  // 엉덩이 높이: 디딤 다리의 무릎 각이 정한 다리 길이만큼. 두 발이 땅에 있을 땐 둘 중 낮은 쪽을 따른다(뒷발은 떼는 순간까지 서서히 영향이 사라진다)
  const need = p => { const [z, l] = plant(p), k = kneeA(p), D = Math.sqrt(G.a * G.a + G.b * G.b + 2 * G.a * G.b * Math.cos(k)); return Math.sqrt(Math.max(.01, D * D - z * z)) + l }, reach = p => { const [z, l] = plant(p); return Math.sqrt(Math.max(.01, L * L * .9985 - z * z)) + l };
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25 };
  const h0 = []; for (let i = 0; i < N; i++) { const p = i / N % .5, q = p + .5; h0.push(q <= STANCE ? Math.min(reach(p), reach(q) + L * .1 * sst(p / (STANCE - .5)), smin(need(p), need(q) + L * .1 * sst(p / (STANCE - .5)), L * .02)) : need(p)) }
  // 매끈하게(걸음 주기의 3배음까지만) → 덜컥거림이 없다
  const hip = new Float64Array(N); for (let k = 0; k <= 6; k += 2) { let c = 0, s = 0; for (let i = 0; i < N; i++) { const w = 2 * Math.PI * k * i / N; c += h0[i] * Math.cos(w); s += h0[i] * Math.sin(w) } const m = (k ? 2 : 1) / N; for (let i = 0; i < N; i++) { const w = 2 * Math.PI * k * i / N; hip[i] += m * (c * Math.cos(w) + s * Math.sin(w)) } }
  let over = 0; for (let i = 0; i < N; i++) { const p = i / N; if (p <= STANCE) over = Math.max(over, hip[i] - reach(p)) } for (let i = 0; i < N; i++) hip[i] -= over;
  const hipAt = p => { p = (p - Math.floor(p)) * N; const i = Math.floor(p), f = p - i; return hip[i % N] * (1 - f) + hip[(i + 1) % N] * f };
  const fk = p => { const h = hipA(p), k = kneeA(p); return [G.a * Math.sin(h) + G.b * Math.sin(h - k), hipAt(p) - (G.a * Math.cos(h) + G.b * Math.cos(h - k))] };
  // 들림: 관절 각으로 그린 발목 길을 양 끝(발끝 떼기·뒤꿈치 착지)에 맞춰 이어 붙이고, 발끝이 땅에 닿지 않게 한다
  const A0 = plant(STANCE), A1 = plant(0), F0 = fk(STANCE), F1 = fk(1), Z = new Float64Array(N), Y = new Float64Array(N), B = new Float64Array(N);
  for (let i = 0; i < N; i++) { const p = i / N; let z, y; if (p <= STANCE) [z, y] = plant(p); else { const u = (p - STANCE) / (1 - STANCE), e = sst(u); [z, y] = fk(p); z += (A0[0] - F0[0]) * (1 - e) + (A1[0] - F1[0]) * e; y += (A0[1] - F0[1]) * (1 - e) + (A1[1] - F1[1]) * e;
      const th = pit(p), toe = y + fy + (fz + .045 * sst(u / .4)) * Math.sin(th) - fy * Math.cos(th), heel = y + fy - hb * Math.sin(th) - fy * Math.cos(th), lo = Math.min(toe, heel), clr = .014 * Math.sin(Math.PI * Math.min(1, u * 1.02)); if (lo < clr) y += clr - lo }
    Z[i] = z; Y[i] = y; B[i] = -pit(p) }
  return { stride, hip, Z, Y, B, L, over };
}
// 이 다리에 맞는 보폭(다리 길이 배수): 뒷발이 땅에 닿아 있으려고 엉덩이가 내려앉지 않고, 발끝을 뗄 때 무릎이 이미 24° 넘게 굽어 있는 가장 큰 값.
// (보폭이 크면 뒷다리가 끝까지 펴졌다가 갑자기 접혀 무릎이 툭 튄다.) 발이 짧으면 보폭도 짧아진다
export function fitStride(G) {
  let c = 1.5; const ok = () => { const T = makeGait({ ...G, sc: c }, 1), i = Math.floor(STANCE * N), D = Math.min(T.L, Math.hypot(T.Z[i], T.hip[i] - T.Y[i])); return T.over < .0025 && Math.acos(Math.min(1, (D * D - G.a * G.a - G.b * G.b) / (2 * G.a * G.b))) > .42 };
  while (c > 1 && !ok()) c -= .02; return c }
const at = (T, p) => { p = (p - Math.floor(p)) * N; const i = Math.floor(p), f = p - i, a = T[i % N], b = T[(i + 1) % N]; return a + (b - a) * f };
// 보폭 배율이 부드럽게 변해도 튀지 않게, 0.1 간격으로 만들어 둔 두 표를 섞는다
export class Gait {
  constructor() { this.key = ''; this.T = new Map() }
  tab(G, i) { const k = [G.a, G.b, G.fz, G.fy, G.kn ?? 1, G.sc ?? 1.5].map(v => v.toFixed(4)).join(); if (k !== this.key) { this.key = k; this.T.clear() } let t = this.T.get(i); if (!t) this.T.set(i, t = makeGait(G, i / 10)); return t }
  foot(G, amp, p, o) { const i = Math.max(1, Math.floor(amp * 10)), f = Math.min(1, Math.max(0, amp * 10 - i)), a = this.tab(G, i), b = this.tab(G, i + 1), m = k => at(a[k], p) * (1 - f) + at(b[k], p) * f; o.z = m('Z'); o.lift = m('Y'); o.ab = m('B'); o.hip = m('hip') - a.L; p -= Math.floor(p); o.toe = p <= STANCE ? 1 : 1 - sst((p - STANCE) / (1 - STANCE) / .45); return o }
}
