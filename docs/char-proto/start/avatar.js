// 영업 길드 · VRoid 아바타 한 명을 다루는 클래스 (자세·표정·시선·동작·옷장·소품)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { Dresser, SLOTS, measureHead } from './dress.js';
import { sculpt } from './sculpt.js';
import { Wardrobe, Painter, WEAR } from './wardrobe.js';
import { shareTwist } from './motion.js';
import { solveArm, mirror, armOut, swing } from './arm.js';
import { Gait, fitStride } from './gait.js';

const loader = new GLTFLoader(); loader.register(p => new VRMLoaderPlugin(p));
const FING = ['Thumb', 'Index', 'Middle', 'Ring', 'Little'];
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _mq = new THREE.Quaternion(), _X = new THREE.Vector3(1, 0, 0), _nz = new THREE.Quaternion(), _mq2 = new THREE.Quaternion(), _hq = new THREE.Quaternion();
const _at = {}, _ao = armOut(), FS = { Index: .1, Middle: .03, Ring: -.04, Little: -.12 }, FC = { Index: .8, Middle: .95, Ring: 1.05, Little: 1.12 }, ARMN = [['sh', 'Shoulder'], ['up', 'UpperArm'], ['lo', 'LowerArm'], ['ha', 'Hand']];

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
const ACTMASK = { wave: ['armR', 'fingR'], think: ['armR', 'fingR', 'armL', 'fingL', 'head'], point: ['armR', 'fingR'], bow: ['torso', 'head', 'armL', 'armR', 'fingL', 'fingR'], nod: ['head'], shake: ['head'], jump: MGRPS, win: MGRPS, happy: ['torso', 'head', 'armL', 'armR', 'fingL', 'fingR'] };

async function parse(buf) {
  const gltf = await loader.parseAsync(buf.slice(0), '');
  const v = gltf.userData.vrm; VRMUtils.removeUnnecessaryVertices(gltf.scene); VRMUtils.rotateVRM0(v);
  return v;
}

/* 동작 정의: 기본 자세 값(P)을 시간 k에 따라 바꾼다. true를 돌려주면 끝.
   팔은 관절 각이 아니라 '손목이 갈 자리'로 적는다(arm.js가 팔꿈치·손목을 사람 관절 범위 안에서 푼다).
   L(P, {...}) / R(P, {...}): x 바깥 · y 위 · z 앞(어깨 관절 원점, 팔 길이 = 1), n 손바닥이 향할 쪽, O 팔꿈치 벌리기, W 손목 젖히기, D 손목 옆으로, C 손가락 굽힘
   P.g = 이 캐릭터의 기준점(팔 길이 단위): m 몸 한가운데 x, cy·cz 턱 높이·앞, hip 골반 높이, bz 배 앞면, out 팔을 내렸을 때 손 x */
const sst = x => (x = x < 0 ? 0 : x > 1 ? 1 : x) * x * (3 - 2 * x);
const AK = ['x', 'y', 'z', 'O', 'W', 'D'];
const setArm = s => (P, o) => { for (const k of AK) P[s + k] = o[k] ?? 0; const n = o.n || [-1, 0, -.2]; P[s + 'nx'] = n[0]; P[s + 'ny'] = n[1]; P[s + 'nz'] = n[2]; if (o.C != null) P[s + 'C'] = o.C };
const L = setArm('l'), R = setArm('r'), LR = (P, o) => { L(P, o); R(P, o) };
const WALK_T = 1.06; // 보통 걸음 한 주기(초, 다리 86cm 기준)
const F1 = {}, F2 = {}, SW = {};
// 다리 IK: 엉덩관절에서 발목까지 (앞 z, 아래 y)에 닿도록 허벅지·무릎을 푼다. ab = 발바닥 각(+ 발끝 아래). a1·a2 = T자세에서 허벅지·정강이가 원래 기울어 있는 각
function legIK(z, y, ab, G, P, s) {
  const D = Math.min((G.a + G.b) * .9995, Math.max(Math.abs(G.a - G.b) + 1e-3, Math.hypot(z, y))), knee = Math.acos(Math.max(-1, Math.min(1, (D * D - G.a * G.a - G.b * G.b) / (2 * G.a * G.b)))), th = Math.atan2(z, y) + Math.atan2(G.b * Math.sin(knee), G.a + G.b * Math.cos(knee));
  P[s + 'Leg'] = G.a1 - th; P[s + 'Knee'] = knee + G.a2 - G.a1; P[s + 'Foot'] = ab - P[s + 'Leg'] - P[s + 'Knee'] }
// 두 손을 배 앞에 모으기(오른손이 위): y 높이, z 앞
const fold = (P, y, z, C = .45) => { const m = P.g.m; L(P, { x: m + .19, y: y, z: z, n: [-.15, -.1, -1], C, W: -.1, D: -.3 }); R(P, { x: m + .16, y: y + .03, z: z + .07, n: [-.15, -.1, -1], C, W: -.1, D: -.3 }) };
const chin = (P, C = .95) => { const g = P.g; R(P, { x: g.m + .1, y: g.cy - .2, z: g.cz + .07, n: [-.6, .1, -1], C, W: -.1 }) };
const onHip = (P, f) => f(P, { x: P.g.out - .02, y: P.g.hip + .2, z: .1, O: 1.2, n: [-1, -.25, -.1], C: .55, W: .45 });
const ACTIONS = {
  // 손 흔들기: 위팔은 옆으로 살짝, 아래팔은 세우고 손바닥을 상대에게 → 팔꿈치를 축으로 좌우로
  wave: (k, P) => { const s = Math.sin(k * 9); R(P, { x: .46 + .13 * s, y: .3 - .035 * Math.abs(s), z: .2, n: [0, .05, 1], C: .1, D: -.2 * s }); P.tilt = .06; return k > 2.2 },
  jump: (k, P) => { const j = Math.max(0, Math.sin(Math.min(1, k / .75) * Math.PI)), c = 1 - j; P.hip = j * .14; LR(P, { x: .12 * c + .46 * j, y: -.94 * c + .34 * j, z: .1 * c + .26 * j, n: [-.8, -.1, .5], C: .9 }); P.lKnee = P.rKnee = j * .35; P.lLeg = P.rLeg = -j * .25; P.hx -= j * .08; return k > .9 },
  // 만세: 두 주먹을 머리 옆 위로, 팔꿈치는 바깥으로 살짝 굽힌 채 들썩
  win: (k, P) => { const b = Math.sin(k * 7); LR(P, { x: .4, y: .62 + .06 * b, z: .16, O: .25, n: [-.6, 0, .8], C: 1 }); P.hip = Math.abs(Math.sin(k * 5.5)) * .05; P.hx -= .05; return k > 2.6 },
  // 걷기: gait.js가 계산해 둔 발 길을 따라 다리를 풀고, 골반·몸통·팔은 사람 보행 자료대로 움직인다
  walk: (k, P) => { const G = P.leg; if (!G) return false; const amp = P.amp, pl = P.wp, c = Math.cos(2 * Math.PI * pl), f = P.fem;
    P.gt.foot(G, amp, pl, F1); P.gt.foot(G, amp, pl + .5, F2); const e = Math.min(1, amp);
    P.hipY = -.085 * e * c;                                    // 앞으로 나간 다리 쪽 골반이 앞으로(왼발 착지 = 왼쪽 앞)
    P.roll = (f ? .075 : .045) * e * Math.sin(2 * Math.PI * (pl + .04)); // 디딤 쪽 골반이 높고 반대쪽이 내려간다
    P.hipX = (f ? .02 : .024) * e * Math.cos(2 * Math.PI * (pl - .31));  // 디딤발 위로 몸무게가 옮겨 간다
    P.hip = F1.hip + G.a + G.b - G.rest; P.lAd = P.rAd = f ? .05 : .02;
    for (const [F, s, sg] of [[F1, 'l', 1], [F2, 'r', -1]]) { legIK(F.z + sg * G.lat * Math.sin(P.hipY), G.rest + P.hip - F.lift + sg * G.lat * Math.sin(P.roll), F.ab, G, P, s); P[s + 'Toe'] = -Math.min(.7, Math.max(0, F.ab)) * F.toe }
    P.bow = .035 + .02 * e; P.hx += .01 - .012 * Math.cos(4 * Math.PI * (pl - .1)) * e; P.hd = 0; P.tilt = 0;
    // 팔: 반대쪽 다리와 함께, 어깨에서 흔들고 앞으로 올 때 팔꿈치가 조금 더 굽는다(살짝 늦게 따라온다)
    for (const [s, set, sg] of [['l', L, -1], ['r', R, 1]]) { const a = Math.cos(2 * Math.PI * (pl - .02)) * sg, q = Math.cos(2 * Math.PI * (pl - .09)) * sg; swing(P.ag, -.05 + (f ? .3 : .34) * e * a, .27 + .17 * e * q, P.g.out * 1.15, SW); set(P, { x: SW.x, y: SW.y, z: SW.z, n: [-1, -.05, -.35], C: .5, W: -.02 - .08 * q, D: .2 }) }
    return false },
  bow: (k, P) => { P.bow = Math.sin(Math.min(1, k / 1.6) * Math.PI) * .5; fold(P, -.68, P.g.bz + .06); return k > 1.7 },
  // 턱 괴고 생각: 오른손은 턱, 왼팔은 배를 가로질러 오른 팔꿈치를 받친다
  think: (k, P) => { chin(P); L(P, { x: P.g.m - .2, y: -.46, z: P.g.bz + .1, n: [0, .5, -1], C: .5 }); P.tilt = .1; P.hd = .1; P.hx += .05; return k > 2.4 },
  nod: (k, P) => { P.hx += Math.sin(Math.min(k, 1.2) / 1.2 * Math.PI * 3) * .13; return k > 1.2 },
  shake: (k, P) => { P.hd = Math.sin(Math.min(k, 1.2) / 1.2 * Math.PI * 4) * .22; return k > 1.2 },
  point: (k, P) => { const e = sst(k / .35); R(P, { x: .1, y: -.16 + .1 * e, z: .7 + .24 * e, n: [-.6, -1, 0], C: 1.1 }); P.point = 1; P.tilt = -.04; return k > 2 },
  // 신남: 가슴 앞에 두 주먹
  happy: (k, P) => { const b = Math.abs(Math.sin(k * 7)); P.hip = b * .03; LR(P, { x: P.g.m + .24, y: -.2 + .05 * b, z: .4, O: .15, n: [-1, 0, -.1], C: 1 }); P.tilt = Math.sin(k * 4) * .06; return k > 1.4 },
};

/* 대화 손짓: 말하는 동안 짧은 동작 여러 개를 무작위로 이어 붙인다(같은 동작 연속 X).
   각 동작은 서 있는 자세·무드 위에 부드럽게 얹혔다가(들어올 때 .32초, 나갈 때 .38초) 빠진다. 앉아 있어도 팔·머리만 움직인다. */
export const GEST = {
  beatR: { d: 1.6, f: (k, P) => { const b = Math.sin(k * 8.5); R(P, { x: .12, y: -.36 + .05 * b, z: .54, n: [-.75, .65, .1], C: .25, W: .1 }); P.hx += .022 * b; P.tilt += .03 } },
  beatL: { d: 1.5, f: (k, P) => { const b = Math.sin(k * 8); L(P, { x: .12, y: -.38 + .05 * b, z: .52, n: [-.75, .65, .1], C: .25, W: .1 }); P.hx += .02 * b; P.tilt -= .03 } },
  openBoth: { d: 1.8, f: (k, P) => { const e = sst(k / .7); LR(P, { x: .1 + .2 * e, y: -.4, z: .5, n: [-.35, 1, .15], C: .15, W: .12 }); P.tilt += .05; P.hx -= .03 } },
  chest: { d: 1.7, f: (k, P) => { R(P, { x: P.g.m + .26, y: -.24, z: P.g.bz + .09, O: .3, n: [-.15, 0, -1], C: .18, W: -.5 }); P.hx += .05; P.bow += .03 } },
  sweepR: { d: 1.9, f: (k, P) => { const s = sst(k / 1.2); R(P, { x: -.06 + .5 * s, y: -.36 + .04 * s, z: .56 - .1 * s, n: [-.3, 1, .3], C: .15, W: .1 }); P.hd -= .08 * s } },
  count: { d: 1.7, f: (k, P) => { R(P, { x: .16, y: -.04 + .02 * Math.sin(k * 6), z: .42, n: [-.5, 0, .8], C: 1.1 }); P.point = 1; P.tilt -= .03; P.hx += .03 * Math.sin(k * 6) } },
  chin: { d: 2.0, f: (k, P) => { chin(P); P.hd += .1; P.tilt += .06 } },
  shrug: { d: 1.5, f: (k, P) => { const s = Math.sin(Math.min(1, k / 1.1) * Math.PI); LR(P, { x: .36, y: -.36, z: .4, n: [-.1, 1, .25], C: .1, W: .25 }); P.shU = .16 * s; P.tilt += .08 * s } },
  fist: { d: 1.5, f: (k, P) => { R(P, { x: .08, y: -.14 + .06 * Math.sin(k * 9), z: .42, n: [-1, 0, -.1], C: 1.15 }); P.hx -= .02 } },
  hands: { d: 2.0, f: (k, P) => { fold(P, -.46, P.g.bz + .16, .5); P.tilt += .05 } },
};
const GPOOL = { def: ['beatR', 'openBoth', 'beatL', 'sweepR', 'chest'], smile: ['beatR', 'openBoth', 'beatL', 'sweepR', 'chest'], laugh: ['openBoth', 'chest', 'beatR'], explain: ['beatR', 'sweepR', 'count', 'beatL', 'openBoth'],
  serious: ['count', 'beatR', 'fist'], sad: ['chest', 'hands'], angry: ['fist', 'beatR', 'openBoth'], surprised: ['openBoth', 'chest'], shy: ['hands', 'chest'], worry: ['chin', 'chest', 'shrug'], confident: ['fist', 'chest', 'beatR', 'count'] };

/* 대화 감정(무드) 10종: 표정 섞기 + 계속 유지되는 자세. 짧은 동작(ACTIONS)이 오면 그 위에 덮인다.
   대사 흐름에 맞춰 emote(이름)으로 바꾼다. */
export const MOODS = {
  smile: { n: '미소', ex: { happy: .6 }, p: (P, t) => { fold(P, -.56, P.g.bz + .08); P.tilt = .07 + Math.sin(t * 1.3) * .02 } },
  laugh: { n: '웃음', ex: { happy: 1 }, p: (P, t) => { const b = Math.abs(Math.sin(t * 7)); P.hip = b * .012; const g = P.g; R(P, { x: g.m + .15, y: g.cy - .13, z: g.cz + .13, n: [-.45, .1, -1], C: .35, W: -.15 }); L(P, { x: g.m + .02, y: -.52, z: g.bz + .06, n: [-.1, 0, -1], C: .4 }); P.hx -= .06 + b * .03; P.tilt = .1 } },
  // 진지: 팔짱
  serious: { n: '진지', ex: { neutral: 1 }, p: P => { const g = P.g; L(P, { x: g.m - .16, y: -.36, z: g.bz + .07, n: [0, .2, -1], C: .35 }); R(P, { x: g.m - .14, y: -.3, z: g.bz + .2, n: [0, -.2, -1], C: .35 }); P.hx += .02; P.hd = 0 } },
  sad: { n: '슬픔', ex: { sad: .9 }, p: P => { P.hx += .24; fold(P, -.74, P.g.bz + .03, .5); P.shU = -.04; P.bow = .07; P.tilt = -.05 } },
  // 화남: 두 손을 허리에
  angry: { n: '화남', ex: { angry: .95 }, p: P => { onHip(P, L); onHip(P, R); P.hx -= .05; P.hd = 0 } },
  surprised: { n: '놀람', ex: { surprised: 1 }, p: (P, t) => { LR(P, { x: P.g.m + .42, y: -.1, z: .4, O: .1, n: [-.2, .1, 1], C: .08, W: .1 }); P.hx -= .08; P.hip = .01; P.shU = .05 } },
  // 수줍음: 오른손 손가락으로 볼을 긁적, 왼손은 내린 채
  shy: { n: '수줍음', ex: { happy: .35, relaxed: .45 }, p: (P, t) => { const g = P.g; R(P, { x: g.m + .27, y: g.cy - .24 + .012 * Math.sin(t * 7), z: g.cz + .08, n: [-1, 0, -.7], C: .95, W: -.15 }); P.point = 1; P.hx += .1; P.tilt = .13; P.hipZ = Math.sin(t * 1.6) * .045; P.lKnee = .12 } },
  worry: { n: '고민', ex: { sad: .45 }, p: P => { chin(P); L(P, { x: P.g.m - .2, y: -.46, z: P.g.bz + .1, n: [0, .5, -1], C: .5 }); P.tilt = .1; P.hd = .1 } },
  // 자신감: 오른 주먹은 가슴, 왼손은 허리
  confident: { n: '자신감', ex: { happy: .45 }, p: P => { R(P, { x: P.g.m + .24, y: -.2, z: P.g.bz + .1, O: .3, n: [-.15, 0, -1], C: 1, W: -.35 }); onHip(P, L); P.hx -= .06 } },
  explain: { n: '설명', ex: { happy: .2 }, p: (P, t) => { R(P, { x: .24, y: -.34 + .04 * Math.sin(t * 3), z: .52, n: [-.35, 1, .2], C: .15, W: .1 }); P.tilt = .04 } },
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
  if (ident) return { h: 1, head: 1, sh: 1, tr: 1, arm: 1, armU: 1, armF: 1, hand: 1, armL: 1, hip: 1, leg: 1, legL: 1 };
  const m = g === 'm', d = { ...bodyBase(g), ...(bp || {}) };
  // 성별 차이(기본 체형): 남자는 어깨·몸통·팔이 넓고 굵게, 골반은 좁게 / 여자는 어깨 좁고 골반 넓게, 팔은 가늘게
  // 굴곡(가슴·허리·엉덩이·허벅지·종아리)은 sculpt.js가 만들고, 여기서는 뼈대의 크기만 정한다. armU·armF = 위팔·아래팔 길이(남자 모델은 위팔이 아래팔보다 짧게 만들어져 있어 실제 비율로 바꾼다), hand = 손 크기
  const G = m ? { sh: 1.1, tr: 1.12, arm: 1.16, armU: 1.17, armF: .95, hand: 1.05, hip: .96, leg: 1.07 } : { sh: 1.2, tr: 1, arm: 1.1, armU: 1, armF: 1, hand: 1.08, hip: 1.07, leg: 1.07 };
  // 나이: 20대 초반은 머리가 조금 크고 팔다리 가늘게, 40대 이후는 몸통이 조금 두껍게
  const a = d.age, young = Math.max(0, (24 - a) / 6), mid = Math.max(0, Math.min(1, (a - 38) / 20));
  // 키에 따른 비율(GNM Body 실측 통계, 6,000명 표본의 '키 1% ↑ → 부위 x% ↑' 탄성): 팔 1.06 · 어깨 1.09 · 골반 너비 0.22 · 다리 1.01
  // 몸 전체를 키 배율(h)로 키운 뒤, 탄성이 1과 다른 만큼만 부위별로 더하거나 뺀다 → 큰 사람은 팔·어깨가 조금 더 길고 넓게, 골반은 거의 그대로
  const r = d.ht / bodyBase(g).ht, el = e => Math.pow(r, e - 1);
  return { h: d.ht / (m ? 172 : 160), head: 1 + young * .04, sh: G.sh * d.sh * el(1.092), tr: G.tr * d.tr * (1 + mid * .06), arm: G.arm * d.arm * (1 - young * .04), armL: d.armL * el(1.062), armU: G.armU, armF: G.armF, hand: G.hand, hip: G.hip * d.hip * el(.22), leg: G.leg * d.leg * (1 - young * .03), legL: d.legL * el(1.009) };
}

export class Avatar {
  // opts: { scale(키), heads(등신, 기본 6), tee(원래 상의가 막힌 티셔츠면 1), hairFrom: ArrayBuffer(머리를 빌려 올 다른 VRoid 파일) }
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
    sculpt(v, opts.sculpt ?? 1);
    this.ward = new Wardrobe(v); this.ward.tee = !!opts.tee; if (opts.tee) this.ward.updateBody(); this.paint = new Painter(v.scene);
    const rig = { head: hb('head'), neck: hb('neck'), torso: [hb('spine'), hb('chest'), hb('upperChest')], hand: hb('rightHand'), eyes: [hb('leftEye'), hb('rightEye')].filter(Boolean), flip: this.v0, headSet: [hb('head'), hb('leftEye'), hb('rightEye'), hb('jaw')] };
    // 머리(안경·모자 자리)는 고개가 똑바른 T자세에서, 몸은 편하게 선 자세에서 잰다
    const headM = measureHead(v.scene, rig); this.pose(0, true); v.update(0); v.scene.updateMatrixWorld(true);
    this.dresser = new Dresser(v.scene, rig, { hatS: 1.18, hatY: .08, eyeY: -.1, eyeZ: -.1, glS: .92 }, headM);
    // 등신 맞추기: 턱·정수리·키를 재서 '키 ÷ 머리 = heads(기본 6)'이 되도록 머리뼈 크기를 정한다 (모자도 머리뼈 아래라 같이 바뀜)
    this.heads = opts.heads || 6; this.measure(); this.fixBones();
    this.headY = hb('head').getWorldPosition(_v).y;
    this.hipY = hb('hips').getWorldPosition(_v).y; this.kneeY = hb('leftLowerLeg').getWorldPosition(_v).y; this.footY = hb('leftFoot').getWorldPosition(_v).y;
    this.resetSprings();
  }
  // 원본 그물에서 한 번만 재는 값(T자세, 화면 배율 1 기준): 턱·정수리 높이, 몸통 반너비·앞 두께, 골반 반너비
  measure() {
    const hb = this.hb, V = () => new THREE.Vector3(), rest = n => { const p = V(); let o = hb(n); while (o && o !== this.vrm.scene) { p.add(o.position); o = o.parent } return p }; // VRoid는 뼈가 모두 똑바로라 자리만 더하면 된다
    const hd = rest('head'), uc = rest('upperChest').lengthSq() ? rest('upperChest') : rest('chest'), hp = rest('leftUpperLeg'), sx = Math.abs(rest('leftUpperArm').x), F = this.v0 ? -1 : 1, M = { hd, uc, chin: 9, face: -9, hair: -9, hw: 0, dp: 0, hipW: 0 };
    this.vrm.scene.traverse(o => { if (!o.isMesh || !o.geometry.attributes.position) return; const at = o.geometry.attributes.position, tr = o.name === 'hair-transplant', ix = o.geometry.index, ms = [].concat(o.material);
      if (!tr && !o.isSkinnedMesh) return; const gs = o.geometry.groups.length ? o.geometry.groups : [{ start: 0, count: ix ? ix.count : at.count, materialIndex: 0 }];
      for (const g of gs) { const m = ms[g.materialIndex] || ms[0], nm = m.name || ''; if (m.isOutline || !tr && o.visible === false) continue; const face = /Face_00_SKIN/i.test(nm), hair = tr || /HAIR/i.test(nm), bd = /Body_00_SKIN|Tops|Bottoms|Onepiece/i.test(nm); if (!face && !hair && !bd) continue;
        for (let i = g.start; i < g.start + g.count; i += bd ? 3 : 1) { const j = ix ? ix.getX(i) : i, x = at.getX(j), y = at.getY(j) + (tr ? hd.y : 0), z = at.getZ(j) * F;
          if (face) { M.face = Math.max(M.face, y); if (Math.abs(x) < .02 && z - hd.z * F > .03) M.chin = Math.min(M.chin, y) } else if (hair) { if (Math.abs(x) < .05) M.hair = Math.max(M.hair, y) }
          else if (y < uc.y + .02 && y > uc.y - .24) { M.hw = Math.max(M.hw, Math.abs(x) < sx * 1.6 + .03 ? Math.abs(x) : 0); if (Math.abs(x) < .09) M.dp = Math.max(M.dp, z - uc.z * F) } else if (y < hp.y + .06 && y > hp.y - .1) M.hipW = Math.max(M.hipW, Math.abs(x)) } } });
    if (M.hair < 0) M.hair = M.face + .04; M.crown = (Math.max(M.face, M.hair) + M.face) / 2; this.M = M;
  }
  /* 뼈 배율이 자식의 '굽힘'을 찌그러뜨리지 않게: 굵기만 키운 위팔을 굽히면 아래팔이 그 배율만큼 길어지고 비스듬해진다(남자 팔꿈치를 굽히면 26 → 31cm).
     그래서 팔·다리 뼈는 '부모 배율을 되돌린 뒤 회전하고 내 배율을 건다': 행렬 = 자리 · 부모배율⁻¹ · 회전 · 내 배율 */
  fixBones() {
    const one = [1, 1, 1]; this.BS = {}; for (const [n, par] of [['neck', 'spine'], ['Shoulder', 'spine'], ['UpperArm', null], ['LowerArm', 'UpperArm'], ['Hand', 'LowerArm'], ['UpperLeg', 'hips'], ['LowerLeg', 'UpperLeg'], ['Foot', 'LowerLeg']]) for (const sd of n === 'neck' ? [''] : ['left', 'right']) {
      const o = this.hb(sd + n); if (!o) continue; const B = this.BS, dp = () => (par && (B[par] || B[sd + par])) || one, dm = () => B[sd + n] || one;
      o.updateMatrix = function () { const p = dp(), q = dm(), e = this.matrix.makeRotationFromQuaternion(this.quaternion).elements; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) e[c * 4 + r] *= q[c] / p[r]; e[12] = this.position.x; e[13] = this.position.y; e[14] = this.position.z; this.matrixWorldNeedsUpdate = true } }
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
  // 사무실(2.5D) 모드 표시. 예전엔 머리를 키운 미니 비율이었지만 지금은 모든 화면이 같은 6등신이다
  sd(on, quiet) {
    on = !!on; if (on === !!this.isSD) return; this.isSD = on; this.scales();
    if (!quiet) this.resetSprings();
  }
  // 체형: 키·나이·어깨·몸통·팔·골반·다리(굵기/길이)를 뼈 크기로 조절. 성별 기본값이 다르다(남: 넓은 어깨·굵은 몸통·팔).
  // 자식 뼈는 부모 크기를 물려받으므로, 원하는 '최종' 크기가 되도록 부모 몫을 나눠 준다 (예: 팔은 몸통·어깨가 넓어진 만큼 되돌림).
  body(bp) { this.bodyP = bp ? { ...bp } : null; this.scales(); this.resetSprings() }
  bodyVals() { return bodyScale(this.c && this.c.g, this.bodyP) }
  scales() {
    const hb = this.hb, R = this._rest, B = R ? bodyScale(null, null, true) : this.bodyVals();
    const set = (n, x, y, z) => { const o = hb(n); if (o) o.scale.set(x, y, z) }, D = this.BS || {};
    const p = B.hip, pz = (p + 1) / 2, b = B.tr, w = B.sh, t = B.arm, al = B.armL, lt = B.leg, ll = B.legL;
    set('hips', p, 1, pz); set('spine', b / p, 1, b / pz); D.hips = [p, 1, pz]; D.spine = [b, 1, b]; D.neck = [1, 1, 1];
    const s0 = this.s0 ?? (this.s0 = this.vrm.scene.scale.x), h = R ? 1 : B.h, M = this.M;
    const drop0 = M ? (this.hipY - this.footY) / s0 * (1 - ll) : 0;
    // 머리뼈 배율 s: (목 위 높이 + s·정수리) = heads · s·(정수리 - 턱). 서 있을 땐 고개가 살짝 숙어 머리가 세로로 조금 길어 보이므로 그만큼(tl) 더한다 → '화면에서 본' 비율이 heads가 된다
    const tl = M ? .008 + .3 * Math.max(0, M.hair - M.face) : 0, hs = R || !M ? 1 : (M.hd.y - drop0) / (this.heads * (M.crown - M.chin + tl) - (M.crown - M.hd.y)), hd = hs * B.head; this.hs0 = hs; set('head', hd, hd, hd);
    for (const sdn of ['left', 'right']) {
      // 어깨 너비는 위팔 관절을 바깥으로 '옮겨서' 만든다(어깨뼈를 늘리면 팔 좌표계가 찌그러진다)
      const so = hb(sdn + 'Shoulder'), ua = hb(sdn + 'UpperArm'); D[sdn + 'Shoulder'] = [1, 1, 1];
      if (ua) { const p0 = ua.userData.p0 ??= ua.position.clone(), c0 = so ? (so.userData.p0 ??= so.position.clone()) : null, S = Math.abs(c0 ? c0.x : 0), C = Math.max(1e-4, Math.abs(p0.x)); ua.position.copy(p0).multiplyScalar(((S + C) * b * w - S * b) / C) }
      D[sdn + 'UpperArm'] = [al * B.armU, t, t]; D[sdn + 'LowerArm'] = [al * B.armF, t, t]; D[sdn + 'Hand'] = [B.hand, B.hand, B.hand]; D[sdn + 'UpperLeg'] = D[sdn + 'LowerLeg'] = [lt, ll, lt]; D[sdn + 'Foot'] = [1, 1, 1];
    }
    this.vrm.scene.scale.setScalar(s0 * h);
    this.sdDrop = (this.hipY - this.footY) * (1 - ll) * h; this.vrm.scene.position.y = -(this.sdDrop || 0);
    this.vrm.scene.updateMatrixWorld(true); this.legGeo(); if (M) this.armGeo(b, al * B.armU, al * B.armF, hs);
  }
  // 팔 치수(미터가 아니라 모델 단위, 가슴뼈 기준, 왼쪽 +x · 앞 +z)와 손 동작용 기준점(팔 길이 = 1)
  armGeo(b, au, af, hs) {
    const hb = this.hb, M = this.M, F = this.v0 ? -1 : 1, c = p => new THREE.Vector3(Math.abs(p.x), p.y, p.z * F), C = c(hb('leftShoulder').position), S = c(hb('leftUpperArm').position), la = hb('leftLowerArm').position.length() * au, lb = hb('leftHand').position.length() * af; C.x *= b; C.z *= b;
    const G = this.ag = { C, S, la, lb, hw: M.hw * b, dp: M.dp * b + .012, y0: -.34, y1: .1 }, A = la + lb, J = C.clone().add(S), nk = hb('neck').position, hd = hb('head').position, hy = nk.y + hd.y, hz = nk.z * F * b + hd.z * F;
    const hipY = hb('leftUpperLeg').position.y - hb('spine').position.y - hb('chest').position.y - (hb('upperChest') ? hb('upperChest').position.y : 0);
    // 무릎 위: 엉덩관절에서 허벅지 58% 앞, 허벅지 두께만큼 위
    const uL = hb('leftLowerLeg').position.length() * (this.BS && this.BS.leftUpperLeg ? this.BS.leftUpperLeg[1] : 1), hx = Math.abs(hb('leftUpperLeg').position.x);
    this.gp = { lap: [(hx * 1.2 - J.x) / A, (hipY + .115 * (this.BS ? this.BS.leftUpperLeg[0] : 1) - J.y) / A, (uL * .74 - .06 - J.z) / A], m: -J.x / A, cy: (hy - hs * (M.hd.y - M.chin) - J.y) / A, cz: (hz + hs * .075 - J.z) / A, hip: (hipY - J.y) / A, bz: (G.dp + .03 - J.z) / A, out: Math.max(.09, Math.min(.28, (M.hipW * (this.BS ? this.BS.hips[0] : 1) + .055 - J.x) / A)),
      // 가만히 서 있을 때: 엄지가 바지 옆선에 묻히지 않을 만큼 띄운다(어깨가 좁고 골반이 넓은 여자 몸은 더)
      rest: Math.max(.09, Math.min(.42, (M.hipW * (this.BS ? this.BS.hips[0] : 1) + (this.c && this.c.g === 'm' ? .055 : .072) - J.x) / A)) };
  }
  // 의자에 앉기 (상담용): 허벅지 수평, 무릎 90°, 팔은 테이블 위
  sit(on) { this.sitting = !!on; this.twistT = this.twist = 0; this.seatY = this.kneeY - .02 }
  /* 걷기: amp = 보폭(0.3 종종걸음 ~ 1.05 성큼), gait = 발 빠르기 배율. 디딤발이 땅에 붙어 있는 이동 속도(m/s)는 정확히 '한 주기에 가는 거리 ÷ 한 주기 시간' */
  walkT(g = this.gait || 1) { const L = this.leg ? this.leg.w : .8; return WALK_T * Math.sqrt(L / .86) / (g * (.62 + .38 * Math.min(1.05, this.amp ?? 1))) }
  walkSpeed(g) { return this.leg ? this.leg.sc * this.leg.w * (this.amp ?? 1) / this.walkT(g) : 1.2 }
  /* 한 프레임 걷기 조종: yaw = 가야 할 쪽(바닥 위 각도), dist = 남은 거리(m). 몸은 가는 방향을 똑바로 향하고(옆걸음 없음), 출발은 작은 걸음에서 점점 크게, 도착 직전엔 걸음을 줄인다.
     돌려주는 값 = 이번 프레임에 나아갈 거리(m) → 디딤발이 바닥에 붙어 있는 속도와 정확히 같다 */
  steer(dt, yaw, dist, pace = 1.15) {
    if (this.act !== 'walk') { this.play('walk'); this.gait = pace }
    let d = yaw - this.scene.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); this.scene.rotation.y += d * (1 - Math.exp(-dt * 10));
    const f = Math.max(0, Math.cos(d)); this.ampT = Math.max(.3, Math.min(1, dist / .55)) * (.35 + .65 * f); this.gait += (pace - this.gait) * (1 - Math.exp(-dt * 3));
    // 카메라(각도 0) 쪽으로 고개를 조금: 옆으로 갈 때 옆얼굴만 보이지 않게. 등지고 걸을 땐 앞을 본다
    const c = Math.atan2(Math.sin(-this.scene.rotation.y), Math.cos(-this.scene.rotation.y)); this.twistT = Math.abs(c) > 2.3 ? 0 : Math.max(-.62, Math.min(.62, c * .6));
    return this.walkSpeed() * (.25 + .75 * f) * dt;
  }
  // 멈춰 서서 yaw 쪽을 본다
  stand(dt, yaw) { if (this.act === 'walk') this.act = null; this.twistT = 0; let d = yaw - this.scene.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); this.scene.rotation.y += d * (1 - Math.exp(-dt * 7)) }
  // 다리 치수(모델 단위, 자세와 무관): 허벅지 a, 정강이 b, 원래 기울기 a1·a2(+ 앞), 발목→발볼 앞 거리 fz·높이 fy, 엉덩관절 반너비 lat, 섰을 때 엉덩관절→발목 높이 rest, 실제 다리 길이 w(m)
  legGeo() {
    const hb = this.hb, F = this.v0 ? -1 : 1, B = this.BS || {}, q = B.leftUpperLeg || [1, 1, 1], u = hb('leftUpperLeg'), l = hb('leftLowerLeg'), f = hb('leftFoot'), t = hb('leftToes'); if (!u || !l || !f) return;
    const v = o => new THREE.Vector3(Math.abs(o.position.x * q[0]), o.position.y * q[1], o.position.z * F * q[2]), A = v(l), C = v(f), a = Math.hypot(A.y, A.z), b = Math.hypot(C.y, C.z), sc = this.vrm.scene.getWorldScale(new THREE.Vector3()).y || 1;
    this.leg = { kn: this.c && this.c.g === 'm' ? 1 : .55, a, b, a1: Math.atan2(A.z, -A.y), a2: Math.atan2(C.z, -C.y), rest: -A.y - C.y, fz: t ? Math.max(.03, t.position.z * F) : (a + b) * .14, fy: t ? Math.max(.02, -t.position.y) : (a + b) * .07, lat: Math.abs(u.position.x) * (B.hips ? B.hips[0] : 1), w: (a + b) * sc }; this.leg.sc = fitStride(this.leg);
  }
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
  play(a, then) { if (a === 'walk' && this.act !== 'walk') { this.wp = .27 + (this.wfoot = !this.wfoot) * .5; this.amp = .3; this.ampT = 1 } this.act = ACTIONS[a] ? a : null; this.actT = 0; this.then = then; if (a === 'win') { this.expr0 = this.expr; this.setExpr('happy') } if (!this.act && then) then() }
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
      if (this.act === 'walk') key = null; // 걷기는 gait.js
      else if (this.sitting) key = this.talking ? 'sitTalk' : 'sit';
      else key = this.talking && TALKMO.has(this.mood) ? 'talk' : 'idle';
      if (!MO.has(key)) key = null;
    }
    if (key) {
      for (const g of MGRPS) tw[g] = 1;
      // 앉기: 다리는 의자에 맞춘 코드 자세, 팔은 테이블 위 → 몸통·머리의 숨쉬기·흔들림만 빌린다
      if (this.sitting) { tw.legs = tw.armL = tw.armR = tw.fingL = tw.fingR = 0; tw.torso = .75; tw.head = .55 }
      // 감정 자세가 있으면 팔·손은 그 자세로, 머리는 조금만(감정 표현이 먼저)
      else if (key !== 'talk' && this.mood && MOODS[this.mood]) { tw.armL = tw.armR = tw.fingL = tw.fingR = 0; tw.head = .3 }
      if (!this.sitting) tw.legs = .35;
      // 서 있는 원본 동작은 팔꿈치를 뒤로 빼고 팔을 벌린 자세다 → 팔은 자연스럽게 늘어뜨린 코드 자세를 바탕으로 원본의 흔들림만 조금 섞는다
      if (key === 'idle') { tw.fingL = tw.fingR = 0; tw.armL *= .4; tw.armR *= .4 } else if (key === 'talk') tw.fingL = tw.fingR = .45;
      if (this.act && this.act !== 'walk') for (const g of ACTMASK[this.act] || []) tw[g] = 0;
      if (key !== this.moKey) { if (this.moKey) { this.moPrev = this.moKey; this.moPT = this.moCT; this.moFade = 0 } this.moKey = key; this.moCT = (this.ph ?? 0) * 3.1 }
    }
    const W = this.moW ??= {}, a = snap || !dt ? 1 : 1 - Math.exp(-dt * (this.act === 'walk' ? 12 : 7));
    for (const g of MGRPS) W[g] = (W[g] ?? 0) + (tw[g] - (W[g] ?? 0)) * a;
    if (!this.moKey || !MO) return null;
    // 시계: 걷기는 걸음 시간(actT, 속도 배율 포함), 나머지는 캐릭터마다 조금씩 다른 빠르기(군중이 똑같이 움직이지 않게)
    const rate = .92 + ((this.ph ?? 0) * 7.3 % 1) * .16;
    this.moCT += dt * rate;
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
    return A;
  }
  pose(dt, snap) {
    const S = this.v0 ? -1 : 1, H = this.vrm.humanoid, B = n => H.getNormalizedBoneNode(n);
    // 목표 자세로 부드럽게 다가간다 (동작 사이가 툭 끊기지 않게)
    const k = snap || !dt ? 1 : 1 - Math.exp(-dt * (this.act === 'walk' ? 14 + 240 * Math.min(1, this.actT / .4) : 14)); // 걷는 중엔 목표 자세를 그대로 따라가야 발이 땅에서 안 뜬다
    // 모션캡처 층: 부위별 비율(W)만큼 코드 자세를 모션캡처 자세 쪽으로 섞는다. 다듬은 값(SQ)은 따로 두어 손목 꼬임 나누기가 다음 프레임에 쌓이지 않게
    const A = this.moPlan(dt, snap), W = this.moW || {}, MI = this.moI ??= MO ? Object.fromEntries(MO.bones.map((n, i) => [n, i])) : {}, SQ = this.sq ??= {}, done = this.moDone ??= new Set(); done.clear();
    const mix = (n, q) => { const w = A ? W[mgrp(n)] : 0, i = MI[n]; if (w > .001 && i !== undefined) { const m = A.q[i]; _mq.set(m.x * S, m.y, m.z * S, m.w); q.slerp(_mq, w) } return q };
    const put = (n, b, q) => { const s = SQ[n] ??= b.quaternion.clone(); if (k >= 1) s.copy(q); else s.slerp(q, k); b.quaternion.copy(s); done.add(n) };
    const set = (n, x = 0, y = 0, z = 0) => { const b = B(n); if (!b) return; _e.set(x * S, y, z * S); _q.setFromEuler(_e); put(n, b, mix(n, _q)) };
    const t = this.t, br = Math.sin(t * 1.6) * .5 + .5, sway = Math.sin(t * .55);
    // 서 있기(참고: 게임 대기 동작 원칙): 한쪽 다리에 체중(짝다리) → 7.5초마다 천천히 반대쪽으로, 숨 1~2cm, 머리는 살짝 떠다님, 팔은 몸에 붙이고 팔꿈치·손목·손가락을 살짝 굽힌다
    const ph = this.ph ??= Math.random() * 20, wsn = Math.sin((t + ph) * 2 * Math.PI / 7.5), w = Math.tanh(2.6 * wsn) / Math.tanh(2.6);
    const wk = !this.sitting && this.act !== 'walk' && !this._rest ? (this.isSD ? .7 : 1) : 0, g = this.gp, ag = this.ag;
    const P = { sp: .015 * br, hd: Math.sin(t * .7) * .05, hx: Math.sin(t * .9) * .025 + .03,
      hip: 0, lLeg: 0, rLeg: 0, lKnee: 0, rKnee: 0, lFoot: null, rFoot: null, lToe: 0, rToe: 0, bow: 0, hipY: 0, hipZ: sway * .02, leg: this.leg, g, ag, gt: this.gt ??= new Gait(), wp: this.wp || 0, amp: this.amp ?? 1, fem: !this.c || this.c.g === 'f', lC: .38, rC: .38, tilt: 0, point: 0,
      roll: .055 * w * wk, hipX: .028 * w * wk, shU: 0, br: br * wk };
    // 서 있을 때 팔: 어깨에서 힘을 빼고 늘어뜨려 팔꿈치가 살짝 굽고, 손바닥은 허벅지 쪽(엄지가 앞)
    if (g) for (const [s, f, e] of [['l', L, w], ['r', R, -w]]) { swing(ag, .07 + .012 * Math.sin(t * .8 + (s === 'l' ? 0 : 1.4)), .24 + .04 * Math.max(0, e), g.rest, SW); f(P, { x: SW.x, y: SW.y, z: SW.z, n: [-1, 0, -.3], W: 0, D: .16 }) }
    if (wk) { const fl = Math.max(0, -w) * wk, fr = Math.max(0, w) * wk; P.lLeg -= .12 * fl; P.lKnee += .24 * fl; P.rLeg -= .12 * fr; P.rKnee += .24 * fr; P.hip -= .004 * Math.abs(w) * wk }
    if (g && this.mood && MOODS[this.mood] && this.act !== 'walk' && !this.sitting) MOODS[this.mood].p(P, t);
    if (this.act) {
      this.actT += dt;
      if (this.act === 'walk') { const T = this.ampT ?? 1; this.amp += (T - this.amp) * (1 - Math.exp(-dt * (T < this.amp ? 9 : 6))); P.amp = this.amp = Math.max(.12, this.amp); P.wp = this.wp = (this.wp + dt / this.walkT()) % 1 }
      if (g && ACTIONS[this.act](this.actT, P)) { if (this.act === 'win') this.setExpr(this.expr0 || 'neutral'); this.act = null; const f = this.then; this.then = null; f && f() }
    }
    const walk = this.act === 'walk';
    if (this.sitting) { P.lLeg = P.rLeg = -1.5; P.lKnee = P.rKnee = 1.5; P.hip = -(this.hipY - this.kneeY - .03) / (this.vrm.scene.scale.y || 1); P.hipZ *= .3;
      if (this.act === 'bow') P.bow *= .35;
      // 앉아 있을 때: 두 손은 무릎 위(허벅지 가운데쯤) 가볍게. 운전·자전거는 손잡이를 잡는다
      if (g && (!this.act || /nod|shake|bow/.test(this.act))) LR(P, { x: g.lap[0], y: g.lap[1], z: g.lap[2], n: [-.25, -1, .1], C: .3, W: .15 });
      if (g && this.ride) { const r = this.ride; P.bow += .16; P.hd -= .1; LR(P, { x: r.x ?? -.02, y: r.y ?? -.34, z: r.z ?? .76, O: .2, n: [-.1, -1, .1], C: .95 }) } }
    // 실험실(poselab)에서 자세 값을 덮어써 볼 때만 쓴다
    if (this.dbgP) Object.assign(P, this.dbgP);
    if (g && (this.talking || this.gCur) && !this.ride && !(this.act && !/nod|shake|happy/.test(this.act))) this.gesture(dt, P);
    const LL = this.leg ? this.leg.a + this.leg.b : .8;
    set('hips', 0, P.hipY, P.hipZ * .5 + P.roll);
    // 팔: 손목 자리 → 어깨뼈·위팔·아래팔·손 (arm.js). 오른팔은 왼팔 답을 거울로 뒤집는다
    if (g) for (const [s, side] of [['l', 'left'], ['r', 'right']]) {
      for (const k2 of AK) _at[k2] = P[s + k2]; _at.nx = P[s + 'nx']; _at.ny = P[s + 'ny']; _at.nz = P[s + 'nz']; _at.S = .018 * P.br + P.shU; solveArm(ag, _at, _ao);
      for (const [k2, n] of ARMN) { const q = _ao[k2]; if (s === 'r') mirror(q); const b = B(side + n); if (b) put(side + n, b, mix(side + n, _q.set(q.x * S, q.y, q.z * S, q.w))) } }
    // 걸을 때 어깨는 골반과 반대로 돌고(상체 비틀림), 머리는 앞을 본다
    this.twist = (this.twist || 0) + ((this.twistT || 0) - (this.twist || 0)) * (snap || !dt ? 1 : 1 - Math.exp(-dt * 6)); const hy2 = walk ? P.hipY * .5 : 0, tw = this.twist;
    set('spine', P.bow * .5 + P.sp * .05, -P.hipY * .9 + tw * .1, -P.hipZ * .6 - P.roll * .55); set('chest', P.bow * .5 - P.sp * .05, -P.hipY * .6 + tw * .12, -P.roll * .35); set('upperChest', -P.sp * .04, 0, 0);
    set('neck', P.hx, hy2 * .5 + tw * .33, 0); set('head', P.hx * .5, P.hd + hy2 * .5 + tw * .45, P.hd * .3 + P.tilt + P.roll * .15);
    // 다리: 걸을 땐 골반이 돌고 기울어도 다리·발은 가는 방향을 똑바로 향한다(골반 회전을 되돌려 놓고 편다)
    if (walk) { _hq.setFromEuler(_e.set(0, P.hipY, P.hipZ * .5 + P.roll)).invert();
      for (const [s, side, sg] of [['l', 'left', 1], ['r', 'right', -1]]) { const lean = -P.hipX / LL - sg * P.lAd; _q.setFromEuler(_e.set(0, 0, lean)).multiply(_mq2.setFromAxisAngle(_X, P[s + 'Leg'])).premultiply(_hq); _q.set(_q.x * S, _q.y, _q.z * S, _q.w); const b = B(side + 'UpperLeg'); put(side + 'UpperLeg', b, mix(side + 'UpperLeg', _q));
        set(side + 'LowerLeg', P[s + 'Knee'], 0, 0); set(side + 'Foot', P[s + 'Foot'], 0, -lean); set(side + 'Toes', P[s + 'Toe'], 0, 0) } }
    else {
      set('leftUpperLeg', P.lLeg, 0, -P.hipZ * .3 - P.roll - P.hipX / LL); set('rightUpperLeg', P.rLeg, 0, -P.hipZ * .3 - P.roll - P.hipX / LL); set('leftLowerLeg', P.lKnee, 0, 0); set('rightLowerLeg', P.rKnee, 0, 0);
      set('leftFoot', this.sitting ? 0 : P.lFoot ?? -P.lKnee * .3, 0, 0); set('rightFoot', this.sitting ? 0 : P.rFoot ?? -P.rKnee * .3, 0, 0) }
    // 손가락: 손바닥 쪽으로 굽힌다(왼손은 z축 −, 오른손은 +). 새끼손가락 쪽이 조금 더 굽는다
    for (const side of ['left', 'right']) { const sg = side === 'left' ? 1 : -1, C = side === 'left' ? P.lC : P.rC, pt = side === 'right' ? P.point : 0;
      for (const f of FING) { const c = f === 'Index' ? C * (1 - pt) : C;
        for (const [s, m] of [['Proximal', 1], ['Intermediate', 1.1], ['Distal', .8]]) { const n = side + f + s; if (f === 'Thumb') set(n, s === 'Proximal' ? .22 * c : 0, sg * c * (s === 'Proximal' ? .34 : .6), 0); else set(n, 0, s === 'Proximal' ? sg * FS[f] * (1 - .5 * pt) : 0, -sg * c * m * FC[f]) } } }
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
    if (this.lookAt) this.lookT.position.copy(this.lookAt); else if (this.act === 'walk') { const y = this.scene.rotation.y + (this.twist || 0) * 1.4; this.headPos(this.lookT.position); this.lookT.position.x += Math.sin(y) * 4; this.lookT.position.z += Math.cos(y) * 4 } else if (cam) this.lookT.position.copy(cam.position); if (this.glance && this.off) this.lookT.position.add(this.off);
    this.lookT.updateMatrixWorld();
    this.blinkT -= dt; const bl = this.blinkT < 0 ? Math.sin(Math.min(1, -this.blinkT / .15) * Math.PI) : 0; if (this.blinkT < -.15) this.blinkT = 2 + Math.random() * 3.5;
    const em = this.vrm.expressionManager; if (em) { em.setValue('blink', this.expr === 'happy' ? 0 : bl); if (this.expr === 'neutral' && !this.mood) em.setValue('relaxed', .15) }
    this.vrm.update(Math.min(dt, 1 / 30)); this.dresser.tick(dt);
  }
  dispose() { this.scene.removeFromParent(); VRMUtils.deepDispose(this.vrm.scene) }
}
