// 배경 일러스트 (벡터 SVG): 해상도와 상관없이 선명하고, 3D 캐릭터 뒤에 깔린다.
// 1600×900, 바닥선(벽과 바닥 경계) y=600, 소실점 (800, 520)
const W = 1600, H = 900, FL = 600, VX = 800, VY = 520;
let uid = 0; const id = p => p + (++uid);
const r = (x, y, w, h, f, o = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${o}/>`;
const rr = (x, y, w, h, rx, f, o = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" ${o}/>`;
const el = (x, y, rx, ry, f, o = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" ${o}/>`;
const pa = (d, f, o = '') => `<path d="${d}" fill="${f}" ${o}/>`;
const lg = (stops, x2 = 0, y2 = 1) => { const k = id('g'); return [k, `<linearGradient id="${k}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" ${a != null ? `stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`] };
const rg = (stops, cx = .5, cy = .5, rad = .5) => { const k = id('r'); return [k, `<radialGradient id="${k}" cx="${cx}" cy="${cy}" r="${rad}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" ${a != null ? `stop-opacity="${a}"` : ''}/>`).join('')}</radialGradient>`] };
function rnd(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296 }

// ---------- 창밖 풍경 ----------
// 창밖 풍경: 실사 사진(Poly Haven CC0 파노라마에서 잘라 낸 장면)을 640px·64색 픽셀아트로 바꿔 또렷한 도트로 확대한다(흐릿한 확대 대신). 불러오기 전에는 벡터 그림.
const PH = {}, PH_K = ['city-day', 'cafe-day', 'city-night', 'sea-day', 'harbor-sunset', 'mount-day', 'fields-day', 'trees-day', 'sea-sunset'];
export const photosReady = Promise.all(PH_K.map(k => fetch(new URL(`./photos/${k}-g.jpg`, import.meta.url)).then(r => r.ok ? r.blob() : null).then(b => b && new Promise(res => { const f = new FileReader(); f.onload = () => res(f.result); f.readAsDataURL(b) })).then(u => { if (u) PH[k] = u }).catch(() => { }))).then(() => { for (const k in cache) delete cache[k] });
function view(kind, x, y, w, h, R) {
  let s = '', d = '';
  if (PH[kind]) { const [gk, gd] = lg([['0', '#ffffff', .0], ['1', '#000000', .12]]); return { s: `<image href="${PH[kind]}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>` + r(x, y, w, h, `url(#${gk})`), d: gd } }
  const sky = { day: [['0', '#7fb8ff'], ['.7', '#cfe6ff'], ['1', '#fff1d6']], sunset: [['0', '#3b3a7a'], ['.45', '#e9779a'], ['.8', '#ffb86b'], ['1', '#ffe0a6']], night: [['0', '#0b1030'], ['.7', '#26315e'], ['1', '#4a3d6e']], dusk: [['0', '#2b2d6b'], ['.6', '#8a5fa8'], ['1', '#ffb08a']] };
  const t = kind.split('-'), tone = t[1] || 'day', [gk, gd] = lg(sky[tone]); d += gd; s += r(x, y, w, h, `url(#${gk})`);
  if (tone === 'day') { s += el(x + w * .8, y + h * .2, 40, 14, '#fff', 'opacity=".8"') + el(x + w * .25, y + h * .3, 60, 16, '#fff', 'opacity=".7"') }
  if (tone === 'sunset' || tone === 'dusk') { const [sk, sd] = rg([['0', '#fff4c9'], ['.35', '#ffd27a', .9], ['1', '#ff9a6b', 0]]); d += sd; s += el(x + w * .65, y + h * .62, 160, 160, `url(#${sk})`) }
  if (tone === 'night') for (let i = 0; i < 40; i++) s += el(x + R() * w, y + R() * h * .5, 1.4, 1.4, '#fff', `opacity="${.4 + R() * .6}"`);
  const city = (base, col, win, n, hmax) => { let o = ''; let cx = x - 20; while (cx < x + w) { const bw = 30 + R() * 70, bh = 40 + R() * hmax; o += r(cx, base - bh, bw, bh + 4, col); if (win) for (let yy = base - bh + 10; yy < base - 8; yy += 14) for (let xx = cx + 6; xx < cx + bw - 8; xx += 12) if (R() < (tone === 'night' ? .45 : .25)) o += r(xx, yy, 6, 7, win, `opacity="${tone === 'night' ? .9 : .5}"`); cx += bw + 4 } return o };
  if (t[0] === 'city') {
    s += city(y + h * .78, tone === 'night' ? '#1c2142' : tone === 'sunset' ? '#7a5a8a' : '#a9bfdc', null, 0, h * .35);
    s += city(y + h * .92, tone === 'night' ? '#121633' : tone === 'sunset' ? '#4d3b66' : '#7f98bb', tone === 'night' ? '#ffd98a' : '#e8f2ff', 0, h * .5);
    s += r(x, y + h * .9, w, h * .1, tone === 'night' ? '#0d1026' : '#5d7396');
  }
  if (t[0] === 'sea') {
    const hz = y + h * .55; s += pa(`M${x} ${hz} L${x + w * .18} ${hz - 30} L${x + w * .34} ${hz - 12} L${x + w * .5} ${hz - 40} L${x + w * .62} ${hz} Z`, tone === 'sunset' ? '#6d5a8e' : '#8fb0c9', 'opacity=".9"');
    const [wk, wd] = lg(tone === 'sunset' ? [['0', '#f7a47c'], ['1', '#3f4f8a']] : [['0', '#7cc6e8'], ['1', '#2f6fa8']]); d += wd; s += r(x, hz, w, h - (hz - y), `url(#${wk})`);
    for (let i = 0; i < 26; i++) s += r(x + R() * w, hz + 8 + R() * (h * .4), 20 + R() * 50, 2, '#fff', `opacity="${.25 + R() * .4}"`);
    // 다리 (사장교)
    const by = hz + 6, bx0 = x + w * .05, bx1 = x + w * .95; s += r(bx0, by, bx1 - bx0, 5, '#e9eef7');
    for (const px of [x + w * .32, x + w * .68]) { s += r(px - 4, by - 70, 8, 80, '#f4f6fb'); for (let k = 1; k <= 6; k++) s += `<line x1="${px}" y1="${by - 66}" x2="${px - k * 22}" y2="${by}" stroke="#f4f6fb" stroke-width="1.3"/><line x1="${px}" y1="${by - 66}" x2="${px + k * 22}" y2="${by}" stroke="#f4f6fb" stroke-width="1.3"/>` }
    // 모래사장
    s += pa(`M${x} ${y + h} L${x} ${y + h * .86} Q${x + w * .5} ${y + h * .8} ${x + w} ${y + h * .9} L${x + w} ${y + h} Z`, '#f3dcb0');
  }
  if (t[0] === 'harbor') {
    const hz = y + h * .62; let hp = `M${x} ${hz}`; for (let i = 0; i <= 10; i++) hp += ` L${x + i * w / 10} ${hz - 40 - R() * 70}`; hp += ` L${x + w} ${hz} Z`; s += pa(hp, '#6b5a7e');
    for (let i = 0; i < 70; i++) { const hx = x + R() * w, hy = hz - 10 - R() * 70; s += r(hx, hy, 10, 8, ['#f2d0a8', '#e8b48f', '#cfe0f0', '#f5e6c8'][i % 4]) + r(hx + 3, hy + 3, 3, 3, '#ffd98a') }
    const [wk, wd] = lg([['0', '#f2a37e'], ['1', '#425a8e']]); d += wd; s += r(x, hz, w, h - (hz - y), `url(#${wk})`);
    for (let i = 0; i < 4; i++) { const sx = x + w * (.15 + i * .22), sy = hz + 20 + i * 8; s += pa(`M${sx} ${sy} l60 0 l-10 12 l-42 0z`, '#f5f0e6') + r(sx + 26, sy - 22, 3, 22, '#f5f0e6') }
    for (const cx of [x + w * .8]) s += r(cx, hz - 90, 6, 90, '#d9534f') + r(cx - 50, hz - 90, 80, 6, '#d9534f');
  }
  if (t[0] === 'mount') {
    const hz = y + h * .7; s += pa(`M${x} ${hz} Q${x + w * .2} ${y + h * .25} ${x + w * .45} ${hz - 40} Q${x + w * .7} ${y + h * .3} ${x + w} ${hz - 20} L${x + w} ${hz} Z`, tone === 'sunset' ? '#5d4c7a' : '#7fa88f');
    s += pa(`M${x} ${hz} Q${x + w * .35} ${y + h * .45} ${x + w * .6} ${hz - 10} Q${x + w * .85} ${y + h * .5} ${x + w} ${hz} Z`, tone === 'sunset' ? '#3f3a62' : '#5b8c6e');
    s += city(y + h * .95, tone === 'sunset' ? '#3a2f55' : '#c8d3e3', tone === 'sunset' ? '#ffd98a' : '#ffffff', 0, h * .18);
  }
  if (t[0] === 'trees') { const [gk2, gd2] = lg([['0', '#9fd08a'], ['1', '#5f9d62']]); d += gd2; s += r(x, y + h * .6, w, h * .4, `url(#${gk2})`); for (let i = 0; i < 9; i++) { const tx = x + R() * w, ty = y + h * (.45 + R() * .2); s += el(tx, ty, 40 + R() * 30, 34 + R() * 20, ['#5f9d62', '#4f8a55', '#79b56c'][i % 3]) } }
  if (t[0] === 'fields') { // 기차 창밖: 논밭 + 먼 산 (흐르는 느낌)
    const hz = y + h * .55; s += pa(`M${x} ${hz} Q${x + w * .3} ${hz - 60} ${x + w * .55} ${hz - 10} Q${x + w * .8} ${hz - 50} ${x + w} ${hz - 5} L${x + w} ${hz} Z`, tone === 'night' ? '#2a3058' : '#9bb7c9');
    const [fk, fd] = lg(tone === 'night' ? [['0', '#232a4a'], ['1', '#151a33']] : [['0', '#b9d98a'], ['1', '#7fb069']]); d += fd; s += r(x, hz, w, h, `url(#${fk})`);
    for (let i = 0; i < 6; i++) s += r(x, hz + 14 + i * 16, w, 2, tone === 'night' ? '#30395f' : '#a7cc78');
    for (let i = 0; i < 6; i++) s += r(x + R() * w, hz - 4 - R() * 10, 3, 30, tone === 'night' ? '#141a33' : '#55764a');
  }
  return { s, d };
}

// ---------- 방 뼈대 ----------
function room(o) {
  const R = rnd(o.seed || 7); let s = '', d = '';
  const [wk, wd] = lg(o.wall); d += wd; s += r(0, 0, W, FL, `url(#${wk})`);
  if (o.wainscot) s += r(0, FL - 150, W, 150, o.wainscot) + r(0, FL - 154, W, 6, o.trim || '#ffffff', 'opacity=".6"');
  if (o.ceil) { const [ck, cd] = lg(o.ceil); d += cd; s += pa(`M0 0 L${W} 0 L${W} 70 L0 70 Z`, `url(#${ck})`) }
  // 창
  for (const wn of o.win || []) {
    const v = view(wn.v, wn.x, wn.y, wn.w, wn.h, R); d += v.d; const cp = id('c'); d += `<clipPath id="${cp}">${r(wn.x, wn.y, wn.w, wn.h, '#000')}</clipPath>`;
    s += r(wn.x - 14, wn.y - 14, wn.w + 28, wn.h + 28, wn.frame || '#f4f1ea') + `<g clip-path="url(#${cp})">${v.s}</g>`;
    const n = wn.cols || 3; for (let i = 1; i < n; i++) s += r(wn.x + wn.w * i / n - 4, wn.y, 8, wn.h, wn.frame || '#f4f1ea');
    if (wn.mid) s += r(wn.x, wn.y + wn.h * wn.mid - 4, wn.w, 8, wn.frame || '#f4f1ea');
    s += pa(`M${wn.x} ${wn.y} L${wn.x + wn.w * .35} ${wn.y} L${wn.x + wn.w * .12} ${wn.y + wn.h} L${wn.x} ${wn.y + wn.h} Z`, '#ffffff', 'opacity=".12"');
    if (wn.sill !== false) s += r(wn.x - 24, wn.y + wn.h + 10, wn.w + 48, 12, wn.frame || '#f4f1ea') + r(wn.x - 24, wn.y + wn.h + 22, wn.w + 48, 6, '#000', 'opacity=".12"');
  }
  // 바닥 (원근 판자/타일)
  const [fk, fd] = lg(o.floor); d += fd; s += r(0, FL, W, H - FL, `url(#${fk})`);
  const lines = o.tiles ? 14 : 22;
  for (let i = -lines; i <= lines; i++) { const bx = VX + i * (o.tiles ? 150 : 80); const t = (FL - VY) / (H - VY); const tx = VX + (bx - VX) * t; s += `<line x1="${tx}" y1="${FL}" x2="${bx * 1 + (bx - VX) * .0}" y2="${H}" stroke="${o.fline || '#000'}" stroke-opacity="${o.flo ?? .08}" stroke-width="2"/>` }
  if (o.tiles) for (const yy of [628, 668, 724, 800, 900]) s += r(0, yy, W, 2, o.fline || '#000', `opacity="${o.flo ?? .08}"`);
  s += r(0, FL, W, 10, '#000', 'opacity=".12"'); // 걸레받이 그림자
  if (o.rug) { const [ru, rd] = rg([['0', o.rug[0]], ['1', o.rug[1]]]); d += rd; s += el(VX, 790, 520, 70, `url(#${ru})`) }
  return { s, d, R };
}
// 창으로 들어오는 빛줄기
function rays(x, w, col = '#fff6dc', a = .18) { const [k, dd] = lg([['0', col, a], ['1', col, 0]]); return { d: dd, s: pa(`M${x} 80 L${x + w} 80 L${x + w + 380} ${H} L${x + 160} ${H} Z`, `url(#${k})`) } }
// 화분
// 화분: 잎마다 밝은 면/어두운 면 두 톤 + 가운데 잎맥 + 안쪽 잎은 어둡게(깊이) + 화분 하이라이트 (스타일라이즈드 게임 소품 방식)
const plant = (x, y, s = 1, pot = '#e9dccb') => {
  let o = pa(`M${x - 34 * s} ${y - 70 * s} L${x + 34 * s} ${y - 70 * s} L${x + 26 * s} ${y} L${x - 26 * s} ${y} Z`, pot) + pa(`M${x + 8 * s} ${y - 70 * s} L${x + 34 * s} ${y - 70 * s} L${x + 26 * s} ${y} L${x + 6 * s} ${y} Z`, '#000', 'opacity=".1"') + r(x - 38 * s, y - 78 * s, 76 * s, 10 * s, pot) + r(x - 38 * s, y - 70 * s, 76 * s, 3 * s, '#000', 'opacity=".12"') + r(x - 30 * s, y - 64 * s, 6 * s, 54 * s, '#fff', 'opacity=".25"');
  const L1 = ['#3fae7c', '#4cbf86', '#36a06f'], L0 = ['#1f6b4c', '#247457', '#1b5e43'];
  const leaf = (a, L, w, k, back) => { const bx = x, by = y - 74 * s, tx = bx + Math.cos(a) * L, ty = by + Math.sin(a) * L, nx = -Math.sin(a) * w, ny = Math.cos(a) * w, mx = (bx + tx) / 2, my = (by + ty) / 2 - L * .08;
    const lt = back ? L0[k % 3] : L1[k % 3], dk = back ? '#16503a' : L0[k % 3];
    return pa(`M${bx} ${by} Q${mx + nx} ${my + ny} ${tx} ${ty} Q${mx} ${my} ${bx} ${by} Z`, lt) + pa(`M${bx} ${by} Q${mx - nx} ${my - ny} ${tx} ${ty} Q${mx} ${my} ${bx} ${by} Z`, dk) + `<path d="M${bx} ${by} Q${mx} ${my} ${tx} ${ty}" stroke="${back ? '#2b7a58' : '#a6e3c0'}" stroke-width="${1.6 * s}" fill="none" opacity=".75"/>`;
  };
  for (let i = 0; i < 7; i++) o += leaf(-Math.PI / 2 + (i - 3) * .36 + .12, (80 + (i % 3) * 18) * s, 15 * s, i, 1);
  for (let i = 0; i < 9; i++) o += leaf(-Math.PI / 2 + (i - 4) * .3, (98 + ((i * 7) % 3) * 22) * s, 17 * s, i, 0);
  return el(x, y + 4, 44 * s, 8 * s, '#000', 'opacity=".18"') + o };
const shadow = (x, y, w) => el(x, y, w, w * .12, '#000', 'opacity=".2"');
const pendant = (x, y, c = '#ffd9a0', shade = '#2a2633') => { const [k, dd] = rg([['0', c, .55], ['1', c, 0]]); return { d: dd, s: r(x - 1, 0, 2, y - 20, '#2a2633') + pa(`M${x - 30} ${y} L${x - 14} ${y - 24} L${x + 14} ${y - 24} L${x + 30} ${y} Z`, shade) + el(x, y + 2, 14, 6, c) + el(x, y + 90, 130, 110, `url(#${k})`) } };
const frame = (x, y, w, h, c1, c2) => rr(x, y, w, h, 4, '#3a2f2a') + r(x + 8, y + 8, w - 16, h - 16, c1) + pa(`M${x + 8} ${y + h - 8} L${x + w * .4} ${y + h * .45} L${x + w * .6} ${y + h * .65} L${x + w * .75} ${y + h * .5} L${x + w - 8} ${y + h - 8} Z`, c2) + el(x + w * .7, y + h * .3, 10, 10, '#fff3c4');
const shelf = (x, y, w, c = '#8a5a3c', R) => { let o = r(x, y, w, 10, c) + r(x, y + 10, w, 4, '#000', 'opacity=".15"'); let bx = x + 8; while (bx < x + w - 20) { const bw = 10 + R() * 14, bh = 34 + R() * 26; o += r(bx, y - bh, bw, bh, ['#d9534f', '#2f6fa8', '#f0ad4e', '#5b8c6e', '#efe3d6', '#7a5a8a'][Math.floor(R() * 6)]); bx += bw + 2 } return o };
const desk = (x, y, w, mon = 1, c = '#f4f1ea') => { let o = shadow(x + w / 2, y + 104, w * .55) + r(x, y, w, 14, c) + r(x, y + 14, w, 6, '#000', 'opacity=".12"') + r(x + 10, y + 20, 10, 84, '#3a3646') + r(x + w - 20, y + 20, 10, 84, '#3a3646') + r(x + 10, y + 20, w - 20, 50, c, 'opacity=".55"'); if (mon) o += rr(x + w / 2 - 70, y - 92, 140, 86, 6, '#17151f') + r(x + w / 2 - 62, y - 84, 124, 70, '#3a5ea8') + r(x + w / 2 - 54, y - 76, 60, 6, '#9fc4ff') + r(x + w / 2 - 54, y - 64, 90, 4, '#7fa5e0') + r(x + w / 2 - 54, y - 54, 70, 4, '#7fa5e0') + r(x + w / 2 - 6, y - 8, 12, 8, '#17151f') + r(x + w / 2 - 30, y - 2, 60, 4, '#17151f'); return o };
const chair = (x, y, c = '#2a2633') => shadow(x, y + 66, 40) + rr(x - 34, y - 70, 68, 70, 14, c) + rr(x - 38, y, 76, 16, 6, c) + r(x - 3, y + 16, 6, 40, '#3a3646') + r(x - 30, y + 56, 60, 6, '#3a3646');
const board = (x, y, w, h, R) => { let o = rr(x - 8, y - 8, w + 16, h + 16, 6, '#c9ced8') + r(x, y, w, h, '#ffffff'); for (let i = 0; i < 6; i++) { const bh = 20 + R() * (h - 70); o += r(x + 30 + i * (w - 60) / 6, y + h - 24 - bh, (w - 60) / 6 - 14, bh, ['#2fd6a0', '#2f6fa8', '#ffb627'][i % 3]) } o += `<polyline points="${[0, 1, 2, 3, 4, 5].map(i => `${x + 40 + i * (w - 80) / 5},${y + 40 + R() * 40 - i * 4}`).join(' ')}" fill="none" stroke="#ff2e88" stroke-width="4"/>`; return o };
const vign = () => { const [k, dd] = rg([['.55', '#000', 0], ['1', '#000', .38]], .5, .5, .75); return { d: dd, s: r(0, 0, W, H, `url(#${k})`) } };
function sofa(x, y, w, c, c2) { return shadow(x + w / 2, y + 96, w * .55) + rr(x, y - 40, w, 90, 26, c) + rr(x - 20, y + 10, 46, 80, 18, c2) + rr(x + w - 26, y + 10, 46, 80, 18, c2) + rr(x + 20, y + 30, w - 40, 56, 14, c2) + rr(x + 40, y - 10, 70, 46, 14, '#ffd25e') + r(x + 10, y + 86, 10, 12, '#3a2f2a') + r(x + w - 20, y + 86, 10, 12, '#3a2f2a') }
function assemble(parts) { let s = '', d = ''; for (const p of parts) { if (!p) continue; if (typeof p === 'string') s += p; else { s += p.s; d += p.d || '' } } return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice"><defs>${d}</defs>${s}</svg>` }

// ---------- 장면들 ----------
// ---------- 사무실: 실제 치수(cm)로 3D 배치 → 원근 투영 (캐릭터와 같은 비율) ----------
// 기준: 사무실 캐릭터(약 165cm)가 바닥 y≈775에 서면 화면에서 약 239 단위 → 눈높이 238cm, 초점 725, 뒷벽 깊이 8m.
// 그림체: 캐릭터처럼 진한 외곽선 + 2단 셀 명암(윗면 밝게, 옆면 보랏빛 그림자), 그라데이션은 빛(창·조명)에만.
const O3 = { VY: 430, HE: 238, F: 725, ZW: 800 };
const pj = (X, z, h) => { const u = O3.F / z; return [VX + X * u, O3.VY + (O3.HE - h) * u] };
const uAt = z => O3.F / z, xW = x => (x - VX) / uAt(O3.ZW); // 뒷벽 위 화면 x → 실제 X(cm)
const LN = '#2f2836', OL = (w = 2) => `stroke="${LN}" stroke-width="${w.toFixed(2)}" stroke-linejoin="round" stroke-linecap="round"`;
const pts = a => a.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L');
const poly = (P, f, o = '') => `<path d="M${pts(P)} Z" fill="${f}" ${o}/>`;
const lw = z => Math.max(1.3, Math.min(3, .6 + 1.3 * uAt(z)));
function shade(hex, k) { // k>0 밝게, k<0 보랏빛 그림자 쪽으로
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = n >> 8 & 255, b = n & 255;
  if (k >= 0) { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k } else { const t = -k; r = r * (1 - t) + 60 * t; g = g * (1 - t) + 50 * t; b = b * (1 - t) + 86 * t }
  return '#' + [r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('') }
// 상자: 보이는 면(옆·위/아래·앞)만, 셀 명암 + 외곽선
function box(X0, X1, z0, z1, h0, h1, c, o = {}) {
  let s = ''; const ol = o.nol ? '' : OL(o.w ?? lw(z0));
  if (X0 > 0) s += poly([pj(X0, z0, h0), pj(X0, z1, h0), pj(X0, z1, h1), pj(X0, z0, h1)], o.side || shade(c, -.24), ol);
  else if (X1 < 0) s += poly([pj(X1, z0, h0), pj(X1, z1, h0), pj(X1, z1, h1), pj(X1, z0, h1)], o.side || shade(c, -.24), ol);
  if (h1 < O3.HE) s += poly([pj(X0, z0, h1), pj(X1, z0, h1), pj(X1, z1, h1), pj(X0, z1, h1)], o.top || shade(c, .18), ol);
  else if (h0 > O3.HE) s += poly([pj(X0, z0, h0), pj(X1, z0, h0), pj(X1, z1, h0), pj(X0, z1, h0)], shade(c, -.3), ol);
  return s + poly([pj(X0, z0, h0), pj(X1, z0, h0), pj(X1, z0, h1), pj(X0, z0, h1)], o.front || c, ol) }
const wr = (X0, X1, h0, h1, f, o = '', z = O3.ZW) => poly([pj(X0, z, h0), pj(X1, z, h0), pj(X1, z, h1), pj(X0, z, h1)], f, o);
const fshadow = (X, z, rx, rz, a = .22) => { const [x, y] = pj(X, z, 0), u = uAt(z); return el(x, y, rx * u, Math.max(1.5, rz * u * O3.HE / z), '#2a2340', `opacity="${a}"`) };
// 원기둥(화분·머그): 셀 명암은 딱 끊기는 가로 그라데이션
function cyl(X, z, r, h0, h1, c, D, o = {}) {
  const [x, yb] = pj(X, z, h0), [, yt] = pj(X, z, h1), u = uAt(z), rx = r * u, ryT = Math.max(1, r * u * (O3.HE - h1) / z), ryB = Math.max(1, r * u * (O3.HE - h0) / z), rb = rx * (o.taper ?? 1);
  const [gk, gd] = lg([['0', shade(c, .22)], ['.18', shade(c, .22)], ['.18', c], ['.62', c], ['.62', shade(c, -.2)], ['1', shade(c, -.2)]], 1, 0); D.push(gd);
  const ol = OL(lw(z));
  return `<path d="M${x - rb} ${yb} L${x - rx} ${yt} A${rx} ${ryT} 0 0 0 ${x + rx} ${yt} L${x + rb} ${yb} A${rb} ${ryB * (o.taper ?? 1)} 0 0 1 ${x - rb} ${yb} Z" fill="url(#${gk})" ${ol}/>` + el(x, yt, rx, ryT, o.rim || shade(c, .3), ol) + (o.soil ? el(x, yt + ryT * .1, rx * .82, ryT * .7, o.soil) : '') }
// 잎 하나(로컬 cm 좌표 → 화면): 잎맥을 기준으로 밝은 쪽/그늘 쪽 두 톤 + 외곽선
function leafAt(T, bx, bh, ang, len, wid, c1, c2, w, curl = .12) {
  const tx = bx + Math.cos(ang) * len, th = bh + Math.sin(ang) * len, nx = -Math.sin(ang) * wid, nh = Math.cos(ang) * wid, mx = (bx + tx) / 2, mh = (bh + th) / 2 - len * curl;
  const P = (a, b) => T(a, b).map(v => v.toFixed(1)).join(' ');
  return `<path d="M${P(bx, bh)} Q${P(mx + nx, mh + nh)} ${P(tx, th)} Q${P(mx, mh)} ${P(bx, bh)} Z" fill="${c1}"/>` + `<path d="M${P(bx, bh)} Q${P(mx - nx, mh - nh)} ${P(tx, th)} Q${P(mx, mh)} ${P(bx, bh)} Z" fill="${c2}"/>`
    + `<path d="M${P(bx, bh)} Q${P(mx + nx, mh + nh)} ${P(tx, th)} Q${P(mx - nx, mh - nh)} ${P(bx, bh)} Z" fill="none" ${OL(w)}/>` + `<path d="M${P(bx, bh)} Q${P(mx, mh)} ${P(tx, th)}" fill="none" stroke="${shade(c1, .35)}" stroke-width="${(w * .6).toFixed(2)}" opacity=".8"/>` }
const billboard = (X, z) => { const u = uAt(z); return (lx, lh) => [VX + (X + lx) * u, O3.VY + (O3.HE - lh) * u] };
// 고무나무: 두툼한 타원 잎이 줄기 위쪽 2/3에서 사방으로, 잎마다 외곽선·두 톤·광택 점
function ficus(X, z, H, D, pot = '#f1ece3', seed = 1) {
  const R = rnd(seed), T = billboard(X, z), u = uAt(z), w = lw(z) * .8; let s = fshadow(X, z, 30, 26) + cyl(X, z, 21, 0, 36, pot, D, { taper: .8, soil: '#5a3d2e' });
  const P = (a, b) => T(a, b).map(v => v.toFixed(1)).join(' ');
  s += `<path d="M${P(0, 34)} Q${P(-5, H * .5)} ${P(2, H * .93)}" fill="none" stroke="#6b4a33" stroke-width="${(3 * u).toFixed(1)}" stroke-linecap="round"/>` + `<path d="M${P(-2, H * .45)} Q${P(-14, H * .6)} ${P(-18, H * .7)}" fill="none" stroke="#6b4a33" stroke-width="${(1.8 * u).toFixed(1)}" stroke-linecap="round"/>`;
  const L = []; for (let i = 0; i < 26; i++) { const t = i / 25, bh = H * (.38 + t * .58), side = R() < .5 ? -1 : 1, up = t > .85 ? 1.25 : .35 + R() * .8, ang = Math.PI / 2 - side * (Math.PI / 2 - up) + (R() - .5) * .3, len = 15 + R() * 6 - t * 3, back = R() < .4;
    L.push([bh, side * (1 + R() * 5) - (bh < H * .7 ? 8 : 0) * (side < 0), ang, len, len * (.42 + R() * .08), back]) }
  L.sort((a, b) => (b[5] - a[5]) || (a[0] - b[0]));
  for (const [bh, bx, ang, len, wid, back] of L) { s += leafAt(T, bx, bh, ang, len, wid, back ? '#3d8a5f' : '#5cb37a', back ? '#296548' : '#3d8a5f', w, .04);
    if (!back) { const [gx, gy] = T(bx + Math.cos(ang) * len * .55 - Math.sin(ang) * wid * .3, bh + Math.sin(ang) * len * .55 + Math.cos(ang) * wid * .3); s += el(gx, gy, 1.8 * u, 1 * u, '#ffffff', `opacity=".55" transform="rotate(${(-ang * 57.3).toFixed(0)} ${gx.toFixed(1)} ${gy.toFixed(1)})"`) } }
  return s }
// 몬스테라(앞쪽 큰 화분): 긴 잎자루 + 하트형 큰 잎, 갈라진 틈은 외곽선 색 선으로
function monstera(X, z, H, D, pot = '#f1ece3', seed = 2) {
  const R = rnd(seed), T = billboard(X, z), u = uAt(z), w = lw(z) * .85; let s = fshadow(X, z, 40, 34) + cyl(X, z, 26, 0, 42, pot, D, { taper: .82, soil: '#5a3d2e' });
  const P = (a, b) => T(a, b).map(v => v.toFixed(1)).join(' ');
  const lv = [[-.95, .62], [.9, .6], [-.45, .95], [.4, .9], [-.15, 1], [1.15, .4], [-1.2, .42], [.05, .78]];
  lv.sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]));
  for (const [dx, hh] of lv) { const bx = dx * 30 + (R() - .5) * 6, bh = 40 + (H - 60) * hh, L = 34 + R() * 10, Wd = L * .9, a = Math.atan2(.35 + hh * .4, dx) + (R() - .5) * .3, back = Math.abs(dx) > 1;
    s += `<path d="M${P(0, 40)} Q${P(bx * .4, bh * .9)} ${P(bx, bh)}" fill="none" stroke="${back ? '#2f6b45' : '#3f8a58'}" stroke-width="${(1.6 * u).toFixed(1)}"/>`;
    const dxa = Math.cos(a), dha = Math.sin(a), nx = -dha, nh = dxa, Q = (s1, t1) => P(bx + dxa * s1 * L + nx * t1 * Wd, bh + dha * s1 * L + nh * t1 * Wd);
    const c1 = back ? '#2f7a4f' : '#4aa36a', c2 = back ? '#225c3c' : '#2f7a4f';
    s += `<path d="M${Q(0, 0)} C${Q(-.18, .5)} ${Q(.45, .62)} ${Q(1, 0)} L${Q(0, 0)} Z" fill="${c1}"/><path d="M${Q(0, 0)} C${Q(-.18, -.5)} ${Q(.45, -.62)} ${Q(1, 0)} L${Q(0, 0)} Z" fill="${c2}"/>`;
    s += `<path d="M${Q(0, 0)} C${Q(-.18, .5)} ${Q(.45, .62)} ${Q(1, 0)} C${Q(.45, -.62)} ${Q(-.18, -.5)} ${Q(0, 0)} Z" fill="none" ${OL(w)}/>`;
    s += `<path d="M${Q(0, 0)} L${Q(.95, 0)}" stroke="${shade(c1, .35)}" stroke-width="${(w * .6).toFixed(2)}"/>`;
    for (const t of [.25, .45, .65]) for (const sg of [1, -1]) s += `<path d="M${Q(t + .06, sg * .4 * (1 - t * .5))} L${Q(t, sg * .1)}" stroke="${LN}" stroke-width="${(w * .75).toFixed(2)}" stroke-linecap="round"/>` }
  return s }
// 산세베리아(꼿꼿한 칼 모양 잎, 노란 테)
function snake(X, z, H, D, pot = '#3a3646', seed = 3) {
  const R = rnd(seed), T = billboard(X, z), w = lw(z) * .8; let s = fshadow(X, z, 20, 18) + cyl(X, z, 15, 0, 30, pot, D, { taper: .85, soil: '#4a3426' });
  for (let i = 0; i < 9; i++) { const bx = (i - 4) * 2.6, top = H * (.6 + R() * .4), lean = (i - 4) * (1.5 + R() * 2), wd = 3 + R() * 1.5; const P = (a, b) => T(a, b).map(v => v.toFixed(1)).join(' ');
    s += `<path d="M${P(bx - wd, 30)} Q${P(bx - wd * .8 + lean * .5, top * .6)} ${P(bx + lean, top)} Q${P(bx + wd * .8 + lean * .5, top * .6)} ${P(bx + wd, 30)} Z" fill="${i % 2 ? '#3f7f4e' : '#2f6a43'}" ${OL(w)}/>` + `<path d="M${P(bx + wd * .2, 30)} Q${P(bx + wd * .3 + lean * .5, top * .6)} ${P(bx + lean, top)}" fill="none" stroke="#c9d36a" stroke-width="${(.9 * uAt(z)).toFixed(2)}" opacity=".9"/>` }
  return s }
// 호접란(난초): 넓은 잎 3장 + 휘어진 꽃대 + 꽃 5~7송이, 하얀 도자기 화분
function orchid(X, z, D, col = '#ffffff', eye = '#d9468f', seed = 5) {
  const R = rnd(seed), T = billboard(X, z), u = uAt(z), w = lw(z) * .7; let s = fshadow(X, z, 9, 8, .18) + cyl(X, z, 7, 0, 12, '#fbfaf7', D, { taper: .85, soil: '#7a5a3a' });
  for (const [a, l] of [[2.7, 16], [.45, 15], [1.9, 13]]) s += leafAt(T, 0, 12, a, l, 4.2, '#3f8a5a', '#2a6644', w, .05);
  const P = (a, b) => T(a, b).map(v => v.toFixed(1)).join(' ');
  s += `<path d="M${P(0, 12)} Q${P(-2, 48)} ${P(10, 52)} T${P(24, 40)}" fill="none" stroke="#5e7a3a" stroke-width="${(.7 * u + .4).toFixed(2)}"/>` + `<path d="M${P(-1, 12)} L${P(-2, 44)}" stroke="#8a6a4a" stroke-width="${(.5 * u + .3).toFixed(2)}"/>`;
  const fl = [[-1, 44], [3, 50], [9, 52], [15, 49], [20, 45], [24, 40]];
  for (const [fx, fh] of fl) { const [cx, cy] = T(fx, fh), r = 3.6 * u; let p = '';
    for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * Math.PI * 2 / 5 + R() * .2, px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r * .9; p += el(px, py, r * .62, r * .5, col, `transform="rotate(${(a * 57.3).toFixed(0)} ${px.toFixed(1)} ${py.toFixed(1)})" ${OL(w * .7)}`) }
    s += p + el(cx, cy, r * .42, r * .38, eye, OL(w * .5)) + el(cx - r * .1, cy - r * .1, r * .14, r * .12, '#fff3a8') }
  return s }
// 책상: 상판(두께 3cm) + 양옆 다리판 + 가림판, 모니터·키보드·머그·서류·난초
function desk3(Xc, D, o = {}) {
  const z1 = O3.ZW - (o.back ?? 28), z0 = z1 - 72, W2 = (o.w ?? 150) / 2, X0 = Xc - W2, X1 = Xc + W2, top = o.top || '#f3eee6', leg = o.leg || '#9aa0ad';
  let s = fshadow(Xc, z0 + 40, W2 + 8, 40, .16);
  s += box(X0 + 4, X1 - 4, z1 - 6, z1 - 4, 22, 70, shade(leg, .25)) + box(X0, X0 + 4, z0 + 4, z1, 0, 70, leg) + box(X1 - 4, X1, z0 + 4, z1, 0, 70, leg) + box(X0, X1, z0, z1, 70, 73, top, { front: shade(top, -.08) });
  // 모니터 (24인치: 54×32cm)
  const mz = z1 - 18; s += box(Xc - 10, Xc + 10, mz - 9, mz + 3, 73, 74.5, '#3a3646') + box(Xc - 2.5, Xc + 2.5, mz, mz + 3, 74, 88, '#3a3646') + box(Xc - 27, Xc + 27, mz - 2.5, mz, 86, 118, '#25222e');
  const sc = [pj(Xc - 25.5, mz - 2.6, 87.5), pj(Xc + 25.5, mz - 2.6, 87.5), pj(Xc + 25.5, mz - 2.6, 116.5), pj(Xc - 25.5, mz - 2.6, 116.5)];
  const [sk, sd] = lg([['0', o.scr || '#bfe3ff'], ['1', o.scr2 || '#7fb6e8']]); D.push(sd); s += poly(sc, `url(#${sk})`);
  for (let i = 0; i < 4; i++) { const h = 112 - i * 6; s += poly([pj(Xc - 22, mz - 2.7, h), pj(Xc - 22 + [30, 38, 24, 34][i], mz - 2.7, h), pj(Xc - 22 + [30, 38, 24, 34][i], mz - 2.7, h - 2.2), pj(Xc - 22, mz - 2.7, h - 2.2)], '#ffffff', 'opacity=".75"') }
  s += box(Xc - 20, Xc + 20, z0 + 14, z0 + 28, 73, 74.6, '#e6e8ef') + box(Xc + 26, Xc + 34, z0 + 16, z0 + 24, 73, 74.5, '#ffffff');
  s += box(X0 + 10, X0 + 40, z0 + 10, z0 + 32, 73, 75, '#ffffff', { top: '#fbfaf7' }) + cyl(X1 - 26, z0 + 18, 4, 73, 83, o.mug || '#ff9a5a', D);
  if (o.orchid !== false) s += orchid0(X1 - 12, z1 - 14, D, o.seed || 5);
  return s }
const orchid0 = (X, z, D, seed, h = 73) => `<g transform="translate(0 ${(-h * uAt(z)).toFixed(1)})">${orchid(X, z, D, '#ffffff', '#d9468f', seed)}</g>`;
// 사무용 의자(등받이가 카메라 쪽): 바퀴 5발 + 가스 실린더 + 좌판 + 등받이
function chair3(Xc, z, c = '#3d4a66') {
  let s = fshadow(Xc, z, 30, 26, .2); const u = uAt(z), [bx, by] = pj(Xc, z, 3), w = lw(z);
  for (const [dx, dz] of [[-26, 8], [26, 8], [-16, -22], [16, -22], [0, 26]]) { const [ex, ey] = pj(Xc + dx, z + dz, 3); s += `<line x1="${bx}" y1="${by}" x2="${ex}" y2="${ey}" stroke="#2a2633" stroke-width="${(2.6 * u).toFixed(2)}" stroke-linecap="round"/>` + el(ex, ey + 1.5 * u, 2.6 * u, 2 * u, '#1d1a24') }
  s += box(Xc - 2.5, Xc + 2.5, z - 2.5, z + 2.5, 5, 42, '#8b90a0') + box(Xc - 25, Xc + 25, z - 23, z + 23, 42, 50, c) + box(Xc - 23, Xc + 23, z - 27, z - 21, 54, 104, c, { front: c });
  const [hx, hy] = pj(Xc, z - 27.2, 92); s += el(hx, hy, 12 * u, 2.2 * u, shade(c, .2), 'opacity=".7"'); // 등받이 하이라이트
  return s }
// 낮은 수납장 + 바인더
function cabinet(X0, X1, D, c = '#e9e4da') {
  const z1 = O3.ZW - 2, z0 = z1 - 45; let s = fshadow((X0 + X1) / 2, z0 + 20, (X1 - X0) / 2 + 4, 24, .14) + box(X0, X1, z0, z1, 0, 80, c);
  for (const h of [26, 53]) s += poly([pj(X0 + 2, z0 - .1, h), pj(X1 - 2, z0 - .1, h), pj(X1 - 2, z0 - .1, h + .8), pj(X0 + 2, z0 - .1, h + .8)], shade(c, -.25));
  let x = X0 + 4; const cols = ['#2f6fa8', '#d9534f', '#f0ad4e', '#5b8c6e', '#7a5a8a', '#efe3d6']; let i = 0; while (x < X0 + (X1 - X0) * .6) { const bw = 5 + (i % 3); s += box(x, x + bw, z0 + 8, z1 - 8, 80, 108 + (i % 2) * 4, cols[i % 6]); x += bw + .6; i++ }
  return s + orchid0((X0 + X1) / 2 + (X1 - X0) * .3, z0 + 22, D, 7, 80) }
function office3(o = {}) {
  const D = [], R = rnd(o.seed || 5), ZW = O3.ZW, FLy = pj(0, ZW, 0)[1], CH = 300; let s = '';
  const wallC = o.wall ? o.wall[0][1] : '#eef1f7', wall2 = o.wall ? o.wall[1][1] : '#dfe4ee', fl = o.floor || [['0', '#9aa1b5'], ['1', '#6c7389']], frame = o.frame || '#3a3f4c', ceil = o.ceil || '#f1f1ee';
  // 천장(높이 300cm): 60cm 텍스 격자 + 평판 조명 + 시스템 에어컨, 카메라 쪽으로 갈수록 어두워져 시선이 아래로
  const [ck, cd] = lg([['0', shade(ceil, -.22)], ['.55', shade(ceil, -.08)], ['1', ceil]]); D.push(cd);
  const yC = pj(0, ZW, CH)[1]; s += r(0, 0, W, yC + 1, `url(#${ck})`);
  const zs = []; for (let z = ZW; z > 70; z -= 60) zs.push(z);
  for (let k = -14; k <= 14; k++) { const [x1, y1] = pj(k * 60, ZW, CH), [x2, y2] = pj(k * 60, 70, CH); s += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${shade(ceil, -.16)}" stroke-width="1"/>` }
  for (const z of zs) { const y = pj(0, z, CH)[1]; s += r(0, y.toFixed(1), W, 1, shade(ceil, -.16)) }
  // 시스템 에어컨(84cm 정사각, 네 방향 토출구)
  for (const [X, z] of [[-420, 560], [420, 560], [-420, 260], [420, 260], [0, 410]]) { const P = [pj(X - 42, z + 42, CH), pj(X + 42, z + 42, CH), pj(X + 42, z - 42, CH), pj(X - 42, z - 42, CH)]; s += poly(P, shade(ceil, .3), `stroke="${shade(ceil, -.32)}" stroke-width="1.3"`);
    for (const [a0, a1, b0, b1] of [[-34, 34, 30, 36], [-34, 34, -36, -30]]) s += poly([pj(X + a0, z + b0, CH), pj(X + a1, z + b0, CH), pj(X + a1, z + b1, CH), pj(X + a0, z + b1, CH)], shade(ceil, -.38));
    for (const sg of [-1, 1]) s += poly([pj(X + sg * 30, z - 28, CH), pj(X + sg * 36, z - 28, CH), pj(X + sg * 36, z + 28, CH), pj(X + sg * 30, z + 28, CH)], shade(ceil, -.38)); }
  // 길게 이어진 매입 조명: 소실점으로 모이는 빛줄기 (시선을 창 쪽으로)
  for (const X of [-660, -240, 240, 660]) { const P = [pj(X - 9, ZW - 40, CH), pj(X + 9, ZW - 40, CH), pj(X + 9, 90, CH), pj(X - 9, 90, CH)]; s += poly(P, '#ffffff', `stroke="${shade(ceil, -.28)}" stroke-width="1.2"`);
    const G = [pj(X - 30, ZW - 40, CH), pj(X + 30, ZW - 40, CH), pj(X + 30, 90, CH), pj(X - 30, 90, CH)]; s += poly(G, '#ffffff', 'opacity=".22"') }
  s += r(0, yC - 2, W, 5, shade(wallC, -.14)); // 몰딩
  // 뒷벽 + 굽도리
  const [wk, wd] = lg([['0', wallC], ['1', wall2]]); D.push(wd); s += r(0, yC + 2, W, FLy - yC - 2, `url(#${wk})`);
  // 출입문 (100×210cm) + 비상구 표시(그림만)
  const dX = xW(145); s += wr(dX - 56, dX + 56, 0, 218, shade(frame, .1), OL(1.6)) + wr(dX - 50, dX + 50, 0, 210, o.door || '#b98a5e', OL(1.6)) + wr(dX + 22, dX + 32, 60, 180, '#cfe6f5', OL(1.2)) + wr(dX - 42, dX - 30, 96, 103, '#d9dce4', OL(1.2));
  s += wr(dX - 20, dX + 20, 232, 250, '#2f9a64', OL(1.2)) + wr(dX - 13, dX - 4, 235, 247, '#ffffff');
  // 씻플랜 일정판(120×90cm, 다섯 색 자석) + 수납장 + 정수기
  const bX = xW(330); s += wr(bX - 64, bX + 64, 104, 200, '#c9ced8', OL(1.6)) + wr(bX - 60, bX + 60, 108, 196, '#ffffff');
  for (let i = 1; i < 7; i++) s += wr(bX - 60 + i * 17.1, bX - 59.4 + i * 17.1, 108, 189, '#d6dae3');
  s += wr(bX - 60, bX + 60, 189, 196, o.acc || '#ffb627'); const mag = ['#3a7bd5', '#e0485a', '#ff9a3d', '#9a6b4a', '#9a6bd5'];
  for (let i = 0; i < 16; i++) { const cx = bX - 52 + (i % 7) * 17.1 + 4, h = 176 - Math.floor(i / 7) * 22 - (i % 3) * 5; s += wr(cx - 5, cx + 5, h - 4, h + 4, mag[i % 5], OL(1)) }
  s += cabinet(bX - 62, bX + 62, D, o.cab || '#e9e4da');
  const pX = xW(412); s += fshadow(pX, ZW - 22, 22, 18, .16) + box(pX - 15, pX + 15, ZW - 38, ZW - 6, 0, 105, '#f4f5f8') + box(pX - 15, pX + 15, ZW - 38.2, ZW - 36, 62, 92, '#dfe3ea') + box(pX - 6, pX + 6, ZW - 40, ZW - 38, 70, 74, '#5a6b8a') + cyl(pX, ZW - 22, 12, 105, 150, '#bfe3f5', D, { rim: '#e6f6ff' });
  // 통창 (바닥~천장, 5칸) — 사진 지평선을 눈높이(238cm)에 맞춰 바깥 풍경도 같은 원근
  const gX0 = xW(440), gX1 = xW(1040), [gx0, gy0] = pj(gX0, ZW, 290), [gx1, gy1] = pj(gX1, ZW, 4), gw = gx1 - gx0, cp = id('c');
  D.push(`<clipPath id="${cp}">${r(gx0, gy0, gw, gy1 - gy0, '#000')}</clipPath>`);
  const vk = o.view || 'city-day';
  if (PH[vk]) { const hz = { 'city-day': .4, 'sea-day': .41, 'harbor-sunset': .52, 'mount-day': .5 }[vk] ?? .45; const ih = Math.max(gw * 9 / 16, (O3.VY - gy0) / hz, (gy1 - O3.VY) / (1 - hz)) * 1.03, iw = ih * 16 / 9, iy = O3.VY - hz * ih;
    s += `<g clip-path="url(#${cp})"><image href="${PH[vk]}" x="${(gx0 + gw / 2 - iw / 2).toFixed(1)}" y="${iy.toFixed(1)}" width="${iw.toFixed(1)}" height="${ih.toFixed(1)}" preserveAspectRatio="none"/></g>` }
  else { const v = view(vk, gx0, gy0, gw, gy1 - gy0, R); D.push(v.d); s += `<g clip-path="url(#${cp})">${v.s}</g>` }
  const [gk, gd] = lg([['0', '#ffffff', .2], ['.5', '#ffffff', .04], ['1', '#dff1ff', .14]]); D.push(gd); s += r(gx0, gy0, gw, gy1 - gy0, `url(#${gk})`);
  for (let i = 0; i < 3; i++) { const sx = gx0 + gw * (.1 + i * .33); s += pa(`M${sx} ${gy0} L${sx + 34} ${gy0} L${sx - 26} ${gy1} L${sx - 60} ${gy1} Z`, '#ffffff', 'opacity=".1"') }
  for (let k = 0; k <= 5; k++) { const X = gX0 + (gX1 - gX0) * k / 5; s += wr(X - 2.5, X + 2.5, 0, 292, frame, OL(1.2)) }
  s += wr(gX0 - 3, gX1 + 3, 288, 296, frame, OL(1.2)) + wr(gX0 - 3, gX1 + 3, 0, 6, frame, OL(1.2)) + wr(gX0, gX1, 96, 99, frame, 'opacity=".5"');
  // 회의실: 유리벽 너머 깊이 3m 방 (열린 곳만 보이도록 잘라냄) + 실적 화면 + 테이블·의자, 유리 위 상인방에 지점 간판
  const mX0 = xW(1062), mX1 = xW(1372), ZB = ZW + 300, mi = o.mroom || shade(wallC, -.05), mc = id('c'), [mx0, my0] = pj(mX0, ZW, 242), [mx1, my1] = pj(mX1, ZW, 0);
  D.push(`<clipPath id="${mc}">${r(mx0, my0, mx1 - mx0, my1 - my0, '#000')}</clipPath>`);
  let m = poly([pj(mX0 - 200, ZW, 0), pj(mX1, ZW, 0), pj(mX1, ZB, 0), pj(mX0 - 200, ZB, 0)], shade(fl[0][1], .12)) + poly([pj(mX1, ZW, 0), pj(mX1, ZB, 0), pj(mX1, ZB, CH), pj(mX1, ZW, CH)], shade(mi, -.12)) + wr(mX0 - 200, mX1, 0, CH, mi, '', ZB);
  const tvX = mX0 + (mX1 - mX0) * .62; m += wr(tvX - 70, tvX + 70, 105, 185, '#25222e', OL(1.4), ZB) + wr(tvX - 66, tvX + 66, 109, 181, '#ffffff', '', ZB);
  for (let i = 0; i < 6; i++) { const bh = 12 + R() * 45; m += wr(tvX - 56 + i * 19.5, tvX - 43 + i * 19.5, 114, 114 + bh, ['#2fd6a0', '#2f6fa8', '#ffb627'][i % 3], '', ZB) }
  m += `<polyline points="${[0, 1, 2, 3, 4].map(i => pj(tvX - 54 + i * 27, ZB, 150 + i * 5 + R() * 10).map(v => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="#ff2e88" stroke-width="2"/>`;
  const tz0 = ZW + 90, tz1 = ZW + 200; m += box(tvX - 100, tvX + 100, tz0, tz1, 70, 74, o.mtable || '#f3eee6', { w: 1.3 }) + box(tvX - 5, tvX + 5, tz0 + 50, tz0 + 60, 0, 70, '#9aa0ad', { w: 1.2 });
  for (const dx of [-65, 0, 65]) m += box(tvX + dx - 21, tvX + dx + 21, tz0 - 26, tz0 - 20, 48, 96, o.chair || '#3d4a66', { w: 1.2 });
  s += `<g clip-path="url(#${mc})">${m}</g>` + poly([pj(mX0, ZW, 0), pj(mX1, ZW, 0), pj(mX1, ZW, 242), pj(mX0, ZW, 242)], o.glass || '#cfe8f7', 'opacity=".32"') + wr(mX0, mX1, 92, 128, '#ffffff', 'opacity=".5"');
  s += wr(mX0 - 4, mX1 + 4, 242, CH, shade(wallC, -.06), OL(1.4)); // 상인방
  const sgn = o.sign || (rr(1150, 360, 340, 80, 10, '#2c3a66') + pa('M1320 368 Q1324 396 1352 400 Q1324 404 1320 432 Q1316 404 1288 400 Q1316 396 1320 368 Z', '#ffd25e') + r(1190, 398, 80, 4, '#8fa3d9') + r(1370, 398, 80, 4, '#8fa3d9'));
  { const sX = (mX0 + mX1) / 2, [sx0, sy0] = pj(sX - 80, ZW, 290), [sx1] = pj(sX + 80, ZW, 290), k = (sx1 - sx0) / 340; s += `<g transform="translate(${(sx0 - 1150 * k).toFixed(1)} ${(sy0 - 360 * k).toFixed(1)}) scale(${k.toFixed(3)})">${sgn}</g>` }
  for (const X of [mX0, (mX0 * 2 + mX1) / 3, (mX0 + mX1 * 2) / 3, mX1]) s += wr(X - 2.2, X + 2.2, 0, 242, frame, OL(1.2));
  s += wr(mX0 + 6, mX0 + 9, 80, 120, '#d9dce4', OL(1));
  // 꾸미기: 전신 거울 + 사물함
  const rX = xW(1428); s += wr(rX - 30, rX + 30, 20, 190, o.acc2 || '#c9a227', OL(1.6)) + wr(rX - 25, rX + 25, 25, 185, '#cfe4f2') + poly([pj(rX - 18, ZW, 40), pj(rX - 4, ZW, 40), pj(rX + 18, ZW, 170), pj(rX + 4, ZW, 170)], '#ffffff', 'opacity=".45"');
  const lc = o.locker || '#b9c3d6', lX0 = xW(1478), lX1 = xW(1600); s += box(lX0, lX1, ZW - 50, ZW - 2, 0, 190, lc);
  for (let X = lX0 + 40; X < lX1 - 5; X += 40) s += poly([pj(X, ZW - 50.2, 4), pj(X + .8, ZW - 50.2, 4), pj(X + .8, ZW - 50.2, 186), pj(X, ZW - 50.2, 186)], shade(lc, -.3));
  for (const h of [63, 126]) s += poly([pj(lX0, ZW - 50.2, h), pj(lX1, ZW - 50.2, h), pj(lX1, ZW - 50.2, h + .8), pj(lX0, ZW - 50.2, h + .8)], shade(lc, -.3));
  // 바닥: 120cm 카펫 타일(결 방향이 엇갈려 두 톤) + 원근 줄눈 + 창에서 들어온 빛
  const [fk, fd] = lg(fl); D.push(fd); s += r(0, FLy, W, H - FLy, `url(#${fk})`);
  for (let z = ZW; z > 330; z -= 120) for (let k = -12; k < 12; k++) if ((k + Math.round(z / 120)) % 2) s += poly([pj(k * 120, z, 0), pj(k * 120 + 120, z, 0), pj(k * 120 + 120, z - 120, 0), pj(k * 120, z - 120, 0)], '#ffffff', 'opacity=".045"');
  for (let k = -24; k <= 24; k++) { const [x1, y1] = pj(k * 60, ZW, 0), [x2, y2] = pj(k * 60, 200, 0); s += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#ffffff" stroke-opacity=".08" stroke-width="1.1"/>` }
  for (let z = ZW - 60; z > 220; z -= 60) { const y = pj(0, z, 0)[1]; s += r(0, y.toFixed(1), W, 1.1, '#ffffff', 'opacity=".08"') }
  const [lk, ld] = lg([['0', o.light || '#fffbe8', .34], ['1', o.light || '#fffbe8', 0]]); D.push(ld); s += poly([pj(gX0, ZW, 0), pj(gX1, ZW, 0), pj(gX1 + 90, ZW - 330, 0), pj(gX0 + 90, ZW - 330, 0)], `url(#${lk})`);
  s += r(0, FLy - 7, W, 7, shade(wallC, -.22)) + r(0, FLy, W, 4, '#2a2340', 'opacity=".12"');
  // 창 앞 낮은 선반(38cm) → 책상·의자 (오른쪽 책상이 '내 책상')
  s += box(gX0 + 6, gX1 - 6, ZW - 26, ZW - 3, 0, 38, o.cab || '#e9e4da');
  const dk = { top: o.desk, leg: o.leg, mug: o.acc };
  s += desk3(xW(600), D, { ...dk, seed: 11 }) + desk3(xW(830), D, { ...dk, seed: 12, mug: '#7fd0ff' });
  s += chair3(xW(600), ZW - 120, o.chair) + chair3(xW(830), ZW - 120, o.chair);
  // 화분: 창과 회의실 사이 고무나무, 문 옆·거울 옆 산세베리아, 앞쪽 양 끝 몬스테라 (모두 캐릭터가 서는 줄보다 뒤)
  s += ficus(xW(1050), ZW - 40, 150, D, o.pot || '#f1ece3', 2) + snake(xW(222), ZW - 30, 92, D, '#3a3646', 4) + snake(xW(1388), ZW - 34, 82, D, o.pot || '#f1ece3', 6);
  s += monstera(-700, 690, 120, D, o.pot || '#f1ece3', 8) + monstera(700, 690, 115, D, o.pot || '#f1ece3', 9);
  return assemble([{ s, d: D.join('') }, ...(o.extra || []), vign()]);
}

const SC = {
  cafe() {
    const b = room({ seed: 3, wall: [['0', '#5a3b2c'], ['1', '#8a5e44']], wainscot: '#4a2f22', trim: '#c79a6b', floor: [['0', '#a06d4a'], ['1', '#6b4530']], fline: '#3a2216', flo: .18,
      win: [{ v: 'cafe-day', x: 90, y: 110, w: 420, h: 330, cols: 2, frame: '#2a1a12' }, { v: 'cafe-day', x: 1090, y: 110, w: 420, h: 330, cols: 2, frame: '#2a1a12' }] });
    const R = b.R; let s = '';
    // 에스프레소 바 + 메뉴판(그림만)
    s += rr(600, 120, 400, 190, 10, '#2a1a12') + r(620, 140, 360, 150, '#3b2a20') + [0, 1, 2, 3, 4].map(i => r(640, 160 + i * 26, 140 + R() * 120, 8, '#ffd9a0', 'opacity=".7"')).join('') + el(920, 210, 36, 36, '#ffd9a0', 'opacity=".3"');
    s += shelf(610, 360, 380, '#c79a6b', R) + r(560, 440, 480, 160, '#3b2418') + r(560, 430, 480, 18, '#c79a6b') + rr(870, 380, 80, 50, 8, '#c9ced8') + r(900, 360, 20, 20, '#17151f');
    for (let i = 0; i < 4; i++) s += el(610 + i * 40, 422, 12, 8, '#f4ede2');
    s += plant(60, 600, 1.4) + plant(1540, 600, 1.4);
    // 앞쪽 테이블 둘 (가장자리)
    for (const tx of [210, 1390]) s += shadow(tx, 840, 120) + el(tx, 700, 130, 26, '#f4ede2') + el(tx, 708, 130, 26, '#cbb79f') + r(tx - 8, 708, 16, 120, '#2a2633') + el(tx, 830, 60, 10, '#2a2633') + rr(tx - 40, 670, 22, 26, 4, '#ffffff') + rr(tx + 20, 672, 22, 24, 4, '#ffffff');
    const L = [pendant(380, 230), pendant(800, 90, '#ffd9a0', '#c79a6b'), pendant(1220, 230)];
    return assemble([b, s, rays(120, 260, '#ffe2b0', .16), rays(1110, 260, '#ffe2b0', .12), ...L, vign()]);
  },
  home() {
    const b = room({ seed: 11, wall: [['0', '#e9dccb'], ['1', '#d9c6ae']], floor: [['0', '#c79a6b'], ['1', '#8a5e44']], fline: '#5a3b2c', flo: .15, rug: ['#f2e6d8', '#d9c6ae'],
      win: [{ v: 'city-night', x: 980, y: 90, w: 520, h: 420, cols: 2, frame: '#ffffff', sill: false }] });
    const R = b.R; let s = '';
    s += r(960, 60, 30, 540, '#c9b8a8') + r(1490, 60, 30, 540, '#c9b8a8'); // 커튼
    s += pa('M940 60 Q980 300 950 600 L1010 600 Q1000 300 1010 60 Z', '#b3a190') + pa('M1480 60 Q1500 300 1490 600 L1550 600 Q1560 300 1540 60 Z', '#b3a190');
    s += frame(150, 140, 220, 150, '#9fc4ff', '#5b8c6e') + frame(400, 180, 120, 90, '#ffd9a0', '#c79a6b');
    s += shelf(130, 400, 420, '#8a5e44', R) + r(130, 410, 420, 190, '#a77a58') + r(140, 430, 195, 160, '#b88a66') + r(345, 430, 195, 160, '#b88a66') + el(330, 510, 6, 6, '#3a2f2a') + el(355, 510, 6, 6, '#3a2f2a');
    s += rr(160, 330, 160, 70, 6, '#17151f') + r(168, 338, 144, 54, '#26315e'); // TV
    s += sofa(560, 620, 480, '#6b7fa8', '#7d92bd');
    s += shadow(800, 830, 160) + rr(640, 770, 320, 22, 8, '#8a5e44') + r(660, 792, 12, 40, '#5a3b2c') + r(928, 792, 12, 40, '#5a3b2c') + rr(700, 748, 40, 22, 4, '#ffffff') + rr(840, 752, 90, 16, 4, '#ffb627');
    s += plant(1560, 640, 1.2, '#c9b8a8');
    const [lk, ld] = rg([['0', '#ffd98a', .5], ['1', '#ffd98a', 0]]); s += r(500, 330, 8, 270, '#3a2f2a') + pa('M470 340 L540 340 L524 290 L486 290 Z', '#f4ede2') + el(505, 360, 200, 180, `url(#${lk})`);
    return assemble([b, { d: ld, s }, vign()]);
  },
  office(o = {}) { return office3(o) }, // 비전본부 (인천 구월동 고층)
  ocean() { // 부산 오션 지점: 바다가 보이는 라운지
    return SC.office({ seed: 21, view: 'sea-day', wall: [['0', '#f2f7fb'], ['1', '#dbe8f2']], floor: [['0', '#c9d6e3'], ['1', '#8fa3ba']], frame: '#2f6fa8', glass: '#d6f0ff',
      sign: rr(1150, 360, 340, 80, 10, '#2f6fa8') + `<path d="M1180 410 q20 -24 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0" stroke="#bfe6ff" stroke-width="6" fill="none"/>` });
  },
  woori() { // 부산 우리 지점: 항구 언덕 노을, 따뜻한 나무
    return SC.office({ seed: 31, view: 'harbor-sunset', wall: [['0', '#f3e3cf'], ['1', '#e3c9a8']], floor: [['0', '#b88a66'], ['1', '#7a5236']], frame: '#6b432c', glass: '#ffe6c9',
      sign: rr(1150, 360, 340, 80, 10, '#c0533a') + [0, 1, 2].map(i => el(1230 + i * 90, 400, 26, 26, '#ffd9a0')).join(''), light: '#ffcf96', desk: '#f6e7d2', ceil: '#f6ece0', door: '#8a5a3c' });
  },
  suit() { // 광주 수트 지점: 네이비·골드 / 무등산 같은 먼 산
    return SC.office({ seed: 41, view: 'mount-day', wall: [['0', '#2b3352'], ['1', '#1d2440']], floor: [['0', '#4a4256'], ['1', '#2a2633']], frame: '#c9a227', glass: '#8fa3c9', ceil: '#323a5a', cab: '#3a4366', locker: '#4a5578', door: '#5a4a3a', mroom: '#273050',
      sign: rr(1150, 360, 340, 80, 10, '#c9a227') + pa('M1290 375 l30 0 l-15 50z', '#1d2440') + r(1300, 375, 10, 12, '#ffffff') });
  },
  construction() {
    const R = rnd(51); let s = '', d = '';
    const [sk, sd] = lg([['0', '#6fb2ff'], ['.8', '#d7ecff'], ['1', '#fff1d6']]); d += sd; s += r(0, 0, W, FL + 40, `url(#${sk})`);
    for (let i = 0; i < 4; i++) s += el(200 + i * 380, 100 + R() * 80, 90, 24, '#fff', 'opacity=".8"');
    // 먼 빌딩
    let cx = 0; while (cx < W) { const bw = 60 + R() * 90, bh = 120 + R() * 180; s += r(cx, FL - bh, bw, bh, '#b8c8dc'); cx += bw + 10 }
    // 철골 건물
    const bx = 380, by = 180, bw = 700; for (let i = 0; i <= 7; i++) s += r(bx + i * bw / 7 - 6, by, 12, FL - by, '#c0533a'); for (let j = 0; j <= 6; j++) s += r(bx, by + j * (FL - by) / 6 - 5, bw, 10, '#c0533a');
    for (let i = 0; i < 7; i++) for (let j = 0; j < 6; j++) if (R() < .35) s += `<line x1="${bx + i * bw / 7}" y1="${by + j * (FL - by) / 6}" x2="${bx + (i + 1) * bw / 7}" y2="${by + (j + 1) * (FL - by) / 6}" stroke="#a8442f" stroke-width="5"/>`;
    for (let j = 3; j < 6; j++) s += r(bx, by + j * (FL - by) / 6 + 5, bw, (FL - by) / 6 - 10, '#8fa3ba', 'opacity=".5"');
    // 타워크레인
    s += r(1180, 60, 22, FL - 60, '#ffb627') + r(900, 60, 640, 18, '#ffb627') + r(1500, 78, 50, 40, '#3a3f4c') + r(1150, 40, 80, 40, '#ffb627') + `<line x1="980" y1="78" x2="980" y2="300" stroke="#3a3f4c" stroke-width="3"/>` + r(950, 300, 60, 24, '#5a6072');
    for (let i = 0; i < 20; i++) s += `<line x1="${1180}" y1="${80 + i * 26}" x2="${1202}" y2="${93 + i * 26}" stroke="#c98a12" stroke-width="3"/>`;
    // 바닥: 흙 + 펜스
    const [gk, gd] = lg([['0', '#c9a27e'], ['1', '#8a6a4c']]); d += gd; s += r(0, FL, W, H - FL, `url(#${gk})`);
    for (let i = 0; i < 60; i++) s += el(R() * W, FL + 20 + R() * 280, 6 + R() * 14, 3, '#6b4f38', 'opacity=".4"');
    s += r(0, FL - 120, 330, 120, '#e9eef7') + r(1250, FL - 120, 350, 120, '#e9eef7') + [0, 1, 2, 3, 4, 5].map(i => r(i * 60, FL - 120, 6, 120, '#c9ced8')).join('') + r(0, FL - 70, 330, 20, '#2f6fa8') + r(1250, FL - 70, 350, 20, '#2f6fa8');
    // 현장 사무실 컨테이너
    s += r(60, FL - 170, 260, 130, '#4a7fc1') + r(80, FL - 140, 70, 50, '#cfe3f2') + r(180, FL - 140, 50, 100, '#2f4b9a') + r(60, FL - 175, 260, 8, '#2f4b9a');
    // 라바콘·바리케이드
    for (const [x, y] of [[300, 780], [1300, 800], [1420, 760]]) s += pa(`M${x - 22} ${y} L${x + 22} ${y} L${x + 6} ${y - 70} L${x - 6} ${y - 70} Z`, '#ff7a2e') + r(x - 14, y - 46, 28, 10, '#fff') + r(x - 30, y, 60, 8, '#ff7a2e');
    s += r(80, 700, 220, 16, '#ffb627') + [0, 1, 2, 3, 4].map(i => pa(`M${90 + i * 44} 700 l22 0 l-10 16 l-22 0z`, '#17151f')).join('') + r(100, 716, 8, 60, '#3a3646') + r(270, 716, 8, 60, '#3a3646');
    // 자재 더미
    s += [0, 1, 2, 3].map(i => r(1320, 650 - i * 14, 220, 12, '#a77a58')).join('');
    return assemble([{ s, d }, vign()]);
  },
  train() { // KTX 객실
    const b = room({ seed: 61, wall: [['0', '#e3e7ef'], ['1', '#c9ced8']], ceil: [['0', '#f4f6fb'], ['1', '#dde2ec']], floor: [['0', '#4a5068'], ['1', '#2a2f40']], fline: '#000', flo: .2,
      win: [{ v: 'fields-day', x: 80, y: 150, w: 400, h: 280, cols: 1, frame: '#9aa3b5', sill: false }, { v: 'fields-day', x: 600, y: 150, w: 400, h: 280, cols: 1, frame: '#9aa3b5', sill: false }, { v: 'fields-day', x: 1120, y: 150, w: 400, h: 280, cols: 1, frame: '#9aa3b5', sill: false }] });
    let s = '';
    for (let i = 0; i < 6; i++) s += r(60 + i * 260, 40, 160, 14, '#ffffff');
    s += r(0, 70, W, 40, '#b8c0d0') + r(0, 108, W, 4, '#8a93a6'); // 짐칸
    for (const x of [40, 560, 1080]) for (const k of [0, 1]) { const sx = x + k * 240; s += rr(sx, 470, 200, 150, 30, '#2f4b9a') + rr(sx + 20, 440, 160, 60, 20, '#3a5ea8') + r(sx + 60, 450, 80, 20, '#ffffff', 'opacity=".9"') }
    s += rr(-60, 560, 300, 340, 40, '#2f4b9a') + rr(1360, 560, 300, 340, 40, '#2f4b9a') + rr(-40, 520, 260, 90, 30, '#3a5ea8') + rr(1380, 520, 260, 90, 30, '#3a5ea8');
    return assemble([b, s, vign()]);
  },
  hospital() {
    const b = room({ seed: 71, wall: [['0', '#f4fbf9'], ['1', '#dcefeb']], wainscot: '#bfe3da', trim: '#ffffff', floor: [['0', '#e3ece9'], ['1', '#b9c9c4']], tiles: 1, fline: '#5a8a80', flo: .12,
      win: [{ v: 'trees-day', x: 1100, y: 110, w: 420, h: 300, cols: 3, frame: '#ffffff' }] });
    let s = '';
    s += rr(300, 380, 560, 220, 16, '#ffffff') + r(300, 380, 560, 30, '#2fb5a0') + rr(320, 440, 520, 20, 6, '#e3ece9') + rr(500, 300, 200, 60, 8, '#2fb5a0') + r(585, 312, 30, 36, '#ffffff') + r(570, 327, 60, 8, '#ffffff');
    s += rr(560, 420, 60, 40, 4, '#17151f');
    for (let i = 0; i < 4; i++) s += rr(60 + i * 60, 520, 54, 70, 10, '#2fb5a0') + rr(60 + i * 60, 500, 54, 40, 10, '#3fc8b2');
    s += plant(980, 600, 1.2, '#ffffff') + plant(1560, 880, 1.5, '#ffffff') + plant(50, 880, 1.5, '#ffffff');
    s += r(80, 150, 240, 300, '#ffffff') + r(100, 170, 200, 20, '#2fb5a0') + [0, 1, 2, 3, 4, 5].map(i => r(100, 210 + i * 34, 120 + (i % 3) * 30, 10, '#bfe3da')).join('');
    return assemble([b, s, rays(1110, 300, '#ffffff', .18), vign()]);
  },
  market() {
    const R = rnd(81); let s = '', d = '';
    const [sk, sd] = lg([['0', '#2b2d6b'], ['.6', '#8a5fa8'], ['1', '#ffb08a']]); d += sd; s += r(0, 0, W, FL, `url(#${sk})`);
    s += r(0, 0, W, 90, '#3a2f2a') + [0, 1, 2, 3, 4, 5, 6, 7].map(i => r(i * 210, 0, 12, FL, '#4a3a30')).join(''); // 아케이드 지붕
    for (let i = 0; i < 5; i++) { const x = 20 + i * 320, c = ['#d9534f', '#2f6fa8', '#5b8c6e', '#f0ad4e', '#7a5a8a'][i]; s += pa(`M${x} 260 L${x + 300} 260 L${x + 280} 330 L${x + 20} 330 Z`, c) + [0, 1, 2, 3, 4].map(k => pa(`M${x + 20 + k * 52} 330 l52 0 l-26 22z`, c)).join('') + r(x + 20, 330, 260, 200, '#5a3b2c', 'opacity=".6"') + r(x + 10, 520, 280, 80, '#8a5e44');
      for (let k = 0; k < 14; k++) s += el(x + 30 + (k % 7) * 38, 530 + Math.floor(k / 7) * 26, 16, 12, ['#ff6b4a', '#ffd25e', '#7fc24a', '#ff9a3d', '#c04a7a'][(k + i) % 5]); }
    for (let i = 0; i < 12; i++) { const lx = 60 + i * 135, ly = 130 + (i % 2) * 30; const [lk, ld] = rg([['0', '#ffcf6b', .7], ['1', '#ff9a3d', 0]]); d += ld; s += el(lx, ly + 40, 70, 60, `url(#${lk})`) + r(lx - 1, 90, 2, ly - 70, '#3a2f2a') + el(lx, ly, 18, 24, '#ff5a3d') + r(lx - 10, ly - 26, 20, 6, '#3a2f2a') }
    const [gk, gd] = lg([['0', '#8a7f78'], ['1', '#4a423e']]); d += gd; s += r(0, FL, W, H - FL, `url(#${gk})`);
    for (let i = 0; i < 18; i++) s += `<line x1="${VX + (i - 9) * 40}" y1="${FL}" x2="${VX + (i - 9) * 200}" y2="${H}" stroke="#000" stroke-opacity=".1" stroke-width="2"/>`;
    for (const x of [140, 1460]) s += r(x - 70, 700, 140, 90, '#c79a6b') + r(x - 70, 690, 140, 14, '#8a5e44') + [0, 1, 2, 3].map(k => el(x - 45 + k * 30, 690, 14, 12, ['#ff6b4a', '#7fc24a', '#ffd25e', '#ff9a3d'][k])).join('');
    return assemble([{ s, d }, vign()]);
  },
  seminar() {
    const b = room({ seed: 91, wall: [['0', '#f4f1ea'], ['1', '#e3ddd0']], ceil: [['0', '#d9d3c7'], ['1', '#ece7dc']], floor: [['0', '#9aa3b5'], ['1', '#5a6072']], tiles: 1, fline: '#ffffff', flo: .14,
      win: [{ v: 'trees-day', x: 1240, y: 110, w: 300, h: 380, cols: 2, frame: '#ffffff' }] });
    const R = b.R; let s = '';
    s += r(380, 90, 760, 400, '#3a3f4c') + r(396, 106, 728, 368, '#ffffff') + r(430, 140, 300, 24, '#2f4b9a') + board(780, 180, 300, 200, R) + [0, 1, 2, 3].map(i => r(430, 200 + i * 40, 280 - i * 30, 12, '#9aa3b5')).join('');
    s += r(740, 70, 40, 20, '#17151f');
    for (const x of [60, 1250]) for (let k = 0; k < 2; k++) s += desk(x + k * 0, 640 + k * 0, 290, 0, '#e9dccb');
    s += rr(560, 520, 120, 80, 8, '#5a3b2c') + r(600, 500, 40, 24, '#17151f');
    s += plant(1180, 600, 1, '#f4f1ea');
    return assemble([b, s, rays(1250, 260, '#ffffff', .16), vign()]);
  },
  street() { // 도심 광장 (저녁)
    const R = rnd(101); let s = '', d = '';
    const [sk, sd] = lg([['0', '#26315e'], ['.6', '#7a5fa8'], ['1', '#ffb08a']]); d += sd; s += r(0, 0, W, FL, `url(#${sk})`);
    const tower = (x, w, h, c, wc) => { let o = r(x, FL - h, w, h, c); for (let yy = FL - h + 16; yy < FL - 20; yy += 22) for (let xx = x + 10; xx < x + w - 14; xx += 18) o += r(xx, yy, 10, 12, wc, `opacity="${R() < .55 ? .9 : .25}"`); return o };
    let cx = -20; while (cx < W) { const bw = 80 + R() * 90; s += tower(cx, bw, 160 + R() * 160, '#3a3f6c', '#ffd98a'); cx += bw + 6 }
    s += tower(600, 400, 520, '#2b3352', '#bfe0ff') + r(600, FL - 520, 400, 16, '#c9ced8') + r(740, FL - 120, 120, 120, '#ffe7b0', 'opacity=".85"') + r(798, FL - 120, 4, 120, '#2b3352');
    const [gk, gd] = lg([['0', '#8f8aa0'], ['1', '#4a4560']]); d += gd; s += r(0, FL, W, H - FL, `url(#${gk})`);
    for (let i = 0; i < 9; i++) s += r(0, FL + 18 + i * i * 4, W, 2, '#ffffff', 'opacity=".08"');
    for (const x of [170, 1430]) { const [lk, ld] = rg([['0', '#ffe2a0', .6], ['1', '#ffe2a0', 0]]); d += ld; s += r(x - 4, 330, 8, 420, '#2a2633') + el(x, 330, 26, 12, '#ffe2a0') + el(x, 420, 150, 160, `url(#${lk})`) }
    for (const x of [380, 1220]) s += el(x, 520, 80, 90, '#3f7a55') + el(x - 30, 560, 60, 60, '#4f8a62') + r(x - 8, 560, 16, 60, '#5a3b2c') + rr(x - 60, 600, 120, 30, 6, '#8a7f78');
    s += rr(1300, 720, 220, 20, 6, '#8a5e44') + r(1320, 740, 10, 50, '#2a2633') + r(1490, 740, 10, 50, '#2a2633');
    return assemble([{ s, d }, vign()]);
  },
  beach() { // 해변 산책로 (부산)
    const R = rnd(111); let s = '', d = '';
    const v = view('sea-sunset', 0, 0, W, FL + 60, R); d += v.d; s += v.s;
    const [gk, gd] = lg([['0', '#f3dcb0'], ['1', '#d9b98a']]); d += gd; s += pa(`M0 ${FL} Q${W / 2} ${FL - 30} ${W} ${FL} L${W} ${H} L0 ${H} Z`, `url(#${gk})`);
    s += r(0, FL + 70, W, 60, '#b88a66') + [...Array(40)].map((_, i) => r(i * 40, FL + 70, 3, 60, '#8a5e44', 'opacity=".5"')).join('');
    for (const [x, c] of [[180, '#ff5a6a'], [1420, '#18a0dc']]) s += r(x - 3, 420, 6, 300, '#f4f1ea') + pa(`M${x - 150} 440 Q${x} 340 ${x + 150} 440 Z`, c) + [0, 1, 2].map(k => pa(`M${x - 150 + k * 100} 440 Q${x - 100 + k * 100} 420 ${x - 50 + k * 100} 440 Z`, '#ffffff', 'opacity=".35"')).join('') + el(x, 724, 120, 14, '#000', 'opacity=".15"');
    s += rr(1250, 640, 200, 90, 10, '#ffffff') + r(1250, 640, 200, 20, '#18a0dc') + rr(1280, 600, 22, 120, 11, '#ffb627', 'transform="rotate(-12 1291 660)"') + rr(1320, 590, 22, 130, 11, '#ff5a6a', 'transform="rotate(8 1331 655)"');
    for (let i = 0; i < 14; i++) s += el(100 + R() * 1400, 760 + R() * 120, 6, 3, '#fff', 'opacity=".6"');
    return assemble([{ s, d }, vign()]);
  },
  tailor() { // 맞춤양복점 (광주)
    const b = room({ seed: 121, wall: [['0', '#3a2f2a'], ['1', '#2a211d']], wainscot: '#5a3b2c', trim: '#c9a227', floor: [['0', '#8a5e44'], ['1', '#4a2f22']], fline: '#000', flo: .2, rug: ['#7a1f2b', '#4a1219'] });
    const R = b.R; let s = '';
    for (let i = 0; i < 3; i++) { const x = 140 + i * 180; s += r(x, 120, 6, 400, '#c9a227') + r(x - 70, 140, 146, 6, '#c9a227'); for (let k = 0; k < 4; k++) s += pa(`M${x - 60 + k * 32} 146 l26 0 l6 160 l-38 0z`, ['#1d2a5c', '#2b2f3a', '#5a6072', '#7a5a3c', '#3a4050', '#26356f'][(i + k) % 6]) }
    for (const x of [1060, 1260, 1460]) { s += el(x, 200, 34, 40, '#e9dccb') + pa(`M${x - 60} 250 Q${x} 230 ${x + 60} 250 L${x + 50} 470 L${x - 50} 470 Z`, ['#1d2a5c', '#2b2f3a', '#7a5a3c'][(x / 200 | 0) % 3]) + pa(`M${x - 14} 250 l14 40 l14 -40z`, '#ffffff') + r(x - 4, 470, 8, 110, '#c9a227') + el(x, 584, 50, 10, '#c9a227') }
    s += rr(660, 470, 280, 130, 8, '#5a3b2c') + r(660, 462, 280, 14, '#c9a227') + [0, 1, 2, 3, 4].map(k => r(690 + k * 48, 420, 36, 42, ['#e9dccb', '#9aa3b5', '#7a1f2b', '#2b2f3a', '#c9b8a8'][k])).join('') + r(700, 480, 200, 6, '#c9a227', 'opacity=".6"');
    s += rr(720, 110, 160, 240, 80, '#c9a227') + rr(732, 122, 136, 216, 70, '#9fb3c9') + pa('M750 300 Q800 160 850 300 Z', '#ffffff', 'opacity=".25"');
    const L = [pendant(560, 160, '#ffe2a0', '#c9a227'), pendant(1040, 160, '#ffe2a0', '#c9a227')];
    return assemble([b, s, ...L, vign()]);
  },
};
export const BG = {
  cafe: ['☕ 카페', SC.cafe], home: ['🏠 고객 자택', SC.home], vision: ['🏢 비전본부 사무실', () => SC.office()], ocean: ['🌊 오션 지점', SC.ocean], woori: ['⚓ 우리 지점', SC.woori], suit: ['👔 수트 지점', SC.suit],
  site: ['🏗️ 공사 현장', SC.construction], train: ['🚄 KTX 객실', SC.train], hospital: ['🏥 병원 로비', SC.hospital], market: ['🏮 전통시장', SC.market], seminar: ['🎓 교육장', SC.seminar], street: ['🌆 도심 광장', SC.street], beach: ['🏖️ 해변 산책로', SC.beach], tailor: ['👔 맞춤양복점', SC.tailor],
};
const cache = {};
export function bgURL(k) { if (!cache[k]) cache[k] = 'url("data:image/svg+xml;charset=utf-8,' + encodeURIComponent(BG[k][1]()) + '")'; return cache[k] }
