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
export const photosReady = Promise.all(PH_K.map(k => fetch(new URL(`./photos/${k}.png`, import.meta.url)).then(r => r.ok ? r.blob() : null).then(b => b && new Promise(res => { const f = new FileReader(); f.onload = () => res(f.result); f.readAsDataURL(b) })).then(u => { if (u) PH[k] = u }).catch(() => { }))).then(() => { for (const k in cache) delete cache[k] });
function view(kind, x, y, w, h, R) {
  let s = '', d = '';
  if (PH[kind]) { const [gk, gd] = lg([['0', '#ffffff', .0], ['1', '#000000', .12]]); return { s: `<image href="${PH[kind]}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" image-rendering="pixelated" style="image-rendering:pixelated"/>` + r(x, y, w, h, `url(#${gk})`), d: gd } }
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
  office(o = {}) { // 비전본부 (인천 구월동 고층)
    const b = room({ seed: o.seed || 5, wall: o.wall || [['0', '#eef1f7'], ['1', '#d9dfeb']], ceil: [['0', '#c9ced8'], ['1', '#e3e7ef']], floor: o.floor || [['0', '#8d93a6'], ['1', '#5a6072']], tiles: 1, fline: '#ffffff', flo: .12,
      win: [{ v: o.view || 'city-day', x: 40, y: 100, w: 1000, h: 380, cols: 5, frame: o.frame || '#3a3f4c', mid: .0001 }] });
    const R = b.R; let s = '';
    s += r(1080, 70, 480, 530, o.glass || '#cfe3f2', 'opacity=".55"') + r(1080, 70, 8, 530, '#3a3f4c') + r(1552, 70, 8, 530, '#3a3f4c') + r(1080, 330, 480, 6, '#3a3f4c', 'opacity=".5"'); // 회의실 유리벽
    s += rr(1160, 470, 330, 18, 6, '#f4f1ea', 'opacity=".9"') + chair(1210, 470, '#4a5068') + chair(1440, 470, '#4a5068');
    s += board(1150, 140, 340, 170, R);
    s += (o.sign || '') + desk(110, 610, 300) + desk(1190, 610, 300) + chair(260, 740, '#2a2633') + chair(1340, 740, '#2a2633');
    s += plant(1050, 600, 1.1, '#3a3f4c') + plant(60, 880, 1.6, '#e9dccb') + plant(1550, 880, 1.6, '#e9dccb');
    for (let i = 0; i < 5; i++) s += r(140 + i * 300, 40, 180, 10, '#ffffff', 'opacity=".9"');
    return assemble([b, s, rays(120, 420, '#ffffff', .14), ...(o.extra || []), vign()]);
  },
  ocean() { // 부산 오션 지점: 바다가 보이는 라운지
    return SC.office({ seed: 21, view: 'sea-day', wall: [['0', '#f2f7fb'], ['1', '#dbe8f2']], floor: [['0', '#c9d6e3'], ['1', '#8fa3ba']], frame: '#2f6fa8', glass: '#d6f0ff',
      sign: rr(1150, 360, 340, 80, 10, '#2f6fa8') + `<path d="M1180 410 q20 -24 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0" stroke="#bfe6ff" stroke-width="6" fill="none"/>` });
  },
  woori() { // 부산 우리 지점: 항구 언덕 노을, 따뜻한 나무
    return SC.office({ seed: 31, view: 'harbor-sunset', wall: [['0', '#f3e3cf'], ['1', '#e3c9a8']], floor: [['0', '#b88a66'], ['1', '#7a5236']], frame: '#6b432c', glass: '#ffe6c9',
      sign: rr(1150, 360, 340, 80, 10, '#c0533a') + [0, 1, 2].map(i => el(1230 + i * 90, 400, 26, 26, '#ffd9a0')).join(''), extra: [rays(150, 360, '#ffb86b', .2)] });
  },
  suit() { // 광주 수트 지점: 네이비·골드 / 무등산 같은 먼 산
    return SC.office({ seed: 41, view: 'mount-day', wall: [['0', '#2b3352'], ['1', '#1d2440']], floor: [['0', '#4a4256'], ['1', '#2a2633']], frame: '#c9a227', glass: '#8fa3c9',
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
