// 영업 길드 · VRoid 아바타 한 명을 다루는 클래스 (자세·표정·시선·동작·옷장·소품)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { Dresser, SLOTS } from './dress.js';
import { Wardrobe, Painter, WEAR } from './wardrobe.js';
import { shareTwist } from './motion.js';

const loader = new GLTFLoader(); loader.register(p => new VRMLoaderPlugin(p));
const FING = ['Thumb', 'Index', 'Middle', 'Ring', 'Little'];
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _mq = new THREE.Quaternion(), _X = new THREE.Vector3(1, 0, 0), _nz = new THREE.Quaternion();

/* 사람 모션캡처 층(motion.js): 서기·대화·걷기·앉기의 바탕 움직임을 실제 사람 동작으로 깐다.
   감정 자세(MOODS)·짧은 동작(ACTIONS)·대화 손짓(GEST)은 그 위에 부위별로 덮는다.
   setMotion()을 부르지 않으면(파일이 없으면) 예전처럼 코드로 만든 동작만 쓴다. */
let MO = null;
export function setMotion(m) { MO = m }
const MGRPS = ['legs', 'torso', 'head', 'armL', 'armR', 'fingL', 'fingR'];
const mgrp = n => /Thumb|Index|Middle|Ring|Little/.test(n) ? (n[0] === 'l' ? 'fingL' : 'fingR') : /Leg|Foot|Toes/.test(n) ? 'legs' : /Shoulder|Arm|Hand/.test(n) ? (n[0] === 'l' ? 'armL' : 'armR') : /neck|head/i.test(n) ? 'head' : 'torso';
// 말할 때 모션캡처 '대화' 동작을 그대로 쓰는 무드(나머지 무드는 감정 자세 + 짧은 손짓)
const TALKMO = new Set([null, undefined, 'smile', 'explain']);
// 짧은 동작이 덮는 부위(그 부위만 모션캡처를 끈다)
const ACTMASK = { wave: ['armR', 'fingR'], think: ['armR', 'fingR', 'head'], point: ['armR', 'fingR'], bow: ['torso', 'head', 'armL', 'armR'], nod: ['head'], shake: ['head'], jump: MGRPS, win: MGRPS, happy: ['torso', 'head', 'armL', 'armR'] };

async function parse(buf) {
  const gltf = await loader.parseAsync(buf.slice(0), '');
  const v = gltf.userData.vrm; VRMUtils.removeUnnecessaryVertices(gltf.scene); VRMUtils.rotateVRM0(v);
  return v;
}

/* 동작 정의: 기본 자세 값(P)을 시간 k에 따라 바꾼다. true를 돌려주면 끝.
   축 약속(정면 +Z 기준): 팔 z=내리기/올리기, 팔 x(-)=앞으로, 아래팔 y=팔꿈치 굽히기(왼쪽 -, 오른쪽 +) */
const WALK_W = 6.6, WALK_A = .33, WALK_D = .6; // 걸음 위상 속도(rad/s) · 허벅지 흔들기 폭(rad) · 한 주기 중 발이 땅에 붙어 있는 비율(사람 보행 ≈ 60%)
const sst = x => (x = x < 0 ? 0 : x > 1 ? 1 : x) * x * (3 - 2 * x);
/* 다리 하나의 보행 주기 p(0 = 뒤꿈치 착지): 발목이 가야 할 자리(엉덩관절 기준 앞 z, 지면에서 들린 높이 lift)와 지면 기준 발 각도 ab.
   디딤(0~0.6): 발이 땅에 붙은 채 '일정한 속도'로 뒤로 → 배경을 같은 속도로 흘리면 미끄러지지 않는다. 후반엔 발볼을 축으로 뒤꿈치가 들린다.
   들림(0.6~1): 발볼이 떨어지고 무릎이 접히며 발이 살짝 떠서 앞으로, 착지 직전 발끝을 든다. */
function walkFoot(p, A, G, s, yw) {
  const L = G.a + G.b, st = 2 * L * Math.sin(A), Z0 = st * .4 + G.fz * .15, ab1 = .6, hr = .66; // 착지점을 조금 앞(40%)에 두고 뒤로 더 밀어 차야 뒷다리가 곧게 펴진다
  const heel = ab => [G.fz * Math.cos(ab) - G.fy * Math.sin(ab), G.fz * Math.sin(ab) + G.fy * Math.cos(ab) - G.fy]; // 발볼 기준 발목의 뒤쪽 거리·들린 높이
  let z, lift, ab, w; // w: 이 발이 몸무게를 받는 정도(엉덩이 높이를 정할 때 씀)
  if (p < WALK_D) { const u = p / WALK_D; w = 1;
    if (u < hr) { z = Z0 - st * u; lift = 0; ab = -.22 * (1 - sst(u / .16)) }
    else { ab = ab1 * sst((u - hr) / (1 - hr)); const [bk, up] = heel(ab); z = Z0 - st * u + G.fz - bk; lift = up } }
  else { const u = (p - WALK_D) / (1 - WALK_D), [bk, up] = heel(ab1), z1 = Z0 - st + G.fz - bk, e = u - Math.sin(2 * Math.PI * u) / (2 * Math.PI);
    z = z1 + (Z0 - z1) * e; lift = up * (1 - sst(u / .5)) + L * .07 * Math.pow(Math.sin(Math.PI * Math.min(1, u / .86)), 1.3); w = u > .72 ? 1 : 0;
    ab = u < .45 ? ab1 - (ab1 + .03) * sst(u / .45) : -.03 - .19 * sst((u - .45) / .55) }
  // 골반이 돌면(yw) 엉덩관절도 앞뒤로 움직이므로 그만큼 빼야 땅 위 발 위치가 그대로다 (+yw = 왼쪽 엉덩이가 뒤로)
  // 골반 뼈를 넓히면(체형) 그 배율이 다리의 앞뒤 움직임에도 곱해진다(pz) → 미리 나눠서 푼다
  z = (z + (s === 'l' ? 1 : -1) * G.lat * Math.sin(yw)) / Math.cos(yw) / G.pz;
  return { z, lift, ab, w } }
// 2관절 IK: 엉덩관절에서 발목까지 (앞 z, 아래 y)에 닿도록 허벅지·무릎을 푼다. 다리 굵기/길이 배율이 다르면 정강이 앞뒤 성분이 r배가 되므로 무릎은 수치로 찾는다
function legIK(F, G, hip, P, s) {
  const L = G.a + G.b, y = L + hip - F.lift, D = Math.min(L * .999, Math.max(Math.abs(G.a - G.b) + 1e-3, Math.hypot(F.z, y)));
  let k0 = 0, k1 = Math.PI; for (let i = 0; i < 14; i++) { const k = (k0 + k1) / 2, zt = G.b * G.r * Math.sin(k), yt = G.a + G.b * Math.cos(k); if (zt * zt + yt * yt > D * D) k0 = k; else k1 = k }
  const knee = (k0 + k1) / 2, th = Math.atan2(F.z, y) + Math.atan2(G.b * G.r * Math.sin(knee), G.a + G.b * Math.cos(knee));
  P[s + 'Leg'] = -th; P[s + 'Knee'] = knee; P[s + 'Foot'] = F.ab + th - knee }
const ACTIONS = {
  wave: (k, P) => { P.rU = -1.05; P.rX = -.25; P.rL = 1.5 + Math.sin(k * 9) * .35; P.rHandZ = .15; P.tilt = .06; return k > 2.2 },
  jump: (k, P) => { const j = Math.max(0, Math.sin(Math.min(1, k / .75) * Math.PI)); P.hip = j * .14; P.lU = -1.25; P.rU = 1.25; P.lX = P.rX = .45 * j; P.lL = -.5; P.rL = .5; P.lKnee = P.rKnee = j * .35; P.lLeg = P.rLeg = -j * .25; P.hx -= j * .08; return k > .9 },
  win: (k, P) => { const b = Math.sin(k * 7); P.lU = .9 + b * .08; P.rU = -.9 - b * .08; P.lX = P.rX = -.25; P.lL = -.35; P.rL = .35; P.hip = Math.abs(Math.sin(k * 5.5)) * .05; P.curl = .95; return k > 2.6 },
  // 걷기 한 주기(보행 주기): 뒤꿈치 착지 → 디딤(무릎 살짝) → 발끝 차기 → 흔들기(통과 직전 무릎 최대) / 팔은 '반대쪽' 다리와 함께, 앞 팔은 팔꿈치를 더 굽힘
  // 골반은 앞으로 나간 다리 쪽으로 돌고 가슴은 반대로 비틀림, 두 발이 벌어질 때 몸이 낮고 지나칠 때 높다. 멈출 때까지 끊김 없이 반복(위상이 튀지 않게).
  walk: (k, P) => { const G = P.leg; if (!G) return false;
    const g = P.gait || 1, A = WALK_A * (.75 + .25 * g), L = G.a + G.b, pl = (k * WALK_W / (2 * Math.PI) + .3) % 1, pr = (pl + .5) % 1;
    const fw = Math.cos(2 * Math.PI * (pl - .04)); P.hipY = -.08 * fw; // 왼다리가 앞으로 나갈수록 fw → +1, 골반도 그쪽이 앞으로
    // 엉덩이 높이 = 땅에 닿은 발이 허락하는 만큼(거꾸로 선 진자처럼 호를 그림): 두 발이 벌어질 때 낮고, 한 발로 지나갈 때 높다. 한가운데선 무릎을 살짝 굽혀 덜 출렁이게
    const FL = walkFoot(pl, A, G, 'l', P.hipY), FR = walkFoot(pr, A, G, 'r', P.hipY), Lk = L * .997;
    let hip = -L * .008; for (const F of [FL, FR]) if (F.w) hip = Math.min(hip, Math.sqrt(Math.max(0, Lk * Lk - F.z * F.z)) + F.lift - L);
    // SD(미니) 몸: 통통 튀는 걸음 — 위아래 출렁임을 무릎으로 1.9배 키우고(발은 땅에 붙은 채), 팔을 크게 앞뒤로, 몸은 살짝 앞으로
    if (P.sdb) hip = -L * .008 + (hip + L * .008) * 1.9;
    P.hip = hip; legIK(FL, G, hip, P, 'l'); legIK(FR, G, hip, P, 'r'); const low = Math.max(0, Math.min(1, -hip / (L * .06))); P.hipZ = -.045 * Math.cos(2 * Math.PI * (pl - .8)); P.bow = .05;
    P.lU = -1.34; P.rU = 1.34; P.lX = .4 * fw + .04; P.rX = -.4 * fw + .04;
    P.lL = -(.3 + .3 * Math.max(0, -fw)); P.rL = .3 + .3 * Math.max(0, fw); P.curl = .4;
    P.hd = -P.hipY * .3; P.hx += .012 * low;
    if (P.sdb) { P.lU = -1.18; P.rU = 1.18; P.lX = .72 * fw - .02; P.rX = -.72 * fw - .02; P.lL = -(.55 + .45 * Math.max(0, -fw)); P.rL = .55 + .45 * Math.max(0, fw); P.bow = .09; P.hx += .03 * low - .02; P.hipZ *= 1.5; P.tilt = .035 * Math.sin(2 * Math.PI * pl) }
    return false },
  bow: (k, P) => { P.bow = Math.sin(Math.min(1, k / 1.6) * Math.PI) * .5; P.lX = P.rX = -.25 * P.bow / .5; P.lL = -.6; P.rL = .6; return k > 1.7 },
  think: (k, P) => { P.rU = 1.2; P.rX = -.6; P.rY = .65; P.rL = 1.9; P.rHandZ = -.2; P.curl = .6; P.tilt = .1; P.hd = .12; P.hx += .05; return k > 2.4 },
  nod: (k, P) => { P.hx += Math.sin(Math.min(k, 1.2) / 1.2 * Math.PI * 3) * .13; return k > 1.2 },
  shake: (k, P) => { P.hd = Math.sin(Math.min(k, 1.2) / 1.2 * Math.PI * 4) * .22; return k > 1.2 },
  point: (k, P) => { P.rU = 1.3; P.rX = -1.35; P.rY = .25; P.rL = .1; P.point = 1; P.tilt = -.04; return k > 2 },
  happy: (k, P) => { P.hip = Math.abs(Math.sin(k * 7)) * .03; P.lL = -.5; P.rL = .5; P.tilt = Math.sin(k * 4) * .06; return k > 1.4 },
};


/* 대화 손짓: 말하는 동안 짧은 동작 여러 개를 무작위로 이어 붙인다(같은 동작 연속 X).
   각 동작은 서 있는 자세·무드 위에 부드럽게 얹혔다가(들어올 때 .32초, 나갈 때 .38초) 빠진다. 앉아 있어도 팔·머리만 움직인다. */
export const GEST = {
  beatR: { d: 1.6, f: (k, P) => { const b = Math.sin(k * 8.5); P.rU = 1.12; P.rX = -.62; P.rY = .25; P.rL = 1.05 + .16 * b; P.rHandZ = .32; P.curl = .2; P.hx += .022 * b; P.tilt += .03 } },
  beatL: { d: 1.5, f: (k, P) => { const b = Math.sin(k * 8); P.lU = -1.2; P.lX = -.55; P.lY = -.3; P.lL = -(1.3 + .15 * b); P.lHandZ = -.3; P.curl = .2; P.hx += .02 * b; P.tilt -= .03 } },
  openBoth: { d: 1.8, f: (k, P) => { P.lU = -1.08; P.rU = 1.08; P.lX = P.rX = -.55; P.lY = -.55; P.rY = .55; P.lL = -.85; P.rL = .85; P.lHandZ = .2; P.rHandZ = -.2; P.curl = .12; P.tilt += .05; P.hx -= .03 } },
  chest: { d: 1.7, f: (k, P) => { P.rU = 1.36; P.rX = -.5; P.rY = .95; P.rL = 1.7; P.rHandZ = -.1; P.curl = .3; P.hx += .05; P.bow += .03 } },
  sweepR: { d: 1.9, f: (k, P) => { const s = sst(k / 1.2); P.rU = 1.05 - .1 * s; P.rX = -.75 + .25 * s; P.rY = .1 - .45 * s; P.rL = 1.2 - .5 * s; P.rHandZ = .3; P.curl = .15; P.hd -= .08 * s } },
  count: { d: 1.7, f: (k, P) => { P.rU = 1.32; P.rX = -1.05; P.rY = .3; P.rL = .95; P.point = 1; P.tilt -= .03; P.hx += .03 * Math.sin(k * 6) } },
  chin: { d: 2.0, f: (k, P) => { P.rU = 1.2; P.rX = -.6; P.rY = .65; P.rL = 1.9; P.rHandZ = -.2; P.curl = .6; P.hd += .1; P.tilt += .06 } },
  shrug: { d: 1.5, f: (k, P) => { const s = Math.sin(Math.min(1, k / 1.1) * Math.PI); P.lU = -1.15; P.rU = 1.15; P.lX = P.rX = -.45; P.lY = -.4; P.rY = .4; P.lL = -1.25; P.rL = 1.25; P.curl = .1; P.shU = .12 * s; P.tilt += .08 * s } },
  fist: { d: 1.5, f: (k, P) => { P.rU = 1.22; P.rX = -.8; P.rY = .25; P.rL = 1.25 + .12 * Math.sin(k * 9); P.rHandZ = 0; P.curl = 1.1; P.hx -= .02 } },
  hands: { d: 2.0, f: (k, P) => { P.lU = -1.2; P.rU = 1.2; P.lX = P.rX = -.45; P.lY = -.42; P.rY = .42; P.lL = -1.15; P.rL = 1.15; P.curl = .5; P.tilt += .05 } },
};
const GPOOL = { def: ['beatR', 'openBoth', 'beatL', 'sweepR', 'chest'], smile: ['beatR', 'openBoth', 'beatL', 'sweepR', 'chest'], laugh: ['openBoth', 'chest', 'beatR'], explain: ['beatR', 'sweepR', 'count', 'beatL', 'openBoth'],
  serious: ['count', 'beatR', 'fist'], sad: ['chest', 'hands'], angry: ['fist', 'beatR', 'openBoth'], surprised: ['openBoth', 'chest'], shy: ['hands', 'chest'], worry: ['chin', 'chest', 'shrug'], confident: ['fist', 'chest', 'beatR', 'count'] };

/* 대화 감정(무드) 10종: 표정 섞기 + 계속 유지되는 자세. 짧은 동작(ACTIONS)이 오면 그 위에 덮인다.
   대사 흐름에 맞춰 emote(이름)으로 바꾼다. */
export const MOODS = {
  smile: { n: '미소', ex: { happy: .6 }, p: (P, t) => { P.lU = -1.2; P.rU = 1.2; P.lX = P.rX = -.38; P.lL = -1.0; P.rL = 1.0; P.lY = -.35; P.rY = .35; P.curl = .45; P.tilt = .07 + Math.sin(t * 1.3) * .02 } },
  laugh: { n: '웃음', ex: { happy: 1 }, p: (P, t) => { const b = Math.abs(Math.sin(t * 7)); P.hip = b * .012; P.rU = 1.12; P.rX = -.7; P.rY = .6; P.rL = 1.6; P.curl = .7; P.lU = -1.25; P.lX = -.2; P.lL = -.7; P.hx -= .06 + b * .03; P.tilt = .1 } },
  serious: { n: '진지', ex: { neutral: 1 }, p: P => { P.lU = -1.15; P.rU = 1.15; P.lX = P.rX = -.62; P.lY = -.8; P.rY = .8; P.lL = -1.55; P.rL = 1.55; P.curl = .8; P.hx += .02; P.hd = 0 } },
  sad: { n: '슬픔', ex: { sad: .9 }, p: P => { P.hx += .24; P.lU = -1.42; P.rU = 1.42; P.lX = P.rX = -.22; P.lY = -.3; P.rY = .3; P.lL = -.45; P.rL = .45; P.curl = .2; P.bow = .07; P.tilt = -.05 } },
  angry: { n: '화남', ex: { angry: .95 }, p: P => { P.lU = -.95; P.rU = .95; P.lX = P.rX = .35; P.lL = -1.75; P.rL = 1.75; P.curl = 1.1; P.hx -= .05; P.hd = 0 } },
  surprised: { n: '놀람', ex: { surprised: 1 }, p: (P, t) => { P.lU = -1.0; P.rU = 1.0; P.lX = P.rX = -.55; P.lL = -1.6; P.rL = 1.6; P.curl = .05; P.hx -= .08; P.hip = .01 } },
  shy: { n: '수줍음', ex: { happy: .35, relaxed: .45 }, p: (P, t) => { P.lU = -1.25; P.rU = 1.25; P.lX = P.rX = .5; P.lL = -.7; P.rL = .7; P.hx += .14; P.tilt = .13; P.hipZ = Math.sin(t * 1.6) * .045; P.lKnee = .12 } },
  worry: { n: '고민', ex: { sad: .45 }, p: P => { P.rU = 1.2; P.rX = -.6; P.rY = .65; P.rL = 1.9; P.rHandZ = -.2; P.curl = .6; P.tilt = .1; P.hd = .12; P.lU = -1.2; P.lX = -.55; P.lY = -.5; P.lL = -1.5 } },
  confident: { n: '자신감', ex: { happy: .45 }, p: P => { P.rU = 1.2; P.rX = -.5; P.rY = .75; P.rL = 1.65; P.curl = .9; P.lU = -.95; P.lX = .35; P.lL = -1.75; P.hx -= .06 } },
  explain: { n: '설명', ex: { happy: .2 }, p: (P, t) => { P.rU = .95; P.rX = -.85; P.rL = .8 + Math.sin(t * 3) * .18; P.rHandZ = .35; P.curl = .1; P.tilt = .04 } },
};
// 대사 내용으로 무드를 고른다 (태그가 없을 때)
export function moodOf(t = '') {
  t = String(t);
  if (/ㅋㅋ|하하|ㅎㅎ|웃기/.test(t)) return 'laugh';
  if (/헉|어\?!|진짜요\?|정말요\?|세상에|와[,!]|뭐라고|깜짝/.test(t)) return 'surprised';
  if (/화나|짜증|그만|됐어요|싫|불쾌|이게 뭐/.test(t)) return 'angry';
  if (/죄송|미안|슬프|힘들|우울|아파|속상|ㅠ/.test(t)) return 'sad';
  if (/고마|감사|부끄|칭찬|덕분/.test(t)) return 'shy';
  if (/걱정|고민|글쎄|흠|음…|잘 모르|어쩌|불안/.test(t)) return 'worry';
  if (/이긴다|자신|맡겨|꼭|해낼|문제없|내가/.test(t)) return 'confident';
  if (/중요|기억해|해야|원칙|조심|명심/.test(t)) return 'serious';
  if (/예를 들|그러니까|첫째|방법|설명|이렇게|거든요/.test(t)) return 'explain';
  if (/!|좋아|반가|안녕|축하|최고|💛|😊/.test(t)) return 'smile';
  return /\?$/.test(t.trim()) ? 'explain' : 'smile';
}


// 체형 값 계산: 성별 기본 + 나이·키 + 세부 조절(1 = 기본). 반환값은 뼈 배율.
export const BODY_KEYS = [['age', '나이', 18, 65, 1], ['ht', '키(cm)', 148, 192, 1], ['sh', '어깨 너비', .85, 1.2, .01], ['tr', '몸통 두께', .85, 1.25, .01], ['arm', '팔 두께', .8, 1.3, .01], ['armL', '팔 길이', .9, 1.1, .01], ['hip', '골반 너비', .85, 1.2, .01], ['leg', '다리 두께', .85, 1.25, .01], ['legL', '다리 길이', .9, 1.12, .01]];
export function bodyBase(g) { return g === 'm' ? { age: 30, ht: 176, sh: 1, tr: 1, arm: 1, armL: 1, hip: 1, leg: 1, legL: 1 } : { age: 27, ht: 162, sh: 1, tr: 1, arm: 1, armL: 1, hip: 1, leg: 1, legL: 1 } }
export function bodyScale(g, bp, ident) {
  if (ident) return { h: 1, head: 1, sh: 1, tr: 1, arm: 1, armL: 1, hip: 1, leg: 1, legL: 1 };
  const m = g === 'm', d = { ...bodyBase(g), ...(bp || {}) };
  // 성별 차이(기본 체형): 남자는 어깨·몸통·팔이 넓고 굵게, 골반은 좁게 / 여자는 어깨 좁고 골반 넓게, 팔은 가늘게
  const G = m ? { sh: 1.13, tr: 1.1, arm: 1.2, hip: .93, leg: 1.07 } : { sh: .95, tr: .95, arm: .9, hip: 1.1, leg: 1.02 };
  // 나이: 20대 초반은 머리가 조금 크고 팔다리 가늘게, 40대 이후는 몸통이 조금 두껍게
  const a = d.age, young = Math.max(0, (24 - a) / 6), mid = Math.max(0, Math.min(1, (a - 38) / 20));
  // 키에 따른 비율(GNM Body 실측 통계, 6,000명 표본의 '키 1% ↑ → 부위 x% ↑' 탄성): 팔 1.06 · 어깨 1.09 · 골반 너비 0.22 · 다리 1.01
  // 몸 전체를 키 배율(h)로 키운 뒤, 탄성이 1과 다른 만큼만 부위별로 더하거나 뺀다 → 큰 사람은 팔·어깨가 조금 더 길고 넓게, 골반은 거의 그대로
  const r = d.ht / bodyBase(g).ht, el = e => Math.pow(r, e - 1);
  return { h: d.ht / (m ? 172 : 160), head: 1 + young * .04, sh: G.sh * d.sh * el(1.092), tr: G.tr * d.tr * (1 + mid * .06), arm: G.arm * d.arm * (1 - young * .04), armL: d.armL * el(1.062), hip: G.hip * d.hip * el(.22), leg: G.leg * d.leg * (1 - young * .03), legL: d.legL * el(1.009) };
}

export class Avatar {
  // opts: { scale, headScale, hairFrom: ArrayBuffer(머리를 빌려 올 다른 VRoid 파일) }
  static async fromBuffer(buf, opts = {}) {
    const v = await parse(buf);
    const a = new Avatar(v, opts);
    if (opts.hairFrom) a.transplantHair(await parse(opts.hairFrom));
    a.finish(opts); return a;
  }
  constructor(v, opts = {}) {
    this.vrm = v; this.v0 = v.meta && v.meta.metaVersion === '0';
    this.scene = new THREE.Group(); this.scene.add(v.scene); // 바깥 그룹으로만 옮기고 돌린다 (VRM0은 안쪽이 180° 돌아가 있음)
    if (opts.scale) v.scene.scale.setScalar(opts.scale); // 키 맞추기 (옷·소품 재기 전에)
    // 컷아웃(알파 테스트) 재질: 레이스·머리카락 가장자리가 계단·점으로 깨지지 않게 MSAA 알파-커버리지로 부드럽게
    v.scene.traverse(o => { o.frustumCulled = false; if (o.material) for (const m of [].concat(o.material)) if (m.alphaTest > 0 || m.transparent === false && m.map && /HAIR|CLOTH/i.test(m.name)) { m.alphaToCoverage = true; m.needsUpdate = true } });
    v.scene.updateMatrixWorld(true);
    this.lookT = new THREE.Object3D(); if (v.lookAt) v.lookAt.target = this.lookT;
    this.act = null; this.actT = 0; this.expr = 'neutral'; this.t = Math.random() * 10; this.blinkT = 1 + Math.random() * 2; this.glance = 0; this.glanceT = 2; this.look = {};
    const hb = n => v.humanoid.getRawBoneNode(n); this.hb = hb;
    this.head = hb('head');
  }
  finish(opts) {
    const v = this.vrm, hb = this.hb;
    this.ward = new Wardrobe(v); this.paint = new Painter(v.scene);
    this.pose(0, true); v.update(0); v.scene.updateMatrixWorld(true);
    this.dresser = new Dresser(v.scene, { head: hb('head'), neck: hb('neck'), torso: [hb('spine'), hb('chest'), hb('upperChest')], hand: hb('rightHand'), eyes: [hb('leftEye'), hb('rightEye')].filter(Boolean), flip: this.v0, headSet: [hb('head'), hb('leftEye'), hb('rightEye'), hb('jaw')] }, { hatS: 1.18, hatY: .08, eyeY: -.1, eyeZ: -.1, glS: .92 });
    // 머리 크기 비율 맞추기: 옷·소품을 잰 뒤 머리뼈만 줄인다 (모자도 머리뼈 아래라 같이 줄어듦)
    if (opts.headScale) { hb('head').scale.setScalar(opts.headScale); v.scene.updateMatrixWorld(true) }
    this.headY = hb('head').getWorldPosition(_v).y; this.hs0 = opts.headScale || 1;
    this.hipY = hb('hips').getWorldPosition(_v).y; this.kneeY = hb('leftLowerLeg').getWorldPosition(_v).y; this.footY = hb('leftFoot').getWorldPosition(_v).y;
    this.resetSprings();
  }
  // 다른 VRoid의 머리카락을 이 아바타 머리뼈에 붙인다 (머리 물리는 없이 고정)
  transplantHair(donor) {
    const v = this.vrm, myHead = this.head, dHead = donor.humanoid.getRawBoneNode('head');
    donor.scene.updateMatrixWorld(true); v.scene.updateMatrixWorld(true);
    const isHair = o => o.isSkinnedMesh && [].concat(o.material).some(m => /HAIR/i.test(m.name));
    const isFace = o => o.isSkinnedMesh && [].concat(o.material).some(m => /Face_00_SKIN/i.test(m.name));
    // 스키닝된 정점을 머리뼈 기준 좌표로
    const toHead = (mesh, head, fn) => { const inv = new THREE.Matrix4().copy(head.matrixWorld).invert(), p = new THREE.Vector3(), pos = mesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i); mesh.applyBoneTransform(i, p); p.applyMatrix4(mesh.matrixWorld).applyMatrix4(inv); fn(i, p) } };
    const faceBox = (root, head) => { const b = new THREE.Box3(); root.traverse(o => { if (isFace(o)) toHead(o, head, (i, p) => b.expandByPoint(p)) }); return b };
    const fb0 = faceBox(donor.scene, dHead), fb1 = faceBox(v.scene, myHead);
    const s = (fb1.max.x - fb1.min.x) / (fb0.max.x - fb0.min.x);
    const c0 = fb0.getCenter(new THREE.Vector3()), c1 = fb1.getCenter(new THREE.Vector3());
    // 원래 머리카락 숨기기
    v.scene.traverse(o => { if (isHair(o)) o.visible = false });
    donor.scene.traverse(o => {
      if (!isHair(o)) return;
      const g = o.geometry, n = g.attributes.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3);
      toHead(o, dHead, (i, p) => { p.sub(c0).multiplyScalar(s).add(c1); P[i * 3] = p.x; P[i * 3 + 1] = p.y; P[i * 3 + 2] = p.z });
      const rot = new THREE.Matrix3().getNormalMatrix(new THREE.Matrix4().copy(dHead.matrixWorld).invert().multiply(o.matrixWorld)), q = new THREE.Vector3(), nor = g.attributes.normal;
      for (let i = 0; i < n; i++) { q.fromBufferAttribute(nor, i).applyMatrix3(rot).normalize(); N[i * 3] = q.x; N[i * 3 + 1] = q.y; N[i * 3 + 2] = q.z }
      const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.BufferAttribute(P, 3)); ng.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      for (const k of ['uv', 'uv1']) if (g.attributes[k]) ng.setAttribute(k, g.attributes[k]);
      ng.setIndex(g.index); for (const gr of g.groups) ng.addGroup(gr.start, gr.count, gr.materialIndex);
      const mats = [].concat(o.material).map(m => { const c = m.clone(); c.name = m.name; return c });
      const mesh = new THREE.Mesh(ng, Array.isArray(o.material) ? mats : mats[0]); mesh.name = 'hair-transplant'; mesh.frustumCulled = false;
      myHead.add(mesh);
    });
    this.hairDonor = true;
  }
  // SD(미니) 비율: 같은 모델에서 머리를 키우고 팔다리를 줄인다 (사무실 2.5D 화면용)
  sd(on, quiet) {
    on = !!on; if (on === !!this.isSD) return; this.isSD = on; this.scales();
    if (!quiet) this.resetSprings();
  }
  // 체형: 키·나이·어깨·몸통·팔·골반·다리(굵기/길이)를 뼈 크기로 조절. 성별 기본값이 다르다(남: 넓은 어깨·굵은 몸통·팔).
  // 자식 뼈는 부모 크기를 물려받으므로, 원하는 '최종' 크기가 되도록 부모 몫을 나눠 준다 (예: 팔은 몸통·어깨가 넓어진 만큼 되돌림).
  body(bp) { this.bodyP = bp ? { ...bp } : null; this.scales(); this.resetSprings() }
  bodyVals() { return bodyScale(this.c && this.c.g, this.bodyP) }
  scales() {
    const hb = this.hb, R = this._rest, sd = !R && this.isSD, B = R ? bodyScale(null, null, true) : this.bodyVals();
    const SDH = sd ? 1.38 : 1, SDL = sd ? .86 : 1, SDA = sd ? .9 : 1;
    const set = (n, x, y, z) => { const o = hb(n); if (o) o.scale.set(x, y, z) };
    const p = B.hip, pz = (p + 1) / 2, b = B.tr, w = B.sh, t = B.arm, al = B.armL, lt = B.leg, ll = B.legL;
    set('hips', p, 1, pz); set('spine', b / p, 1, b / pz); set('neck', 1 / b, 1, 1 / b);
    const hd = this.hs0 * B.head * SDH; set('head', hd, hd, hd);
    for (const sdn of ['left', 'right']) {
      // 어깨뼈를 옆으로 늘리면 그 늘어남이 팔 좌표계에 그대로 물려져, 팔을 내리면 바깥으로 벌어지고 짧아진다(A자 자세처럼 보임).
      // → 어깨뼈에서 몸통 폭 배율을 되돌려 팔 좌표계를 균일(1:1:1)하게 두고, 어깨 너비는 위팔 관절을 바깥으로 '옮겨서' 만든다.
      const so = hb(sdn + 'Shoulder'), ua = hb(sdn + 'UpperArm');
      if (so) so.scale.set(1 / b, 1, 1 / b);
      if (ua) { const p0 = ua.userData.p0 ??= ua.position.clone(), s0 = so ? (so.userData.p0 ??= so.position.clone()) : null, S = Math.abs(s0 ? s0.x : 0), C = Math.max(1e-4, Math.abs(p0.x)); ua.position.copy(p0).multiplyScalar(((S + C) * b * w - S * b) / C) }
      set(sdn + 'UpperArm', al * SDA, t * SDA, t * SDA); set(sdn + 'Hand', 1 / al, 1 / t, 1 / t);
      set(sdn + 'UpperLeg', lt * SDL / p, ll * SDL, lt * SDL / pz); this.legK = { pz, r: lt / (pz * ll) }; set(sdn + 'Foot', 1 / lt, 1 / ll, 1 / lt);
    }
    // 몸통·어깨가 넓은 체형은 팔꿈치가 몸통에 닿은 채 아래팔이 바깥으로 벌어져 보인다 → 가만히 설 때 아래팔을 그만큼 안쪽으로 모은다
    this.armIn = R ? 0 : Math.max(0, Math.min(.3, (b * w - .92) * .9));
    const h = R ? 1 : B.h, s0 = this.s0 ?? (this.s0 = this.vrm.scene.scale.x);
    this.vrm.scene.scale.setScalar(s0 * h);
    this.sdDrop = (this.hipY - this.footY) * (1 - ll * SDL) * h; this.vrm.scene.position.y = -this.sdDrop;
    this.vrm.scene.updateMatrixWorld(true); this.legGeo();
  }
  // 의자에 앉기 (상담용): 허벅지 수평, 무릎 90°, 팔은 테이블 위
  sit(on) { this.sitting = !!on; this.seatY = this.kneeY - .02 }
  // 걷기 속도(m/s): 다리 길이 × 보폭 각도 × 걸음 수. 배경·화면 이동을 이 값에 맞추면 발이 미끄러지지 않는다
  // 모션캡처 걷기: 원본 동작이 '다리 길이/초'로 잰 속도를 이 캐릭터 다리 길이에 곱한다
  // 걷는 중이면 '지금 땅에 붙은 발이 몸 기준으로 뒤로 가는 실제 속도'(update에서 잰 값)를 돌려준다 → 그만큼 앞으로 가면 디딤발이 땅에 딱 붙는다
  walkSpeed(g = 1) { const L = this.leg ? this.leg.w : .7, mv = !this.noMo && this.moWalkV();
    if (mv && this.act === 'walk' && this.vNow > 0 && this.moW && this.moW.legs > .5) return this.vNow * g / (this.gait || 1);
    if (mv) return mv * g; const A = WALK_A * (.75 + .25 * g); return 2 * L * Math.sin(A) * WALK_W * g / (2 * Math.PI * WALK_D) }
  // 모션캡처 걷기에서 '디딤발이 땅에 멈춰 있는' 이동 속도(m/s): 이 캐릭터 다리 치수(허벅지 a·정강이 b·발 fz/fy)로 한 주기를 간단히 FK 해서,
  // 매 순간 가장 낮은 점(발목 또는 발볼)이 몸 기준으로 뒤로 가는 빠르기의 중앙값을 잰다. 다리 비율이 캐릭터마다 달라 고정값이면 10%쯤 미끄러진다.
  moWalkV() {
    const G = this.leg; if (!G || !MO || !MO.has('walk')) return 0;
    const key = [G.a, G.b, G.fz, G.fy, G.lat, G.w].join(); if (this._mwk === key) return this._mwv;
    const c = MO.clips.walk, n = 80, dt = c.dur / n, s = {}, I = {}, LL = G.a + G.b, sc = G.w / LL, q = new THREE.Quaternion(), v = new THREE.Vector3(), P = [];
    MO.bones.forEach((b, i) => I[b] = i);
    for (let i = 0; i <= n; i++) { MO.sample('walk', i * dt, s); const ft = [];
      for (const [side, sg] of [['left', 1], ['right', -1]]) {
        q.copy(s.q[I.hips]); const hip = new THREE.Vector3(s.hip.x * LL, s.hip.y * LL, s.hip.z * LL).add(v.set(sg * G.lat, 0, 0).applyQuaternion(q));
        q.multiply(s.q[I[side + 'UpperLeg']]); const kn = hip.add(v.set(0, -G.a, 0).applyQuaternion(q));
        q.multiply(s.q[I[side + 'LowerLeg']]); const an = kn.clone().add(v.set(0, -G.b, 0).applyQuaternion(q));
        q.multiply(s.q[I[side + 'Foot']]); const to = an.clone().add(v.set(0, -G.fy, G.fz).applyQuaternion(q));
        an.y -= G.fy; ft.push(an, to) }
      P.push(ft) }
    const vs = []; for (let i = 1; i <= n; i++) { let j = 0; for (let m = 1; m < 4; m++) if (P[i][m].y < P[i][j].y) j = m; vs.push(-(P[i][j].z - P[i - 1][j].z) / dt) }
    vs.sort((x, y) => x - y); this._mwk = key; return this._mwv = Math.max(.1, vs[vs.length >> 1] * sc);
  }
  // 다리 치수(모델 단위): 허벅지 a, 정강이 b, 발목→발볼 앞 거리 fz, 발목 높이 fy, 실제 다리 길이 w
  legGeo() { const hb = this.hb, w = n => { const o = hb(n); return o && o.getWorldPosition(new THREE.Vector3()) }, u = w('leftUpperLeg'), l = w('leftLowerLeg'), f = w('leftFoot'), t = w('leftToes'), hp = w('hips'); if (!u || !l || !f) return;
    const sc = this.vrm.scene.getWorldScale(new THREE.Vector3()).y || 1, a = u.distanceTo(l) / sc, b = l.distanceTo(f) / sc;
    this.leg = { a, b, fz: t ? Math.max(.03, Math.hypot(t.x - f.x, t.z - f.z) / sc) : (a + b) * .14, fy: t ? Math.max(.02, (f.y - t.y) / sc) : (a + b) * .07, lat: hp ? Math.hypot(u.x - hp.x, u.z - hp.z) / sc : .08, w: (a + b) * sc, pz: 1, r: 1, ...this.legK } }
  resetSprings() { const sb = this.vrm.springBoneManager; if (sb) { sb.setInitState?.(); sb.reset?.() } }
  setMix(ex = {}) { const em = this.vrm.expressionManager; if (!em) return; for (const k of ['happy', 'relaxed', 'surprised', 'sad', 'angry']) em.setValue(k, ex[k] || 0); this.expr = Object.keys(ex).sort((a, b) => ex[b] - ex[a])[0] || 'neutral' }
  emote(m) { this.mood = MOODS[m] ? m : null; this.moodT = 0; this.setMix(this.mood ? MOODS[m].ex : {}) }
  setExpr(e) { this.expr = e; const em = this.vrm.expressionManager; if (!em) return; for (const k of ['happy', 'relaxed', 'surprised', 'sad', 'angry']) em.setValue(k, k === e ? 1 : 0) }
  // 말하는 중(on)이면 손짓을 이어서, 끄면 지금 동작만 짧게 마무리
  talk(on) { this.talking = !!on; if (!on && this.gCur && this.gDur - this.gT > .45) this.gDur = this.gT + .45 }
  gesture(dt, P) {
    if (!this.gCur) { if (!this.talking) return; this.gWait = (this.gWait ?? .1) - dt; if (this.gWait > 0) return;
      const pool = GPOOL[this.mood] || GPOOL.def; let g = pool[Math.floor(Math.random() * pool.length)]; if (pool.length > 1 && g === this.gLast) g = pool[(pool.indexOf(g) + 1) % pool.length];
      this.gCur = g; this.gLast = g; this.gT = 0; this.gDur = GEST[g].d * (.85 + Math.random() * .3) }
    this.gT += dt; const k = this.gT, D = this.gDur, e = sst(k / .32) * sst((D - k) / .38), G = { ...P };
    GEST[this.gCur].f(k, G); for (const key in G) if (typeof G[key] === 'number' && G[key] !== P[key]) P[key] += (G[key] - P[key]) * e;
    if (k >= D) { this.gCur = null; this.gWait = .15 + Math.random() * .45 }
  }
  play(a, then) { this.act = ACTIONS[a] ? a : null; this.actT = 0; this.then = then; if (a === 'win') { this.expr0 = this.expr; this.setExpr('happy') } if (!this.act && then) then() }
  // 순간 이동 뒤에는 머리카락 물리를 리셋해서 머리가 휘날리지 않게
  moved() { this.vrm.scene.updateMatrixWorld(true); this.vrm.springBoneManager?.reset?.() }
  // 옷을 몸에 맞출 때는 원점·정면·원래 비율(SD 끔) 상태여야 하므로 잠시 되돌린다 — SD 상태로 맞추면 옷 아래쪽이 허리 위에서 잘린다
  rest(fn) { const s = this.scene, p = s.position.clone(), r = s.rotation.y, vis = s.visible, sd0 = this.isSD; this._rest = 1; this.scales(); s.position.set(0, 0, 0); s.rotation.y = 0; s.updateMatrixWorld(true); try { fn() } finally { this._rest = 0; this.scales(); s.position.copy(p); s.rotation.y = r; s.visible = vis; s.updateMatrixWorld(true); this.moved() } }
  wear(slot, id, c, c2, pat) { this.rest(() => this.ward.set(slot, id, c, c2, pat)) }
  acc(slot, id, c) { this.rest(() => this.dresser.set(slot, id, c)) }
  headPos(v = new THREE.Vector3()) { return this.head.getWorldPosition(v) }
  // 전체 꾸미기 상태 적용/읽기
  apply(st = {}) { this.rest(() => this.apply0(st)) }
  apply0(st) {
    for (const k in WEAR) { const w = (st.wear || {})[k]; this.ward.set(k, w ? w[0] : null, w && w[1], w && w[2], w && w[3]) }
    for (const s of SLOTS) { const a = (st.acc || {})[s.k]; this.dresser.set(s.k, a ? a[0] : null, a && a[1]) }
    for (const k of ['skin', 'HAIR', 'EyeIris', 'Tops', 'Bottoms', 'Shoes']) this.setLook(k, (st.look || {})[k] || null);
    if (st.body !== undefined) { this.bodyP = st.body ? { ...st.body } : null; if (this.c) this.scales() }
  }
  state() { return { wear: this.ward.state(), acc: this.dresser.state(), look: { ...this.look }, body: this.bodyP ? { ...this.bodyP } : null } }
  setLook(k, v) { if (v) this.look[k] = v; else delete this.look[k]; if (k === 'skin') this.paint.skinTone(v); else this.paint.paint(k, v) }
  /* 모션캡처 층 계획: 지금 상태에 맞는 동작(clip)을 고르고, 부위별 섞는 비율을 부드럽게 바꾼다. 동작이 바뀔 땐 .35초 동안 섞어 넘긴다. */
  moPlan(dt, snap) {
    this.ph ??= Math.random() * 20;
    const tw = this.moTW ??= {}; for (const g of MGRPS) tw[g] = 0;
    let key = null;
    if (MO && !this._rest && !this.ride && !this.noMo) {
      if (this.act === 'walk') key = 'walk';
      else if (this.sitting) key = this.talking ? 'sitTalk' : 'sit';
      else key = this.talking && TALKMO.has(this.mood) ? 'talk' : 'idle';
      if (!MO.has(key)) key = null;
    }
    if (key) {
      for (const g of MGRPS) tw[g] = 1;
      // 앉기: 다리는 의자에 맞춘 코드 자세, 팔은 테이블 위 → 몸통·머리의 숨쉬기·흔들림만 빌린다
      if (this.sitting) { tw.legs = tw.armL = tw.armR = tw.fingL = tw.fingR = 0; tw.torso = .75; tw.head = .55 }
      // 감정 자세가 있으면 팔·손은 그 자세로, 머리는 조금만(감정 표현이 먼저)
      else if (key !== 'walk' && key !== 'talk' && this.mood && MOODS[this.mood]) { tw.armL = tw.armR = tw.fingL = tw.fingR = 0; tw.head = .3 }
      if (this.act && this.act !== 'walk') for (const g of ACTMASK[this.act] || []) tw[g] = 0;
      if (key !== this.moKey) { if (this.moKey) { this.moPrev = this.moKey; this.moPT = this.moCT; this.moFade = 0 } this.moKey = key; this.moCT = key === 'walk' ? 0 : (this.ph ?? 0) * 3.1 }
    }
    const W = this.moW ??= {}, a = snap || !dt ? 1 : 1 - Math.exp(-dt * 7);
    for (const g of MGRPS) W[g] = (W[g] ?? 0) + (tw[g] - (W[g] ?? 0)) * a;
    if (!this.moKey || !MO) return null;
    // 시계: 걷기는 걸음 시간(actT, 속도 배율 포함), 나머지는 캐릭터마다 조금씩 다른 빠르기(군중이 똑같이 움직이지 않게)
    const rate = .92 + ((this.ph ?? 0) * 7.3 % 1) * .16;
    this.moCT = this.moKey === 'walk' && this.act === 'walk' ? this.actT : this.moCT + dt * rate;
    const A = MO.sample(this.moKey, this.moCT, this.moA ??= {});
    if (this.moPrev && this.moFade < 1) {
      this.moPT += dt * rate; this.moFade = snap ? 1 : Math.min(1, this.moFade + dt / .35);
      const B2 = MO.sample(this.moPrev, this.moPT, this.moB ??= {}), f = sst(this.moFade);
      for (let i = 0; i < A.q.length; i++) A.q[i].copy(B2.q[i].slerp(A.q[i], f));
      A.hip.lerpVectors(B2.hip, A.hip, f);
    } else this.moPrev = null;
    // 서 있을 때 발 간격: 원본은 다리를 꽤 벌리고 선다 → 여자는 좁게, 남자는 조금만 좁힌다(허벅지를 안으로, 발바닥은 바닥에 평평하게)
    if (this.moKey === 'idle' || this.moKey === 'talk') {
      const d = this.c && this.c.g === 'f' ? .095 : .05, bi = MO.bones;
      for (const [s, sg] of [['left', -1], ['right', 1]]) { const u = bi.indexOf(s + 'UpperLeg'), f2 = bi.indexOf(s + 'Foot');
        _nz.setFromAxisAngle(_v.set(0, 0, 1), sg * d); A.q[u].premultiply(_nz); _nz.setFromAxisAngle(_v.set(0, 0, 1), -sg * d); A.q[f2].premultiply(_nz) }
    }
    // 미니(SD) 몸으로 걸을 때는 위아래 출렁임을 키워 통통 튀게
    if (this.isSD && this.moKey === 'walk') A.hip.y = -.03 + (A.hip.y + .03) * 1.7;
    return A;
  }
  pose(dt, snap) {
    const S = this.v0 ? -1 : 1, H = this.vrm.humanoid, B = n => H.getNormalizedBoneNode(n);
    // 목표 자세로 부드럽게 다가간다 (동작 사이가 툭 끊기지 않게)
    const k = snap || !dt ? 1 : 1 - Math.exp(-dt * (this.act === 'walk' ? 14 + 46 * Math.min(1, this.actT / .35) : 14)); // 걷는 중엔 목표 자세를 거의 그대로 따라가야 발이 땅에서 안 뜬다
    // 모션캡처 층: 부위별 비율(W)만큼 코드 자세를 모션캡처 자세 쪽으로 섞는다. 다듬은 값(SQ)은 따로 두어 손목 꼬임 나누기가 다음 프레임에 쌓이지 않게
    const A = this.moPlan(dt, snap), W = this.moW || {}, MI = this.moI ??= MO ? Object.fromEntries(MO.bones.map((n, i) => [n, i])) : {}, SQ = this.sq ??= {}, done = this.moDone ??= new Set(); done.clear();
    const mix = (n, q) => { const w = A ? W[mgrp(n)] : 0, i = MI[n]; if (w > .001 && i !== undefined) { const m = A.q[i]; _mq.set(m.x * S, m.y, m.z * S, m.w); q.slerp(_mq, w) } return q };
    const put = (n, b, q) => { const s = SQ[n] ??= b.quaternion.clone(); if (k >= 1) s.copy(q); else s.slerp(q, k); b.quaternion.copy(s); done.add(n) };
    const set = (n, x = 0, y = 0, z = 0) => { const b = B(n); if (!b) return; _e.set(x * S, y, z * S); _q.setFromEuler(_e); put(n, b, mix(n, _q)) };
    const t = this.t, br = Math.sin(t * 1.6) * .5 + .5, sway = Math.sin(t * .55);
    // 서 있기(참고: 게임 대기 동작 원칙): 한쪽 다리에 체중(짝다리) → 7.5초마다 천천히 반대쪽으로, 숨 1~2cm, 머리는 살짝 떠다님, 팔은 몸에 붙이고 팔꿈치·손목·손가락을 살짝 굽힌다
    const ph = this.ph ??= Math.random() * 20, wsn = Math.sin((t + ph) * 2 * Math.PI / 7.5), w = Math.tanh(2.6 * wsn) / Math.tanh(2.6);
    const wk = !this.sitting && this.act !== 'walk' && !this._rest ? (this.isSD ? .6 : 1) : 0, aU = this.isSD ? 1.36 : 1.42;
    const ai = this.armIn || 0, P = { lU: -aU, rU: aU, lX: -.05, rX: -.05, lY: -.04, rY: .04, lL: -.32 - .04 * Math.max(0, w), rL: .32 + .04 * Math.max(0, -w), lZ: -ai, rZ: ai, sp: .015 * br, hd: Math.sin(t * .7) * .05, hx: Math.sin(t * .9) * .025 + .03,
      hip: 0, lLeg: 0, rLeg: 0, lKnee: 0, rKnee: 0, lFoot: null, rFoot: null, bow: 0, hipY: 0, hipZ: sway * .02, gait: this.gait || 1, sdb: this.isSD ? 1 : 0, leg: this.leg, curl: .38, lHandZ: -.36, rHandZ: .36, tilt: 0, point: 0,
      roll: .055 * w * wk, hipX: .028 * w * wk, shU: 0, br: br * wk };
    if (wk) { const fl = Math.max(0, -w) * wk, fr = Math.max(0, w) * wk; P.lLeg -= .12 * fl; P.lKnee += .24 * fl; P.rLeg -= .12 * fr; P.rKnee += .24 * fr; P.hip -= .004 * Math.abs(w) * wk }
    if (this.mood && MOODS[this.mood] && this.act !== 'walk' && !this.sitting) { P.lZ = P.rZ = 0; MOODS[this.mood].p(P, t) }
    if (this.act) {
      this.actT += dt * (this.act === 'walk' ? this.gait || 1 : 1); P.lZ = P.rZ = 0;
      if (ACTIONS[this.act](this.actT, P)) { if (this.act === 'win') this.setExpr(this.expr0 || 'neutral'); this.act = null; const f = this.then; this.then = null; f && f() }
    }
    if (this.sitting) { P.lZ = P.rZ = 0; P.lLeg = P.rLeg = -1.5; P.lKnee = P.rKnee = 1.5; P.hip = -(this.hipY - this.kneeY - .03) / (this.vrm.scene.scale.y || 1); P.hipZ *= .3;
      if (this.act === 'bow') P.bow *= .35;
      if (!this.act || /nod|shake|bow/.test(this.act)) { P.lX = P.rX = -.08; P.lU = -1.38; P.rU = 1.38; P.lL = -.8; P.rL = .8; P.curl = .35 }
      if (this.ride) { P.lX = P.rX = -1.0; P.lU = -1.15; P.rU = 1.15; P.lL = -.3; P.rL = .3; P.curl = .85 } }
    // 실험실(poselab)에서 자세 값을 덮어써 볼 때만 쓴다
    if (this.dbgP) Object.assign(P, this.dbgP);
    if ((this.talking || this.gCur) && !this.ride && !(this.act && !/nod|shake|happy/.test(this.act))) this.gesture(dt, P);
    const LL = this.leg ? this.leg.a + this.leg.b : .8;
    set('hips', 0, P.hipY, P.hipZ * .5 + P.roll);
    set('leftShoulder', 0, 0, .018 * P.br + P.shU); set('rightShoulder', 0, 0, -.018 * P.br - P.shU);
    set('leftUpperArm', P.lX, P.lY, P.lU); set('rightUpperArm', P.rX, P.rY, P.rU);
    set('leftLowerArm', 0, P.lL, P.lZ); set('rightLowerArm', 0, P.rL, P.rZ); set('rightHand', 0, 0, P.rHandZ); set('leftHand', 0, 0, P.lHandZ);
    set('spine', P.bow * .5 + P.sp * .05, -P.hipY * .9, -P.hipZ * .6 - P.roll * .55); set('chest', P.bow * .5 - P.sp * .05, -P.hipY * .6, -P.roll * .35); set('upperChest', -P.sp * .04, 0, 0);
    set('neck', P.hx, 0, 0); set('head', P.hx * .5, P.hd, P.hd * .3 + P.tilt + P.roll * .15);
    set('leftUpperLeg', P.lLeg, 0, -P.hipZ * .3 - P.roll - P.hipX / LL); set('rightUpperLeg', P.rLeg, 0, -P.hipZ * .3 - P.roll - P.hipX / LL); set('leftLowerLeg', P.lKnee, 0, 0); set('rightLowerLeg', P.rKnee, 0, 0);
    set('leftFoot', this.sitting ? 0 : P.lFoot ?? -P.lKnee * .3, 0, 0); set('rightFoot', this.sitting ? 0 : P.rFoot ?? -P.rKnee * .3, 0, 0);
    for (const side of ['left', 'right']) { const sg = side === 'left' ? 1 : -1;
      for (const f of FING) { const c = side === 'right' && P.point && f === 'Index' ? 0 : side === 'right' && P.point ? 1.1 : P.curl;
        for (const [s, m] of [['Proximal', 1], ['Intermediate', 1.1], ['Distal', .8]]) { const n = side + f + s; if (f === 'Thumb') set(n, 0, sg * c * .4 * m, 0); else set(n, 0, 0, sg * c * m * (f === 'Index' ? .8 : 1)) } } }
    // 코드 자세가 건드리지 않는 뼈(발가락·엄지 뿌리 등)도 모션캡처 값으로
    if (A) for (const n of MO.bones) if (!done.has(n)) { const b = B(n); if (b) put(n, b, mix(n, _q.identity())) }
    // 엉덩이 위치: 모션캡처 값은 다리 길이 단위 → 이 캐릭터 다리 길이를 곱한다
    const h = B('hips'); if (h) { const y0 = (h.userData.y0 ??= h.position.y), x0 = (h.userData.x0 ??= h.position.x), z0 = (h.userData.z0 ??= h.position.z), wl = A ? W.legs : 0;
      const ty = y0 + P.hip + (wl ? (A.hip.y * LL - P.hip) * wl : 0), tx = x0 + P.hipX * S + (wl ? (A.hip.x * LL * S - P.hipX * S) * wl : 0), tz = z0 + (wl ? A.hip.z * LL * S * wl : 0);
      h.position.y += (ty - h.position.y) * k; h.position.x += (tx - h.position.x) * k; h.position.z += (tz - h.position.z) * k }
    // GNM 방식 꼬임 나누기: 손의 비틀림 절반을 아래팔이 받아 손목이 가늘게 비틀리지 않게
    shareTwist(B('leftLowerArm'), B('leftHand'), _X, .5); shareTwist(B('rightLowerArm'), B('rightHand'), _X, .5);
  }
  // 재킷·셔츠·조끼에 넥타이 소품을 걸면, 몸 앞에 뜨는 입체 넥타이 대신 옷 위에 그린 넥타이를 같은 색으로 보여 준다(둘 다 나오면 넥타이가 두 개가 된다)
  syncTie() {
    const t = this.ward.on.top, n = this.dresser.on.neck, on = !!n && n.id === 'tie', c = on ? n.color : null; if (t === this._tieT && n === this._tieN && c === this._tieC) return; this._tieT = t; this._tieN = n; this._tieC = c;
    const M = t ? [...(t.obj.userData.mats || []).map(q => q.mat), t.obj.userData.under].filter(m => m && m.userData.tieY) : [];
    for (const m of M) { const u = m.userData.u; u.tie.value = on ? m.userData.tieY : 0; if (on) u.cT.value.set(c); m.uniformsNeedUpdate = true }
    if (on) n.obj.visible = !M.length;
  }
  update(dt, cam) {
    this.t += dt; this.syncTie(); this.pose(dt);
    this.glanceT -= dt; if (this.glanceT < 0) { this.glance = this.glance ? 0 : 1; this.glanceT = this.glance ? .7 + Math.random() * .6 : 2.5 + Math.random() * 3; this.off = new THREE.Vector3((Math.random() - .5) * .5, (Math.random() - .3) * .25, 0) }
    if (this.lookAt) this.lookT.position.copy(this.lookAt); else if (cam) this.lookT.position.copy(cam.position); if (this.glance && this.off) this.lookT.position.add(this.off);
    this.lookT.updateMatrixWorld();
    this.blinkT -= dt; const bl = this.blinkT < 0 ? Math.sin(Math.min(1, -this.blinkT / .15) * Math.PI) : 0; if (this.blinkT < -.15) this.blinkT = 2 + Math.random() * 3.5;
    const em = this.vrm.expressionManager; if (em) { em.setValue('blink', this.expr === 'happy' ? 0 : bl); if (this.expr === 'neutral' && !this.mood) em.setValue('relaxed', .15) }
    this.vrm.update(Math.min(dt, 1 / 30)); this.dresser.tick(dt);
    if (this.act === 'walk' && this.moW && this.moW.legs > .5 && dt > 0) this.footLock(dt); else { this.vNow = 0; this.fl = null }
  }
  /* 발 고정용 속도 재기: 발목·발볼 4점의 높이를 캐릭터 기준으로 보고, 각 점이 최근에 가장 낮았던 높이(=땅) 대비 지금 가장 낮은 점을 디딤점으로 본다.
     디딤점이 몸 기준으로 뒤로 간 거리/시간 = 이번에 앞으로 가야 할 속도. 다음 프레임 이동에 쓴다(한 프레임 늦어도 눈에 안 띔). */
  footLock(dt) {
    const hb = this.hb, S = this.scene, F = this.fl ??= { g: [9, 9, 9, 9], z: [0, 0, 0, 0], j: -1 }, pts = ['leftFoot', 'leftToes', 'rightFoot', 'rightToes'];
    S.updateMatrixWorld(true); let j = 0, best = 9; const y = [], z = [];
    for (let i = 0; i < 4; i++) { const o = hb(pts[i]); if (!o) return; o.getWorldPosition(_v); S.worldToLocal(_v); y[i] = _v.y; z[i] = _v.z; F.g[i] = Math.min(F.g[i] + dt * .01, _v.y); const d = _v.y - F.g[i]; if (d < best) { best = d; j = i } }
    const mv = this.moWalkV() * (this.gait || 1);
    if (F.j === j) { const v = (F.z[j] - z[j]) / dt * (S.scale.z || 1); if (v > 0 && v < mv * 2.2) this.vNow = this.vNow ? this.vNow + (v - this.vNow) * .6 : v }
    if (!this.vNow) this.vNow = mv;
    F.j = j; for (let i = 0; i < 4; i++) F.z[i] = z[i];
  }
  dispose() { this.scene.removeFromParent(); VRMUtils.deepDispose(this.vrm.scene) }
}
