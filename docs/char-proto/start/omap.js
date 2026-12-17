// 영업 길드 · 외근 지도 그림 (SVG) — 사무실 배경과 같은 그림체: 진한 외곽선 + 2단 셀 명암, 장소마다 작은 랜드마크
// mapSVG({ W, H, P: { 키: [x, y] }, water: 'west'|'south'|'river', seed, accent }) → SVG 문자열
const LN = '#2f2836';
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = n >> 8 & 255, b = n & 255;
  if (k >= 0) { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k } else { const t = -k; r = r * (1 - t) + 60 * t; g = g * (1 - t) + 50 * t; b = b * (1 - t) + 86 * t }
  return '#' + [r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
}
function rnd(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296 }
const f1 = v => (+v).toFixed(1);
const OL = (w = 2) => `stroke="${LN}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const R = (x, y, w, h, f, o = '') => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="${f}" ${o}/>`;
const RR = (x, y, w, h, r, f, o = '') => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${r}" fill="${f}" ${o}/>`;
const E = (x, y, rx, ry, f, o = '') => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="${f}" ${o}/>`;
const PA = (d, f, o = '') => `<path d="${d}" fill="${f}" ${o}/>`;
const PL = (pts, f, o = '') => `<path d="M${pts.map(p => f1(p[0]) + ' ' + f1(p[1])).join(' L')} Z" fill="${f}" ${o}/>`;
const shadow = (x, y, w) => E(x, y + 2, w, w * .22, '#3a3350', 'opacity=".22"');

// 작은 집: 앞면 + 옆면(그림자) + 지붕, 앞면 창
function house(x, y, s, wall, roof, R0) {
  const w = 24 * s, h = 16 * s, d = 8 * s, rh = 12 * s; let o = shadow(x + d / 2, y, w * .62);
  o += PL([[x + w / 2, y], [x + w / 2 + d, y - d * .6], [x + w / 2 + d, y - h - d * .6], [x + w / 2, y - h]], shade(wall, -.26), OL(1.5));
  o += R(x - w / 2, y - h, w, h, wall, OL(1.5));
  o += PL([[x - w / 2 - 3 * s, y - h], [x - w / 2 + 2 * s + d * .3, y - h - rh], [x + w / 2 + d + 2 * s, y - h - rh - d * .3], [x + w / 2 + d + 2 * s, y - h - d * .6], [x + w / 2 + 3 * s, y - h]], roof, OL(1.5));
  o += PL([[x - w / 2 - 3 * s, y - h], [x - w / 2 + 2 * s + d * .3, y - h - rh], [x + w / 2 - 3 * s, y - h - rh], [x + w / 2 + 3 * s, y - h]], shade(roof, .14), OL(1.5));
  if (R0() < .7) o += R(x - w / 2 + 4 * s, y - h + 4 * s, 6 * s, 5 * s, '#fff6c9', OL(1.1)); o += R(x + w / 2 - 9 * s, y - 8 * s, 5 * s, 8 * s, shade(wall, -.4), OL(1.1));
  return o;
}
// 둥근 나무 (셀 명암 2단 + 하이라이트)
function tree(x, y, s, c = '#5cb37a') {
  return shadow(x, y, 9 * s) + R(x - 1.6 * s, y - 9 * s, 3.2 * s, 9 * s, '#7a5236', OL(1.2)) + E(x, y - 15 * s, 10 * s, 9.5 * s, shade(c, -.2), OL(1.5)) + E(x - 1.5 * s, y - 17 * s, 7.5 * s, 6.5 * s, c) + E(x - 4 * s, y - 19.5 * s, 2.6 * s, 1.8 * s, '#ffffff', 'opacity=".45"');
}
// 빌딩 상자: 앞면 + 옆면 + 창 격자
function tower(x, y, w, h, c, win = '#bfe3ff', o2 = {}) {
  const d = w * .32; let o = shadow(x + d / 2, y, w * .7);
  o += PL([[x + w / 2, y], [x + w / 2 + d, y - d * .55], [x + w / 2 + d, y - h - d * .55], [x + w / 2, y - h]], shade(c, -.26), OL(1.8));
  o += PL([[x - w / 2, y - h], [x - w / 2 + d, y - h - d * .55], [x + w / 2 + d, y - h - d * .55], [x + w / 2, y - h]], shade(c, .2), OL(1.8));
  o += R(x - w / 2, y - h, w, h, c, OL(1.8));
  const cols = Math.max(2, Math.round(w / 11)), rows = Math.max(2, Math.round((h - 14) / 12));
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) o += R(x - w / 2 + 4 + i * (w - 8) / cols, y - h + 6 + j * (h - 18) / rows, (w - 8) / cols - 3, (h - 18) / rows - 4, (i + j) % 3 ? win : shade(win, .5));
  if (o2.door !== false) o += R(x - 5, y - 11, 10, 11, shade(c, -.45), OL(1.2));
  return o;
}
function awning(x, y, w, c1, c2 = '#ffffff') { // 줄무늬 차양 + 물결 끝단
  const n = 5, sw = w / n; let o = ''; for (let i = 0; i < n; i++) o += PL([[x + i * sw, y], [x + (i + 1) * sw, y], [x + (i + 1) * sw + 2, y + 10], [x + i * sw + 2, y + 10]], i % 2 ? c2 : c1);
  o += PL([[x, y], [x + w, y], [x + w + 2, y + 10], [x + 2, y + 10]], 'none', OL(1.5));
  for (let i = 0; i < n; i++) o += PA(`M${f1(x + 2 + i * sw)} ${f1(y + 10)} q${f1(sw / 2)} 7 ${f1(sw)} 0`, i % 2 ? c2 : c1, OL(1.3));
  return o;
}
// ---------- 장소 랜드마크 (기준점 = 땅에 닿는 가운데) ----------
const LM = {
  office(x, y, c) {
    let o = tower(x - 26, y + 6, 30, 58, '#dfe6f2') + tower(x + 6, y, 40, 92, '#eef1f7', '#9fd2ff') + tower(x + 38, y + 10, 26, 44, '#d4dceb');
    o += E(x + 12, y - 106, 13, 13, c, OL(2)) + PA(`M${f1(x + 12)} ${f1(y - 115)} l2.6 6.4 6.8 .4 -5.3 4.3 1.8 6.6 -5.9 -3.7 -5.9 3.7 1.8 -6.6 -5.3 -4.3 6.8 -.4z`, '#fff8d8', OL(1));
    return o;
  },
  market(x, y) {
    let o = shadow(x, y, 54);
    [['#e0562c', -36], ['#f2b533', 0], ['#3d9a66', 36]].forEach(([c, dx]) => { const bx = x + dx - 17; o += R(bx + 2, y - 26, 30, 26, '#f6e7cf', OL(1.5)) + R(bx, y - 12, 34, 12, '#b07a4e', OL(1.5)); for (let k = 0; k < 4; k++) o += E(bx + 6 + k * 7, y - 14, 3.4, 3, ['#ff6b4a', '#ffd25e', '#7fcf6a', '#ff9a3d'][(k + dx) & 3], OL(.9)); o += awning(bx - 2, y - 36, 38, c) });
    return o;
  },
  hospital(x, y) {
    let o = tower(x, y, 66, 54, '#f7f8fb', '#cfe8ff');
    o += RR(x - 13, y - 82, 26, 22, 4, '#ffffff', OL(1.8)) + R(x - 3.5, y - 79, 7, 16, '#e0414f') + R(x - 10, y - 74.5, 20, 7, '#e0414f');
    return o;
  },
  street(x, y) { // 분수 광장
    let o = E(x, y - 8, 52, 20, '#efe2c4', OL(1.8)); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; o += `<line x1="${f1(x + Math.cos(a) * 22)}" y1="${f1(y - 8 + Math.sin(a) * 8.5)}" x2="${f1(x + Math.cos(a) * 50)}" y2="${f1(y - 8 + Math.sin(a) * 19)}" stroke="${shade('#efe2c4', -.18)}" stroke-width="1.2"/>` }
    o += E(x, y - 8, 22, 8.5, '#bfc4d0', OL(1.6)) + E(x, y - 9, 17, 6, '#8fd0ee') + R(x - 3, y - 26, 6, 17, '#d8dce6', OL(1.3)) + E(x, y - 27, 9, 3.5, '#bfc4d0', OL(1.3));
    o += PA(`M${f1(x)} ${f1(y - 30)} q-9 -12 -14 2 M${f1(x)} ${f1(y - 30)} q9 -12 14 2 M${f1(x)} ${f1(y - 30)} q0 -14 0 -16`, 'none', 'stroke="#8fd0ee" stroke-width="3" stroke-linecap="round"');
    for (const dx of [-44, 44]) o += R(x + dx - 1.5, y - 40, 3, 32, '#3a3646', OL(1)) + E(x + dx, y - 42, 5, 4, '#fff3b0', OL(1.2));
    return o;
  },
  cafe(x, y) {
    let o = shadow(x, y, 44) + R(x - 30, y - 34, 52, 34, '#f4e4cc', OL(1.8)) + PL([[x + 22, y], [x + 32, y - 6], [x + 32, y - 40], [x + 22, y - 34]], shade('#f4e4cc', -.26), OL(1.8));
    o += PL([[x - 34, y - 34], [x - 28, y - 46], [x + 30, y - 50], [x + 36, y - 40], [x + 22, y - 34]], '#8a5a3c', OL(1.8)) + R(x - 24, y - 26, 18, 14, '#ffe9a8', OL(1.3)) + R(x + 2, y - 24, 12, 24, '#6b432c', OL(1.3));
    o += awning(x - 31, y - 34, 54, '#8a5a3c', '#f4e4cc') + E(x - 40, y - 2, 8, 3, '#ffffff', OL(1.2)) + R(x - 41, y - 18, 2, 16, '#6b432c') + PA(`M${f1(x - 52)} ${f1(y - 18)} q12 -12 24 0z`, '#e0562c', OL(1.3));
    o += RR(x - 12, y - 64, 24, 14, 4, '#fffaf0', OL(1.5)) + PA(`M${f1(x - 5)} ${f1(y - 61)} h9 v5 a4.5 4 0 0 1 -9 0z M${f1(x + 4)} ${f1(y - 60)} a2.5 2.5 0 0 1 0 4`, '#8a5a3c', 'stroke="#8a5a3c" stroke-width="1.2" fill-opacity="1"');
    return o;
  },
  site(x, y) { // 공사 현장: 철골 + 크레인 + 콘
    let o = shadow(x, y, 50) + R(x - 40, y - 4, 80, 4, '#b8a58c', OL(1.2));
    for (let i = 0; i < 4; i++) o += R(x - 30 + i * 18, y - 58, 4, 54, '#ff9a3d', OL(1.2)); for (let j = 0; j < 4; j++) o += R(x - 32, y - 58 + j * 16, 60, 4, '#ff9a3d', OL(1.2));
    o += R(x + 36, y - 96, 5, 92, '#f2b533', OL(1.3)) + R(x - 20, y - 98, 66, 5, '#f2b533', OL(1.3)) + `<line x1="${f1(x - 14)}" y1="${f1(y - 93)}" x2="${f1(x - 14)}" y2="${f1(y - 70)}" stroke="${LN}" stroke-width="1.3"/>` + R(x - 19, y - 70, 10, 7, '#5a6478', OL(1.1));
    for (const dx of [-46, 52]) o += PL([[x + dx - 6, y], [x + dx, y - 15], [x + dx + 6, y]], '#ff7a2e', OL(1.2)) + R(x + dx - 3.4, y - 9, 6.8, 2.6, '#ffffff');
    return o;
  },
  station(x, y) { // 역: 승강장 지붕 + 열차 (특정 회사 표시 없음)
    let o = shadow(x, y, 56) + R(x - 56, y - 8, 112, 8, '#c9ced8', OL(1.5));
    o += PA(`M${f1(x - 50)} ${f1(y - 8)} v-14 h86 q20 0 20 14z`, '#ffffff', OL(1.8)) + R(x - 50, y - 14, 106, 3.5, '#2f6fa8') + R(x - 44, y - 20, 70, 5, '#9fd2ff');
    o += PL([[x - 60, y - 34], [x + 60, y - 34], [x + 52, y - 42], [x - 52, y - 42]], '#5a7bd8', OL(1.6)) + R(x - 46, y - 34, 3, 26, '#3a3646') + R(x + 43, y - 34, 3, 26, '#3a3646');
    return o;
  },
  beach(x, y) {
    let o = E(x, y - 6, 58, 18, '#f6dfa0', OL(1.6));
    for (const [dx, c] of [[-24, '#ff6b8a'], [18, '#18d2dc']]) o += R(x + dx - 1, y - 34, 2, 28, '#6b432c') + PA(`M${f1(x + dx - 18)} ${f1(y - 32)} q18 -16 36 0z`, c, OL(1.4)) + PA(`M${f1(x + dx - 6)} ${f1(y - 32)} q6 -14 12 0z`, '#ffffff', 'opacity=".8"');
    o += RR(x + 34, y - 30, 8, 26, 4, '#ffd25e', OL(1.3)) + E(x - 6, y - 2, 9, 3, '#ff9a3d', OL(1));
    return o;
  },
  tailor(x, y) {
    let o = tower(x, y, 54, 40, '#2f5d4f', '#d8efe3') + RR(x - 20, y - 66, 40, 16, 4, '#fffaf0', OL(1.5));
    o += PA(`M${f1(x - 8)} ${f1(y - 62)} l16 8 M${f1(x - 8)} ${f1(y - 54)} l16 -8`, 'none', `stroke="${LN}" stroke-width="1.6"`) + E(x - 10, y - 62, 2.6, 2.6, 'none', OL(1.3)) + E(x - 10, y - 54, 2.6, 2.6, 'none', OL(1.3));
    return o;
  },
};
// 길: 사무실(가운데)에서 각 장소로 굽은 길 (외곽선 → 길 → 가운데 점선)
const roadD = (a, b, k) => { const mx = (a[0] + b[0]) / 2 + (b[1] - a[1]) * k, my = (a[1] + b[1]) / 2 - (b[0] - a[0]) * k; return [`M${f1(a[0])} ${f1(a[1])} Q${f1(mx)} ${f1(my)} ${f1(b[0])} ${f1(b[1])}`, (t) => { const u = 1 - t; return [u * u * a[0] + 2 * u * t * mx + t * t * b[0], u * u * a[1] + 2 * u * t * my + t * t * b[1]] }] };

export function mapSVG({ W, H, P, water = 'west', seed = 7, accent = '#ffb627' }) {
  const Rn = rnd(seed); let s = '', defs = '';
  // 땅(양피지 테두리 안쪽 들판) + 밭·숲 얼룩
  defs += `<radialGradient id="om_v" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#5a3b2c" stop-opacity="0"/><stop offset="1" stop-color="#5a3b2c" stop-opacity=".35"/></radialGradient>`;
  s += R(0, 0, W, H, '#cfe0a4');
  for (let i = 0; i < 26; i++) { const x = Rn() * W, y = Rn() * H, rx = 30 + Rn() * 70; s += E(x, y, rx, rx * (.45 + Rn() * .3), Rn() < .5 ? '#c3d896' : '#d9e6b0', `opacity=".8" transform="rotate(${(Rn() * 40 - 20).toFixed(0)} ${f1(x)} ${f1(y)})"`) }
  // 물: 서해(왼쪽) · 남해(오른쪽 아래) · 강(가로지름)
  let wet = () => false, wd = '';
  if (water === 'west') { const pts = [[0, 0]]; for (let i = 0; i <= 12; i++) { const y = i / 12 * H; pts.push([W * .085 + Math.sin(i * 1.7 + seed) * W * .02 + (i % 3 === 1 ? W * .025 : 0), y]) } pts.push([0, H]); wd = 'M' + pts.map(p => f1(p[0]) + ' ' + f1(p[1])).join(' L') + 'Z'; wet = (x, y) => x < W * .14 }
  else if (water === 'south') { wd = `M${f1(W * .38)} ${f1(H)} C${f1(W * .55)} ${f1(H * .86)} ${f1(W * .7)} ${f1(H * .92)} ${f1(W * .82)} ${f1(H * .74)} S${f1(W * .95)} ${f1(H * .52)} ${f1(W)} ${f1(H * .5)} L${f1(W)} ${f1(H)} Z`; wet = (x, y) => y > H * .9 - (x - W * .38) / (W * .62) * H * .42 && x > W * .34 }
  else { const a = [[0, H * .66], [W * .3, H * .6], [W * .62, H * .67], [W, H * .58]]; wd = `M${f1(a[0][0])} ${f1(a[0][1] - 16)} C${f1(a[1][0])} ${f1(a[1][1] - 26)} ${f1(a[2][0])} ${f1(a[2][1] - 10)} ${f1(a[3][0])} ${f1(a[3][1] - 18)} L${f1(a[3][0])} ${f1(a[3][1] + 18)} C${f1(a[2][0])} ${f1(a[2][1] + 22)} ${f1(a[1][0])} ${f1(a[1][1] + 14)} ${f1(a[0][0])} ${f1(a[0][1] + 18)} Z`; wet = (x, y) => Math.abs(y - (H * .63 - (x / W) * H * .03)) < 30 }
  s += PA(wd, '#f3e3b0', `stroke="#f3e3b0" stroke-width="16" stroke-linejoin="round"`) + PA(wd, '#8fd0ea', OL(2.2));
  for (let i = 0; i < 40; i++) { const x = Rn() * W, y = Rn() * H; if (!wet(x, y)) continue; s += PA(`M${f1(x)} ${f1(y)} q5 -4 10 0 q5 4 10 0`, 'none', 'stroke="#ffffff" stroke-width="1.6" opacity=".7" stroke-linecap="round"') }
  // 길
  const hub = P.office, roads = []; let ri = 0;
  for (const k in P) { if (k === 'office') continue; const [d, at] = roadD(hub, P[k], (ri++ % 2 ? 1 : -1) * .12); roads.push(at); s += PA(d, 'none', `stroke="${LN}" stroke-width="22" stroke-linecap="round" opacity=".9"`); }
  ri = 0; for (const k in P) { if (k === 'office') continue; const [d] = roadD(hub, P[k], (ri++ % 2 ? 1 : -1) * .12); s += PA(d, 'none', 'stroke="#f7efd9" stroke-width="17" stroke-linecap="round"') + PA(d, 'none', 'stroke="#e2d2ae" stroke-width="2" stroke-dasharray="8 9"') }
  // 집·나무: 장소·길·물에서 떨어진 곳에만
  const near = (x, y) => { for (const k in P) if (Math.hypot(x - P[k][0], (y - P[k][1]) * 1.3) < 86) return true; for (const at of roads) for (let t = 0; t <= 1; t += .05) { const q = at(t); if (Math.hypot(x - q[0], y - q[1]) < 22) return true } return wet(x, y) || wet(x + 14, y) };
  const items = []; for (let i = 0; i < 260 && items.length < 70; i++) { const x = 20 + Rn() * (W - 40), y = 30 + Rn() * (H - 40); if (near(x, y) || items.some(q => Math.hypot(q[0] - x, q[1] - y) < 30)) continue; items.push([x, y, Rn()]) }
  items.sort((a, b) => a[1] - b[1]);
  const WALL = ['#f6efe2', '#fbe6d0', '#e8eef7', '#fff3d6'], ROOF = ['#e0704f', '#5a7bd8', '#c9814a', '#7a6bb0', '#3d9a7a'];
  for (const [x, y, t] of items) s += t < .5 ? house(x, y, .9 + Rn() * .3, WALL[(t * 40 | 0) % 4], ROOF[(t * 97 | 0) % 5], Rn) : tree(x, y, .9 + Rn() * .35, Rn() < .5 ? '#5cb37a' : '#4fa36c');
  // 장소 랜드마크 (위에서 아래 순서로 겹치게)
  for (const k of Object.keys(P).sort((a, b) => P[a][1] - P[b][1])) if (LM[k]) s += LM[k](P[k][0], P[k][1], accent);
  // 나침반
  const cx = W - 46, cy = 48; s += E(cx, cy, 24, 24, '#fffaf0', OL(2)) + PL([[cx, cy - 20], [cx + 5, cy], [cx, cy + 20], [cx - 5, cy]], '#e0562c', OL(1.2)) + PL([[cx, cy], [cx + 5, cy], [cx, cy + 20], [cx - 5, cy]], '#fffaf0', OL(1.2)) + `<text x="${cx}" y="${cy - 26}" text-anchor="middle" font-size="12" font-weight="900" fill="${LN}">N</text>`;
  s += R(0, 0, W, H, 'url(#om_v)');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><defs>${defs}</defs>${s}</svg>`;
}
