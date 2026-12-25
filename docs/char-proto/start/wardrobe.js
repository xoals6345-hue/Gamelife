// 영업 길드 · VRoid 옷장
// VRoid 아바타의 몸 메시에서 부위(몸통·팔·다리·발·손)를 골라 살짝 부풀린 '몸에 붙는 옷'을 만든다.
// 같은 뼈대로 움직이므로 걷고 뛰어도 옷이 따라온다. 남녀 아바타 모두 같은 방식.
import * as THREE from 'three';
import { SkinPaint } from './skin.js';
import { FABRIC, fabTex, noiseTex, creaseTex, weaveOriginal } from './fabric.js';
import { torsoGarment, torsoZone, neckRing, skirtGeo } from './garment.js';
// 목둘레 자르기: 목 밑동 안쪽의 한 점(높이 hm.y, z = hn.x)에서 본 각도로 자른다. 앞은 낮고 옆·뒤는 높은 고리. hn = (z, 평균 각, 앞뒤 차이, 앞뒤↔옆 차이)
const NCUT = `uniform vec4 ah;float armLim(){if(ah.w<.5)return hm.z;float t=(ah.x-vW.y)/(ah.x-ah.y);return t>1.?1e3:hm.z+ah.z*(1.-sqrt(1.-pow(max(t,0.),2.)));}
float ncut(){float d=max(1e-4,length(vec2(vW.x,vW.z-hn.x))),c=(vW.z-hn.x)/d;return hm.y+(hn.y>0.?d/tan(hn.y+hn.z*c+hn.w*(2.*c*c-1.)):0.);}`;

const grad = (() => { const d = new Uint8Array([120, 200, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t })();

// 옷 표현 단계 스위치 (비교 실험용; 게임에서는 모두 켠다)
// uv 무늬를 옷 둘레로 감기 / lip 밑단·소매·목 두께 / inner 안감 / ease 여유핏 / fold 주름 / fab 원단 결 / shade 부드러운 음영 / cshadow 접촉 그림자 / seam 봉제선·스티치 / build 옷별 구조
export const FX = { uv: 1, lip: 1, inner: 1, ease: 1, fold: 1, fab: 1, shade: 1, cshadow: 1, seam: 1, build: 1 };
// 애니 게임식 2톤 음영: 경계만 살짝 부드럽게(선형 보간 32칸)
const softGrad = (() => { const n = 32, d = new Uint8Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1), k = Math.min(1, Math.max(0, (x - .37) / .1)), sm = k * k * (3 - 2 * k); d[i] = Math.round(255 * (.52 + .48 * sm)) } const t = new THREE.DataTexture(d, n, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t })();

/* ---------- 무늬 (멈춘 자세 기준 좌표로 그려서 옷을 따라 움직임) ---------- */
export const PATTERNS = [
  { k: 0, n: '민무늬' }, { k: 1, n: '가로 줄무늬' }, { k: 2, n: '체크' }, { k: 3, n: '도트' }, { k: 4, n: '청바지' }, { k: 5, n: '니트 골지' }, { k: 6, n: '헤링본' }];
// 옷 한 벌이 화면에서 얼마나 작게 보이는지 재서(1픽셀이 몇 m인지) 옷감 셰이더의 lod를 정한다. 카메라가 여럿이라(사무실·초상화·꾸미기) 그릴 때마다 잰다
const LV = new THREE.Vector4(), LP = new THREE.Vector3(), LC = new THREE.Vector3(), LOD_M = .0035;
function lodHook(r, sc, cam, g, m) {
  const u = m.userData.u; if (!u || !u.lod) return; r.getCurrentViewport(LV); const e = this.matrixWorld.elements, k = Math.hypot(e[4], e[5], e[6]) || 1; let mpp;
  if (cam.isPerspectiveCamera) { const b = this.isSkinnedMesh && this.skeleton.bones[0]; LP.setFromMatrixPosition(b ? b.matrixWorld : this.matrixWorld); LC.setFromMatrixPosition(cam.matrixWorld); mpp = 2 * Math.max(.01, LP.distanceTo(LC) - .5 * k) * Math.tan(cam.fov * Math.PI / 360) / cam.zoom / LV.w } else mpp = (cam.top - cam.bottom) / cam.zoom / LV.w;
  const v = mpp / k > LOD_M ? 1 : 0; if (u.lod.value !== v) { u.lod.value = v; m.uniformsNeedUpdate = true }
}
function clothMat(color, color2, pat, pt, o = {}) {
  const f = o.fx || {}, m = new THREE.MeshToonMaterial({ color, gradientMap: f.shade ? softGrad : grad });
  if (f.inner && !o.lip) m.side = THREE.DoubleSide;
  // 재킷 안쪽 넥타이는 '넥타이' 소품을 걸었을 때만 그린다(avatar.js syncTie). tieY = 그릴 때의 매듭 높이
  m.userData.tieY = pt ? pt.ty : o.tieY || 0;
  // pt: 정장 V넥 칠하기 {va:[y0,폭], vb:[y0,폭]|null, z:가슴앞 기준, shirt:색}
  m.userData.u = { c2: { value: new THREE.Color(color2) }, pat: { value: pat },
    vOn: { value: pt ? 1 : 0 }, vA: { value: new THREE.Vector4(pt ? pt.va[0] : 0, pt ? pt.va[1] : 0, pt ? pt.z : 0, pt ? pt.w : 1) },
    vB: { value: new THREE.Vector4(pt && pt.vb ? pt.vb[0] : 0, pt && pt.vb ? pt.vb[1] : 0, pt && pt.vb ? 1 : 0, 0) }, cS: { value: new THREE.Color(pt ? pt.shirt : '#ffffff') }, cT: { value: new THREE.Color(pt && pt.tie ? pt.tie : '#000000') }, tie: { value: 0 }, hm: { value: new THREE.Vector4(-1e3, 1e3, 1e3, 0) }, hn: { value: new THREE.Vector4(0, 0, 0, 0) }, ah: { value: o.ah ? o.ah.clone() : new THREE.Vector4(0, 0, 0, 0) }, vc: { value: o.vc ? o.vc.clone() : new THREE.Vector4(0, 0, 0, 0) },
    fxA: { value: new THREE.Vector4(f.uv ? 1 : 0, f.inner ? 1 : 0, f.fold ? 1 : 0, f.fab ? 1 : 0) }, fxB: { value: new THREE.Vector4(f.shade ? 1 : 0, f.seam ? 1 : 0, f.build ? 1 : 0, o.lip ? 1 : 0) },
    fab: { value: o.fab || 0 }, kind: { value: o.kind || 0 },
    // 옷감 텍스처(fabric.js): 무늬가 '청바지'면 데님 짜임을 쓴다
    ftex: { value: fabTex(pat === 4 ? 4 : (o.fab || 1)) }, ntex: { value: noiseTex() }, ctex: { value: creaseTex() },
    fk: { value: (F => F ? new THREE.Vector4(F.tile, F.bump, F.sheen, F.alb) : new THREE.Vector4())(o.fab ? FABRIC[pat === 4 ? 4 : o.fab] : null) },
    fk2: { value: (F => F ? new THREE.Vector4(F.heather, F.weft || 0, F.fade || 0, F.fold || 0) : new THREE.Vector4())(o.fab ? FABRIC[pat === 4 ? 4 : o.fab] : null) },
    lod: { value: 0 }, aa: { value: o.aa ? o.aa.clone() : new THREE.Vector4(1, 0, 0, 2) }, ab: { value: o.ab ? o.ab.clone() : new THREE.Vector4(0, 0, 0, 0) }, cfp: { value: o.cfp ? o.cfp.clone() : new THREE.Vector4() }, cfq: { value: o.cfq ? o.cfq.clone() : new THREE.Vector4() }, geo: { value: o.geo || new THREE.Vector4() }, geo2: { value: o.geo2 || new THREE.Vector4() } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;attribute vec3 wpos;varying vec3 vW;attribute vec3 cf;attribute vec2 fo;attribute float ed;attribute float sh;varying float vSh;varying vec3 vCf;varying vec2 vFo;varying float vEd;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;vW = wpos;vCf = cf;vFo = fo;vEd = ed;vSh = sh;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRest;varying vec3 vW;uniform vec3 c2;uniform float pat;uniform float vOn;uniform vec4 vA;uniform vec4 vB;uniform vec3 cS;uniform vec3 cT;uniform float tie;uniform vec4 hm;uniform vec4 hn;uniform vec4 vc;
varying vec3 vCf;varying vec2 vFo;varying float vEd;varying float vSh;uniform vec4 fxA;uniform vec4 fxB;uniform float fab;uniform float kind;uniform vec4 geo;uniform vec4 geo2;
${NCUT}
float aaf(float q){return 1.-smoothstep(.25,.6,fwidth(q));}
float ln(float d,float w){float fw=fwidth(d)+1e-5;return 1.-smoothstep(w-fw,w+fw,abs(d));}
float hsh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
uniform sampler2D ftex;uniform sampler2D ntex;uniform sampler2D ctex;uniform vec4 fk;uniform vec4 fk2;uniform vec4 cfp;uniform vec4 cfq;uniform vec4 aa;uniform vec4 ab;uniform float lod;
vec2 armC(){float a=abs(vW.x);return mix(cfp.yz,aa.yz,clamp((a-ab.z)/max(aa.x-ab.z,1e-3),0.,1.))+(ab.xy-aa.yz)*clamp((a-aa.x)/max(aa.w-aa.x,1e-3),0.,1.);}
// 옷 둘레 좌표를 픽셀마다 정확히 다시 계산(정점 값을 보간하면 삼각형마다 무늬가 꺾여 톱니가 생겼다). 몸통 / 소매 / 바짓가랑이
float regAt(){return cfq.w>1.5?(vW.y<cfq.z+.01?2.:0.):(abs(vW.x)>geo.y*1.05&&length(vW.yz-armC())<cfp.y-cfq.z+.012?1.:0.);}
vec2 fabUV(float r){vec3 w=vW;if(r<.5)return vec2(atan(w.x,w.z-cfp.x)*.16,w.y);if(r<1.5){vec2 q=vW.yz-armC();return vec2(atan(q.y,q.x)*.05,abs(w.x));}
 float sx=w.x<0.?-1.:1.;return vec2(atan((w.x-sx*cfp.w)*sx,w.z-cfq.x)*.07,w.y);}
// 높이 미분으로 법선 꺾기(짜임 요철)
// 넥타이: 매듭 + 아래로 넓어지는 몸통, 길이 tl에서 뾰족하게 끝난다
vec3 tieOn(vec3 col,float tl){float ty=tie-vW.y,ax=abs(vW.x),tw=ty<.026?mix(.0165,.0105,clamp(ty/.026,0.,1.)):mix(.0095,.026,clamp((ty-.026)/.26,0.,1.));tw*=clamp((tl-ty)/.028,0.,1.);float tf=fwidth(ax)+1e-5;
 vec3 tc=cT*(1.-.22*step(.62,fract((vW.x-vW.y)*42.)))*(1.-.35*smoothstep(tw*.55,tw,ax));tc*=1.-.45*ln(ty-.026,.0011);if(ty<-.012||ty>tl)return col;
 col=mix(col,vec3(.72,.74,.8)*col,(1.-smoothstep(tw+.001,tw+.007,ax))*.6);return mix(col,tc,1.-smoothstep(tw-tf,tw+tf,ax));}
vec3 pnArb(vec3 sp,vec3 sn,vec2 dh,float fd){vec3 sx=normalize(dFdx(sp)),sy=normalize(dFdy(sp));vec3 r1=cross(sy,sn),r2=cross(sn,sx);float det=dot(sx,r1)*fd;vec3 g=sign(det)*(dh.x*r1+dh.y*r2);return normalize(abs(det)*sn-g);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
bool lipM=fxB.w>.5||cfp.w==0.;float rg=lipM?vCf.z:regAt();vec2 fcd=lipM?vCf.xy:fabUV(rg);
// 원단 좌표: 바지는 허리까지 다리 기준으로 이어 앞뒤 가운데가 솔기가 되게 한다
vec2 fuv=!lipM&&cfq.w>1.5?fabUV(2.):fcd;vec2 fabDH=vec2(0.);
// 가랑이 위 가운데는 다리 축 기준 각도가 부채꼴로 벌어진다 → 앞·뒤판처럼 평평하게
if(!lipM&&cfq.w>1.5&&vW.y>cfq.z-.03&&abs(vW.x)<cfp.w){float q=(abs(vW.x)-cfp.w)*.8;fuv.x=vW.z>cfq.x?q:.2199-q;}
// 어깨 위처럼 눕는 면은 높이로 재면 짜임이 등고선처럼 늘어난다 → 위에서 내려다본 좌표로
if(!lipM&&cfq.w<1.5&&rg<.5&&vW.y>cfp.y-.06){vec3 fn=normalize(cross(dFdx(vW),dFdy(vW)));if(abs(fn.y)>.66)fuv=vec2(vW.x*1.35,-vW.z);}
if(hm.w>.5&&(vW.y<hm.x||vW.y>ncut()||abs(vW.x)>armLim()))discard;
float evn=vc.w>.5&&vW.z>vc.z&&vW.y>vc.x?(vW.y-vc.x)*vc.y-abs(vW.x):-1.;if(evn>0.)discard;
if(fxA.x>.5&&fxB.w<.5){vec2 q=fuv;float k=0.;
 if(pat==1.){float a=q.y*33.;k=smoothstep(.5-fwidth(a),.5+fwidth(a),fract(a));}
 else if(pat==2.){float a=step(.5,fract(q.x*14.)),b=step(.5,fract(q.y*14.));k=(a+b)*.5;k+=ln(fract(q.x*14.+.25)-.5,.02)*.25;}
 else if(pat==3.){vec2 r=fract(q*vec2(36.,36.))-.5;k=1.-smoothstep(.17,.2,length(r));}
 else if(pat==4.){k=texture2D(ntex,vec2(q.x*6.,q.y*.35)).b*.16;}
 else if(pat==5.){float a=q.x*(vCf.z>.5&&vCf.z<1.5?110.:46.);float fw=fwidth(a);k=smoothstep(.5-fw,.5+fw,abs(fract(a)-.5)*2.)*.32;}
 else if(pat==6.){vec2 r=abs(fract(vec2(q.x*9.+q.y*9.,q.x*9.-q.y*9.))-.5);k=step(.5,fract(floor(q.x*9.+q.y*9.)*.5+floor(q.x*9.-q.y*9.)*.5))*.6+ln(r.x,.03)*.4;}
 diffuseColor.rgb=mix(diffuseColor.rgb,c2,clamp(k,0.,1.)*(pat==4.?.35:1.));}
else{vec3 p=vRest*60.;float k=0.;
 if(pat==1.)k=step(.5,fract(p.y*.5));
 else if(pat==2.){float a=step(.5,fract(p.x*.35)),b=step(.5,fract(p.y*.35));k=(a+b)*.5;}
 else if(pat==3.){vec2 q=fract(vec2(p.x+p.z,p.y)*.6)-.5;k=1.-step(.18,length(q));}
 else if(pat==4.){k=hsh(floor(vec2(p.x*6.+p.z*6.,p.y*14.)))*.5+step(.9,fract(p.y*1.6+p.x*.3))*.5;}
 else if(pat==5.){float q=(p.x+p.z)*.7;float fw=fwidth(q);k=smoothstep(.5-fw,.5+fw,fract(q))*smoothstep(.5+fw,.5-fw,fract(q)-.45)*0.+smoothstep(.45-fw,.45+fw,abs(fract(q)-.5)*2.);}
 else if(pat==6.){float r=floor(p.y*.8);k=step(.5,fract((p.x+p.z)*1.2+(mod(r,2.)<1.?p.y*.8:-p.y*.8)));}
 diffuseColor.rgb=mix(diffuseColor.rgb,c2,k*(pat==4.?.35:pat==5.?.3:1.));}
// 밑단·소매 두께(테두리 천): 골지/짜임
if(fxB.w>.5&&fxA.w<.5){float r=vCf.x*170.;diffuseColor.rgb*=1.-.13*aaf(r)*smoothstep(.2,.5,abs(fract(r)-.5)*2.);}
// 원단: 짜임 텍스처(밉맵) + 높이 → 법선 + 실 염색 얼룩 + 데님 씨실·물빠짐
if(fxA.w>.5&&fxB.w<.5&&fk.x>0.){
 // 멀리서 작게 보일 때(lod)는 실 한 올이 한 픽셀보다 작다 → 짜임·얼룩을 건너뛰고 평균값만
 if(lod<.5){vec2 st=fuv/fk.x,sx=dFdx(st),sy=dFdy(st);
 // 둘레 좌표가 한 바퀴 돌아 끊기는 곳(등 가운데·다리 안쪽)에서 미분이 튀어 줄이 생기지 않게
 if(dot(sx,sx)>16.)sx=vec2(0.);if(dot(sy,sy)>16.)sy=vec2(0.);
 vec4 tx=textureGrad(ftex,st,sx,sy);fabDH=vec2(dFdx(tx.g),dFdy(tx.g))*fk.y*.2;
 if(fk2.y>0.){diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.62,.72),tx.b*fk2.y);
  float sl=texture2D(ntex,vec2(fuv.x*9.,fuv.y*.5)).b;diffuseColor.rgb*=1.+(sl-.5)*.1;
  if(vW.z>cfq.x&&vW.y<cfq.z+.02){float th=exp(-pow((vW.y-(cfq.y+cfq.z)*.5)/.09,2.))+exp(-pow((vW.y-cfq.y)/.05,2.))*.6;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.5+.03,clamp(th,0.,1.)*fk2.z*smoothstep(.07,0.,abs(fuv.x)));}}
 // 어두운 옷에서도 짜임이 보이게 곱하기 + 조금 더하기
 float ht=texture2D(ntex,fuv*vec2(9.,7.)).r*.5+texture2D(ntex,mat2(.8,-.6,.6,.8)*fuv*vec2(4.,3.4)+.37).g*.5-.5;
 diffuseColor.rgb+=((tx.r-.5)*fk.w*2.+ht*fk2.x*2.)*(diffuseColor.rgb*.85+.03);}
 else if(fk2.y>0.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.62,.72),.5*fk2.y);
 // 접힌 주름: 팔꿈치·밑단·겨드랑이·무릎(vFo)에서 많고 진하게, 나머지는 옅게
 float cw=clamp(.42+.58*vFo.x,0.,1.)*fk2.w;vec2 cu=fuv/(rg>.5&&rg<1.5?vec2(.157,.26):cfq.w>1.5?vec2(.22,.34):vec2(.335,.36));vec4 cr=texture2D(ctex,cu);
 float cs=smoothstep(.95-cw*.85,1.25-cw*.6,cr.r);diffuseColor.rgb*=mix(vec3(1.),vec3(.66,.66,.76),cs*.85);diffuseColor.rgb+=(diffuseColor.rgb*.5+.02)*cr.g*cw*.28;}
// 봉제선·스티치
if(fxB.y>.5&&fxB.w<.5&&lod<.5){float l=0.;
 if(rg<.5)l=ln((abs(fcd.x/.16)-1.5708)*.16,.0011);
 else if(rg<1.5)l=ln(fcd.y-geo.y-.014,.0011);
 else if(rg<2.5)l=ln((abs(fcd.x/.07)-1.5708)*.07,.001);
 diffuseColor.rgb*=1.-.28*l;
 if(vEd<.03){float d=vEd-.012,dash=step(.45,fract((vW.x+vW.y*.8+vW.z)*150.));diffuseColor.rgb*=1.-.22*ln(d,.0007)*dash;}}
// 옷별 구조: 셔츠 단추·여밈, 후드 주머니, 정장 단추·주머니, 바지 벨트 고리·주름선, 청바지 뒷주머니
if(fxB.z>.5&&fxB.w<.5&&lod<.5){vec3 w=vW;float front=step(geo.x,w.z);
 if(kind==1.&&rg<.5){float pl=ln(abs(fcd.x)-.012,.0007)*front;diffuseColor.rgb*=1.-.2*pl;
  vec2 bq=vec2(fcd.x,mod(geo2.x-.035-w.y,.07)-.035);float on=front*step(w.y,geo2.x-.03)*step(geo.z+.02,w.y),bl=length(bq);float bt=(1.-smoothstep(.0050,.0058,bl))*on;
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.86,bt);diffuseColor.rgb*=1.-.4*ln(bl-.0054,.0006)*on;
  float ho=(1.-smoothstep(.0007,.0011,length(vec2(abs(bq.x)-.0017,bq.y))))*on;diffuseColor.rgb*=1.-.45*ho;}
 if(kind==2.&&rg<.5){float px=abs(w.x),y0=geo.z+.03,y1=geo.z+.15;float inR=step(px,.1)*step(y0,w.y)*step(w.y,y1)*front;
  float ed2=min(min(abs(px-.1),abs(w.y-y0)),abs(w.y-y1+(px-.1)*-.0));float ol=(ln(px-.1,.0012)*step(y0,w.y)*step(w.y,y1-(.1-px)*.0)+ln(w.y-y0,.0012)*step(px,.1)+ln(w.y-y1,.0012)*step(px,.07))*front;
  diffuseColor.rgb*=1.-.3*clamp(ol,0.,1.);diffuseColor.rgb*=1.-.06*inR;}
 if(kind==5.&&rg<.5){float yb=vA.x-.025;for(int i=0;i<2;i++){vec2 bq=vec2(fcd.x,w.y-(yb-float(i)*.075));float bt=(1.-smoothstep(.0055,.0065,length(bq)))*front;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.35,bt);}
  float pk=ln(w.y-(geo.z+.075),.0011)*step(.055,abs(w.x))*step(abs(w.x),.14)*front;diffuseColor.rgb*=1.-.35*pk;}
 if(kind>=10.){
  if(rg<.5){float wb=geo2.x;float lp=0.;for(int i=0;i<5;i++){float ang=float(i)*1.2566-.6;float d=(atan(w.x,w.z-geo.x)-ang)*.16;lp+=(1.-smoothstep(.004,.006,abs(d)))*step(wb-.035,w.y)*step(w.y,wb-.004);}
   diffuseColor.rgb*=1.-.22*clamp(lp,0.,1.);
   if(kind==10.){float bk=1.-front;vec2 c=vec2(abs(w.x)-.07,w.y-(geo2.z-.08));float pk=ln(max(abs(c.x)-.045,abs(c.y)-.045),.0012)*bk;diffuseColor.rgb*=1.-.3*pk;}
   if(kind==10.||kind==11.){float fl=ln(w.x+.022,.0009)*front*step(geo2.z-.1,w.y)*step(w.y,wb-.03);diffuseColor.rgb*=1.-.25*fl;}}
  if(kind==11.&&rg>1.5&&rg<2.5){float cr=ln(fcd.x,.0012);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.18,cr);}}}
diffuseColor.rgb*=mix(vec3(1.),vec3(.70,.69,.78),clamp(vSh,0.,1.)); // 가슴 밑·허리 그늘
// 안감: 옷 안쪽 면은 어둡게 (소매·밑단 사이로 보이는 두께감)
if(fxA.y>.5&&!gl_FrontFacing){diffuseColor.rgb*=mix(.42,.9,smoothstep(.03,.07,vEd));} // 테두리 근처 안쪽 면은 어둡게(두께감), 멀리 있는 뒷면(팔을 내릴 때 어깨가 접혀 뒤집힌 곳)은 구멍 대신 겉감처럼
if(ah.w>.5){float ex=armLim()-abs(vW.x);if(ex<.012){diffuseColor.rgb=mix(diffuseColor.rgb,c2*.95,smoothstep(.012,.0112,ex));diffuseColor.rgb*=1.-.35*ln(ex-.012,.0009);}}
if(evn>-.016){float fv=fwidth(evn)+1e-5;float rb=smoothstep(-.016-fv,-.016+fv,evn);diffuseColor.rgb=mix(diffuseColor.rgb,c2*(.9-.08*step(.5,fract(length(vW.xy)*260.))),rb);diffuseColor.rgb*=1.-.35*ln(evn+.016,.0012);}
if(vOn<.5&&tie>0.&&vW.z>geo.x)diffuseColor.rgb=tieOn(diffuseColor.rgb,(tie-geo2.z)*.86);
if(vOn>.5&&vW.z>vA.z){float ea=min((vW.y-vA.x)*vA.y,vA.w)-abs(vW.x),fw=fwidth(ea)+1e-5;vec3 jc=diffuseColor.rgb;
 if(ea<=0.&&ea>-.034&&vW.y>vA.x-.004){float lp=smoothstep(-.03-fw,-.03+fw,ea);vec3 lc=mix(jc,jc*.8,lp);diffuseColor.rgb=mix(lc,jc*.5,ln(ea+.03,.0012)*.75);}
 if(ea>0.){vec3 col=cS;
  if(vB.z>.5){float eb=(vW.y-vB.x)*vB.y-abs(vW.x);if(eb<=0.)col=jc*.72;else if(eb<.0035)col=mix(col,vec3(.12),.7);}
  if(tie>0.){if(vB.z<.5||(vW.y-vB.x)*vB.y-abs(vW.x)>.0)col=tieOn(col,9.);}
  else if(abs(vW.x)<.0025&&vW.y<vA.x+.12&&vB.z<.5)col*=.8;
  diffuseColor.rgb=mix(jc*.45,col,smoothstep(.0035-fw,.0035+fw,ea));}}`);
  };
  m.onBeforeCompile = (prev => s => { prev(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if(fk.x>0.&&fxB.w<.5&&fxA.w>.5&&lod<.5)normal=pnArb(-vViewPosition,normal,fabDH,faceDirection);`).replace('#include <opaque_fragment>', `if(fxA.x>-1.&&fxB.x>.5){float lum=dot(outgoingLight,vec3(.3333)),base=max(dot(diffuseColor.rgb,vec3(.3333)),1e-3);float sh=clamp(1.-lum/(base*1.6),0.,1.);
 vec3 sc=outgoingLight*vec3(.84,.86,1.1);sc=mix(vec3(dot(sc,vec3(.3333))),sc,1.15);outgoingLight=mix(outgoingLight,sc,sh);
 float nv=clamp(dot(normalize(normal),geometryViewDir),0.,1.),shn=fk.x>0.?fk.z:.12;outgoingLight+=mix(diffuseColor.rgb,vec3(1.),.25)*pow(1.-nv,2.4)*(1.-sh*.6)*shn;float mx=max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);if(mx>.5)outgoingLight*=(.5+.46*(1.-exp(-(mx-.5)/.5)))/mx;}
#include <opaque_fragment>`) })(m.onBeforeCompile);
  m.customProgramCacheKey = () => 'cloth19';
  return m;
}
// 테두리 천 밑 피부·바지에 드리우는 옅은 그림자
function shadowMat() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide,
    uniforms: { col: { value: new THREE.Color('#2b1a26') } },
    vertexShader: `#include <common>
#include <skinning_pars_vertex>
attribute float al;varying float vA;void main(){vA=al;
#include <skinbase_vertex>
#include <begin_vertex>
#include <skinning_vertex>
gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);}`,
    fragmentShader: 'uniform vec3 col;varying float vA;void main(){gl_FragColor=vec4(col,vA);}' });
}
function outlineMat() {
  return new THREE.ShaderMaterial({
    uniforms: { th: { value: .0018 }, col: { value: new THREE.Color('#2a1d24') }, hm: { value: new THREE.Vector4(-1e3, 1e3, 1e3, 0) }, hn: { value: new THREE.Vector4(0, 0, 0, 0) }, ah: { value: new THREE.Vector4(0, 0, 0, 0) }, vc: { value: new THREE.Vector4(0, 0, 0, 0) } }, side: THREE.BackSide,
    vertexShader: `#include <common>
#include <skinning_pars_vertex>
uniform float th;attribute vec3 wpos;attribute float nol;varying vec3 vW;void main(){vW=wpos;
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
vec3 p=transformed+normalize(objectNormal)*th*(1.-nol);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform vec3 col;uniform vec4 hm;uniform vec4 hn;uniform vec4 vc;varying vec3 vW;${NCUT}void main(){if(hm.w>.5&&(vW.y<hm.x||vW.y>ncut()||abs(vW.x)>armLim()))discard;if(vc.w>.5&&vW.z>vc.z&&vW.y>vc.x&&(vW.y-vc.x)*vc.y-abs(vW.x)>0.)discard;gl_FragColor=vec4(col,1.);}`
  });
}

/* ---------- 옷 목록 ---------- */
// part: 어느 부위에서 만들지 / off: 몸에서 띄우는 거리(m) / hide: 숨길 원래 옷
export const WEAR = {
  top: {
    n: '상의', hide: /Tops/i, fillRe: /Tops/i, items: {
      tee: { n: '👕 반팔 티', fab: 1, kind: 4, rib: .009, bones: ['torso', 'shoulder', 'upperArmHalf'], off: .015, c: '#ffffff', c2: '#2f4b9a', pat: 0 },
      shirt: { n: '👔 긴팔 셔츠', fab: 6, kind: 1, rib: .006, bones: ['torso', 'shoulder', 'upperArm', 'lowerArm'], off: .015, c: '#eef3ff', c2: '#9bb3e0', pat: 0, collar: 1 },
      knit: { n: '🧶 니트', fab: 2, kind: 3, rib: .017, bones: ['torso', 'shoulder', 'upperArm', 'lowerArm'], off: .014, c: '#c9b8a8', c2: '#b3a190', pat: 5 },
      suit: { n: '🤵 정장', fab: 3, kind: 5, rib: .005, bones: ['torso', 'shoulder', 'upperArm', 'lowerArm'], off: .016, c: '#1d2a5c', c2: '#26356f', pat: 0, paint: { v: [.55, .25], shirt: '#ffffff', tie: '#31508f' } },
      semi: { n: '🧥 세미정장', fab: 3, kind: 5, rib: .005, bones: ['torso', 'shoulder', 'upperArm', 'lowerArm'], off: .016, c: '#b59b80', c2: '#9c8268', pat: 0, paint: { v: [.75, .06], w: .1, shirt: '#dfe9ff' } },
      three: { n: '🎩 쓰리피스 정장', fab: 3, kind: 5, rib: .005, bones: ['torso', 'shoulder', 'upperArm', 'lowerArm'], off: .017, c: '#2b2f3a', c2: '#3a4050', pat: 0, paint: { v: [.62, .1], vest: [.36, .2], shirt: '#ffffff', tie: '#7a1f2b' } },
      hood: { n: '🧥 후드티', fab: 5, kind: 2, rib: .016, bones: ['torso', 'shoulder', 'upperArm', 'lowerArm'], off: .016, c: '#ff8a3d', c2: '#ffb627', pat: 0, long: 1 },
vest: { n: '🦺 조끼', fab: 2, kind: 6, rib: .01, armX: -.012, under: 'shirt', fill: false, bones: ['torso', 'shoulder', 'upperArmHalf'], off: .021, c: '#8a5a3c', c2: '#6b432c', pat: 6, vneck: 1, vy: .2, vw: .5 },
    }
  },
  bottom: {
    n: '하의', hide: /Bottoms/i, items: {
      slacks: { n: '👖 정장 바지', fab: 3, kind: 11, fall: .8, rib: .006, band: .018, bones: ['hipsLow', 'upperLeg', 'lowerLeg'], off: .011, c: '#1d2a5c', c2: '#26356f', pat: 0 },
      jeans: { n: '👖 청바지', fab: 4, kind: 10, fall: .55, rib: .007, band: .02, bones: ['hipsLow', 'upperLeg', 'lowerLeg'], off: .011, c: '#30497a', c2: '#c9d6f0', pat: 4 },
      shorts: { n: '🩳 반바지', fab: 7, kind: 12, rib: .008, band: .018, bones: ['hipsLow', 'upperLegHalf'], off: .012, c: '#c9b8a8', c2: '#a8957f', pat: 0 },
      check: { n: '📐 체크 바지', fab: 3, kind: 11, fall: .8, rib: .006, band: .018, bones: ['hipsLow', 'upperLeg', 'lowerLeg'], off: .011, c: '#5a1020', c2: '#2a0710', pat: 2 },
      skirt: { n: '👗 플레어 스커트', g: 'f', skirt: 1, c: '#ff6b9a', c2: '#ffffff', pat: 0 },
    }
  },
  shoes: {
    n: '신발', hide: /Shoes/i, items: {
      sneak: { n: '👟 운동화', bones: ['foot', 'ankle'], off: .016, top: -.004, c: '#ffffff', c2: '#ff2e88', pat: 0, sole: 1 },
      loafer: { n: '👞 구두', bones: ['foot'], off: .013, top: -.005, c: '#3a2216', c2: '#2a160c', pat: 0, sole: 1 },
      boots: { n: '🥾 부츠', bones: ['foot', 'calf'], off: .016, c: '#6b432c', c2: '#4a2c1a', pat: 0, sole: 1 },
      heels: { n: '👠 플랫슈즈', bones: ['foot'], off: .012, top: -.03, c: '#d9143a', c2: '#ffffff', pat: 0 },
    }
  },
  gloves: {
    n: '장갑·양말', hide: null, items: {
      gloves: { n: '🧤 장갑', bones: ['hand'], off: .006, c: '#ffffff', c2: '#ffffff', pat: 0 },
      socks: { n: '🧦 긴 양말', bones: ['foot', 'calf'], off: .005, smooth: 0, c: '#17151f', c2: '#ffffff', pat: 0, under: 1 },
      tights: { n: '🦵 스타킹', bones: ['upperLeg', 'lowerLeg', 'hipsLow', 'foot'], off: .004, smooth: 0, c: '#2a1d24', c2: '#2a1d24', pat: 0, under: 1 },
    }
  },
};

/* ---------- 부위 나누기 ---------- */
const v3 = () => new THREE.Vector3();
const dom = (si, sw, i) => { let bi = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; bi = si.getComponent(i, k) } } return bi };
export class Wardrobe {
  constructor(vrm) {
    weaveOriginal(vrm.scene); // 원래 입고 있는 옷에도 옷감 짜임
    this.vrm = vrm; this.on = {}; this.hidden = new Set(); this.fem = false;
    const H = vrm.humanoid, raw = n => H.getRawBoneNode(n);
    vrm.scene.updateMatrixWorld(true);
    // 피부 메시(옷 원본)와 원래 옷 메시 찾기
    this.skins = []; this.orig = [];
    vrm.scene.traverse(o => { if (!o.isSkinnedMesh) return; const ms = [].concat(o.material), n = ms.map(m => m.name).join(); if (/Body_\d+_SKIN/i.test(n)) this.skins.push(o); if (/Tops|Bottoms|Shoes/i.test(n)) this.orig.push(o) });
    this.fem = this.skins.some(m => [].concat(m.material).some(q => /^F\d\d_/.test(q.name))); // 여자 몸 모델
    this.hemLow = this.fem ? .045 : .035; // 상의 기장: 골반 가장 넓은 곳에서 끊기면 종 모양으로 보여서 엉덩이 쪽으로 내린다
    // 뼈 묶음
    const sets = {
      torso: ['spine', 'chest', 'upperChest'], hips: ['hips'], neck: ['neck'], shoulder: ['leftShoulder', 'rightShoulder'],
      upperArm: ['leftUpperArm', 'rightUpperArm'], lowerArm: ['leftLowerArm', 'rightLowerArm'],
      upperLeg: ['leftUpperLeg', 'rightUpperLeg'], lowerLeg: ['leftLowerLeg', 'rightLowerLeg'], foot: ['leftFoot', 'rightFoot', 'leftToes', 'rightToes'],
      hand: ['leftHand', 'rightHand'].concat(['Thumb', 'Index', 'Middle', 'Ring', 'Little'].flatMap(f => ['Proximal', 'Intermediate', 'Distal', 'Metacarpal'].flatMap(s => ['left' + f + s, 'right' + f + s])))
    };
    // 가슴·치마 같은 보조 뼈(J_Sec_…)는 가장 가까운 사람 뼈로 본다
    const hum = new Set(); for (const n of Object.keys(H.humanBones || {}).concat(Object.values(sets).flat(), ['hips', 'neck', 'head', 'leftFoot', 'rightFoot', 'leftHand', 'rightHand'])) { const b = raw(n); if (b) hum.add(b) }
    this.upc = new Map(); this.up = b => { if (!b) return b; let c = this.upc.get(b); if (c) return c; c = b; while (c && !hum.has(c)) c = c.parent; c = c || b; this.upc.set(b, c); return c };
    this.B = {}; for (const k in sets) this.B[k] = new Set(sets[k].map(raw).filter(Boolean));
    // 다리 뼈 → 왼쪽(+1)/오른쪽(-1): 발목이 거의 붙은 체형에서도 밑단 고리를 다리별로 정확히 나누려고
    this.side = new Map(); for (const n of ['UpperLeg', 'LowerLeg', 'Foot', 'Toes']) for (const sd of ['left', 'right']) { const bn = raw(sd + n); if (bn) this.side.set(bn, Math.sign(bn.getWorldPosition(v3()).x) || (sd === 'left' ? 1 : -1)) }
    // 기준 높이 (휴식 자세 = T자세)
    const wy = n => { const b = raw(n); return b ? b.getWorldPosition(v3()).y : 0 };
    this.Y = { hips: wy('hips'), knee: wy('leftLowerLeg'), ankle: wy('leftFoot'), elbow: wy('leftLowerArm'), upperLeg: wy('leftUpperLeg') };
    this.X = { elbow: Math.abs(raw('leftLowerArm').getWorldPosition(v3()).x), shoulder: Math.abs(raw('leftUpperArm').getWorldPosition(v3()).x), hand: Math.abs(raw('leftHand').getWorldPosition(v3()).x) };
    { const sj = raw('leftUpperArm').getWorldPosition(v3()); this.shJ = { y: sj.y, z: sj.z }; this.legZ = raw('leftUpperLeg').getWorldPosition(v3()).z }
    this.legX = Math.abs(raw('leftUpperLeg').getWorldPosition(v3()).x); this.hipsInv = new THREE.Matrix4().copy(raw('hips').matrixWorld).invert();
    // 다리 중심선: 골반 → 무릎 → 발목으로 갈수록 안쪽·뒤쪽으로 모인다. 바지는 이 선을 따라 부풀려야 발목에서 옆으로 밀려나지 않는다
    this.legP = ['leftUpperLeg', 'leftLowerLeg', 'leftFoot'].map(n => { const p = raw(n).getWorldPosition(v3()); return [p.y, Math.abs(p.x), p.z] });
    // 몸 굵기 지도: 뼈마다 (길이 방향 t, 둘레 각도) 칸에 피부까지의 거리를 기록해 둔다.
    // VRoid는 옷 밑 피부를 지우는 경우가 있어서(어깨 구멍 등), 원래 옷 메시를 이 굵기로 '몸에 붙여' 구멍을 메운다.
    const CH = { hips: 'spine', spine: 'chest', chest: 'upperChest', upperChest: 'neck', leftShoulder: 'leftUpperArm', rightShoulder: 'rightUpperArm', leftUpperArm: 'leftLowerArm', rightUpperArm: 'rightLowerArm', leftLowerArm: 'leftHand', rightLowerArm: 'rightHand', leftUpperLeg: 'leftLowerLeg', rightUpperLeg: 'rightLowerLeg', leftLowerLeg: 'leftFoot', rightLowerLeg: 'rightFoot', leftFoot: 'leftToes', rightFoot: 'rightToes' };
    this.ax = new Map();
    for (const k in CH) { const a = raw(k), b = raw(CH[k]) || (k === 'chest' ? raw('neck') : null); if (!a || !b) continue; const s0 = a.getWorldPosition(v3()), s1 = b.getWorldPosition(v3()); const d = s1.clone().sub(s0); const L = d.length(); d.normalize(); const ref = Math.abs(d.z) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1); const u = ref.clone().sub(d.clone().multiplyScalar(ref.dot(d))).normalize(), w = d.clone().cross(u); this.ax.set(a, { s0, d, L, u, w, bins: new Float32Array(12 * 16), cnt: new Uint16Array(12 * 16) }) }
    this.hash = new Map(); const cell = .02, key = (x, y, z) => ((Math.floor(x / cell) * 73856093) ^ (Math.floor(y / cell) * 19349663) ^ (Math.floor(z / cell) * 83492791));
    this.key = key; this.cell = cell;
    for (const mesh of this.skins) { const g = mesh.geometry, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, P = v3();
      for (let i = 0; i < pos.count; i++) { P.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld); const kk = key(P.x, P.y, P.z); (this.hash.get(kk) || this.hash.set(kk, []).get(kk)).push(P.x, P.y, P.z);
        const bone = this.up(mesh.skeleton.bones[dom(si, sw, i)]), A = this.ax.get(bone); if (!A) continue; const c = this.cyl(A, P); if (!c) continue; A.bins[c.b] += c.r; A.cnt[c.b]++ } }
    for (const A of this.ax.values()) { for (let b = 0; b < A.bins.length; b++) if (A.cnt[b]) A.bins[b] /= A.cnt[b];
      // 빈 칸은 가까운 칸 값으로 채우기 (같은 높이의 다른 각도 우선)
      for (let pass = 0; pass < 8; pass++) for (let t = 0; t < 12; t++) for (let a = 0; a < 16; a++) { const b = t * 16 + a; if (A.cnt[b]) continue; let sum = 0, n = 0; for (const [dt, da] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const tt = t + dt, aa = (a + da + 16) % 16; if (tt < 0 || tt > 11) continue; const bb = tt * 16 + aa; if (A.cnt[bb]) { sum += A.bins[bb]; n++ } } if (n) { A.bins[b] = sum / n; A.cnt[b] = 1 } } }
    this.chestZ = raw('upperChest') ? raw('upperChest').getWorldPosition(v3()).z : 0; this.neckY = wy('neck');
    this.Y.spine = wy('spine'); this.Y.chest = raw('chest') ? wy('chest') : null; this.spineZ = raw('spine').getWorldPosition(v3()).z;
    // 팔 피부가 어디서부터 온전한지: VRoid가 원래 옷 소매 밑 피부를 텍스처에서 투명하게 지운 캐릭터가 있다 → 팔을 따라 투명한 정점이 끝나는 곳
    this.armX0 = 0; this.armB = this.shJ.y - .07;
    // 팔 중심선: 어깨 관절 → 팔꿈치 → 손목. 손목은 어깨 관절에서 수평으로 그은 선보다 2cm쯤 앞이라, 직선으로 재면 소매 한쪽이 좁아져 살갗이 비치고 결이 한 점으로 몰렸다
    { const mid = (x0, w) => { const b = [1e9, -1e9, 1e9, -1e9], P = v3(); for (const m of this.skins) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { P.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); if (Math.abs(P.x - x0) > w || Math.abs(P.y - this.shJ.y) > .09) continue; b[0] = Math.min(b[0], P.y); b[1] = Math.max(b[1], P.y); b[2] = Math.min(b[2], P.z); b[3] = Math.max(b[3], P.z) } } return b[0] < 1e8 ? [(b[0] + b[1]) / 2, (b[2] + b[3]) / 2] : [this.shJ.y, this.shJ.z] };
      const E = mid(this.X.elbow, .025), H = mid(this.X.hand - .02, .02); this.armA = [this.X.elbow, E[0], E[1], this.X.hand - .02, H[0], H[1]] }
    for (const m of this.skins) { const ms = [].concat(m.material), mt = ms.find(q => /Body_\d+_SKIN/i.test(q.name) && q.map && q.map.image); if (!mt) continue; let D; try { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(mt.map.image, 0, 0, 256, 256); D = x.getImageData(0, 0, 256, 256).data } catch (e) { console.warn('피부 텍스처를 읽지 못해 소매 길이를 기본값으로 씁니다', e); continue }
      const g = m.geometry, p = g.attributes.position, u = g.attributes.uv, P = v3(); let lo = 1e9; const mid = (this.X.shoulder + this.X.elbow) / 2;
      for (let i = 0; i < p.count; i++) { P.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); if (Math.abs(P.y - this.shJ.y) > .09 || P.x < this.X.shoulder || P.x > this.X.elbow) continue; const px = Math.min(255, Math.floor((u.getX(i) % 1) * 256)), py = Math.min(255, Math.floor((u.getY(i) % 1) * 256));
        if (D[(py * 256 + px) * 4 + 3] < 128) this.armX0 = Math.max(this.armX0, P.x + .03); if (Math.abs(P.x - mid) < .03) lo = Math.min(lo, P.y) }
      if (lo < 1e8) this.armB = lo - .02 }
    // 목 둘레: 목 뼈가 주인 피부 정점(목 아래쪽 4cm)의 중심과 반지름 → 상의 목둘레를 목에 맞춰 자른다
    { const R = [], C = [0, 0], P = v3(); for (const mesh of this.skins) { const g = mesh.geometry, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
        for (let i = 0; i < pos.count; i++) { P.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld); if (P.y < this.neckY + .01 || P.y > this.neckY + .05) continue; if (!this.B.neck.has(this.up(mesh.skeleton.bones[dom(si, sw, i)]))) continue; R.push(P.x, P.z); C[0] += P.z; C[1]++ } }
      if (C[1] > 8) { const z = C[0] / C[1], d = []; for (let k = 0; k < R.length; k += 2) d.push(Math.hypot(R[k], R[k + 1] - z)); d.sort((a, b) => a - b); this.nk = neckRing(this, z, d[Math.floor(d.length * .6)]) } else this.nk = null }
    this.skinPaint = new SkinPaint(this);
  }
  cyl(A, P) { const q = P.clone().sub(A.s0), t = q.dot(A.d) / A.L; if (t < -.15 || t > 1.15) return null; const pr = q.clone().sub(A.d.clone().multiplyScalar(q.dot(A.d))); const r = pr.length(); const ang = Math.atan2(pr.dot(A.w), pr.dot(A.u)); const ti = Math.min(11, Math.max(0, Math.floor(t * 12))), ai = Math.min(15, Math.floor((ang + Math.PI) / (Math.PI * 2) * 16)); return { b: ti * 16 + ai, r, t, pr } }
  nearSkin(P, d) { const c = this.cell, k = this.key; let best = 1e9; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) { const a = this.hash.get(k(P.x + x * c, P.y + y * c, P.z + z * c)); if (!a) continue; for (let i = 0; i < a.length; i += 3) { const dd = (a[i] - P.x) ** 2 + (a[i + 1] - P.y) ** 2 + (a[i + 2] - P.z) ** 2; if (dd < best) best = dd } } return Math.sqrt(best) < d }
  vkeep(def, P) { return !def.vin || this.vcut({ vneck: 1, vw: def.vin[0] + .1, vy: def.vin[1] - .035 }, P) }
  vcut(def, P) { if (!def.vneck) return false; const y0 = this.Y.hips + (def.vy ?? .12); return P.z > this.spineZ + .01 && P.y > y0 && Math.abs(P.x) < (P.y - y0) * (def.vw ?? .55) }
  // 옷 경계(자르는 선)까지 이웃 뼈 정점도 채운다: 목뼈·정강이뼈·허리뼈 가중치 경계는 톱니 모양이라, 그대로 두면 깃·구두 입구·허리선이 들쭉날쭉해진다
  toClip(def, cl, P, bone) { const b = def.bones || [], B = this.B; bone = this.up(bone);
    if (b.includes('torso') && B.neck.has(bone)) return P.y < this.topY(cl, P.x, P.z) + .004;
    if (b.includes('foot') && B.lowerLeg.has(bone)) return P.y < cl[1] + .004;
    if (b.includes('hipsLow') && B.torso.has(bone)) return P.y < cl[1] + .004;
    if (b.includes('lowerLeg') && B.foot.has(bone)) return P.y > cl[0] - .06;
    return false }
  // 상의는 허벅지 가중치를 골반으로 옮긴다: 재킷 아랫단이 다리를 따라 휘면 안쪽 받침 천이 비치고 '몸통이 따로 노는' 것처럼 보인다 (실제 재킷도 골반에 얹혀 움직임)
  // 바지·치마 허리도 골반 높이로 갈수록 골반에 붙인다: 짝다리로 서면 허벅지를 따라간 허리춤이 상의 밖으로 비져 나왔다
  toHips(def, mesh, si, sw, wp) { const b = def.bones || [], tops = b.includes('torso'); if (!tops && !(b.includes('hipsLow') && wp)) return [si, sw];
    const bones = mesh.skeleton.bones, H = this.vrm.humanoid, hipI = bones.indexOf(H.getRawBoneNode('hips')); if (hipI < 0) return [si, sw];
    const legI = new Set([...this.B.upperLeg].map(b => bones.indexOf(b)).filter(i => i >= 0)); if (!legI.size) return [si, sw];
    const y0 = this.Y.upperLeg + .005, dy = Math.max(.03, this.Y.hips - y0), part = i => { if (tops) return 1; const t = Math.min(1, Math.max(0, (wp[i * 3 + 1] - y0) / dy)); return t * t * (3 - 2 * t) };
    const S = si.clone(), W = sw.clone();
    for (let i = 0; i < S.count; i++) { const pf = part(i); if (!pf) continue; let mv = 0, hk = -1; for (let c = 0; c < 4; c++) { const j = S.getComponent(i, c), w = W.getComponent(i, c); if (j === hipI && w > 0) hk = c; if (legI.has(j)) { mv += w * pf; W.setComponent(i, c, w * (1 - pf)) } }
      if (!mv) continue; if (hk < 0) for (let c = 0; c < 4; c++) if (W.getComponent(i, c) === 0) { hk = c; S.setComponent(i, c, hipI); break }
      if (hk >= 0) W.setComponent(i, hk, W.getComponent(i, hk) + mv) }
    // 조끼: 팔을 내려도 진동둘레가 팔을 따라 구겨지지 않게, 위팔 몫을 어깨뼈로 넘긴다
    if (def.armX !== undefined) for (const s of ['left', 'right']) { const ua = bones.indexOf(H.getRawBoneNode(s + 'UpperArm')), sh = bones.indexOf(H.getRawBoneNode(s + 'Shoulder')); if (ua < 0 || sh < 0) continue;
      for (let i = 0; i < S.count; i++) { let mv = 0, hk = -1; for (let c = 0; c < 4; c++) { const j = S.getComponent(i, c), w = W.getComponent(i, c); if (j === sh && w > 0) hk = c; if (j === ua && w > 0) { mv += w * .85; W.setComponent(i, c, w * .15) } }
        if (!mv) continue; if (hk < 0) for (let c = 0; c < 4; c++) if (W.getComponent(i, c) === 0) { hk = c; S.setComponent(i, c, sh); break }
        if (hk < 0) { for (let c = 0; c < 4; c++) if (S.getComponent(i, c) === ua) W.setComponent(i, c, W.getComponent(i, c) + mv); continue }
        W.setComponent(i, hk, W.getComponent(i, hk) + mv) } }
    return [S, W] }
  // 정점이 이 옷 부위에 속하는지
  test(rules, mesh, i, P, bone) {
    bone = this.up(bone);
    const Y = this.Y, X = this.X, B = this.B, ax = Math.abs(P.x);
    for (const r of rules) {
      if (r === 'torso' && (B.torso.has(bone) || ((B.hips.has(bone) || B.upperLeg.has(bone)) && P.y > Y.hips - .02 - this.hemLow)) && P.y < this.topY(this._cl || [0, this.nk ? this.nk.y : this.neckY - .02, 0, 1], P.x, P.z) + .005) return true;
      if (r === 'hipsLow' && B.hips.has(bone) && P.y <= Y.hips + .04) return true;
      if (r === 'shoulder' && B.shoulder.has(bone)) return true;
      if (r === 'upperArm' && B.upperArm.has(bone)) return true;
      if (r === 'upperArmHalf' && B.upperArm.has(bone) && ax < Math.max((X.shoulder + X.elbow) / 2, this.armX0) + .045) return true;
      if (r === 'lowerArm' && (B.lowerArm.has(bone) || B.hand.has(bone)) && ax < X.hand + .012) return true;
      if (r === 'upperLeg' && B.upperLeg.has(bone)) return true;
      if (r === 'upperLegHalf' && B.upperLeg.has(bone) && P.y > (Y.upperLeg + Y.knee) / 2 - .07) return true;
      if (r === 'lowerLeg' && B.lowerLeg.has(bone) && P.y > Y.ankle - .06) return true;
      if (r === 'foot' && B.foot.has(bone)) return true;
      if (r === 'ankle' && B.lowerLeg.has(bone) && P.y < Y.ankle + .06) return true;
      if (r === 'calf' && B.lowerLeg.has(bone) && P.y < Y.knee + .03) return true;
      if (r === 'hand' && B.hand.has(bone)) return true;
    }
    return false;
  }
  // 밑단을 반듯하게 자르는 경계 [아래 y, 위 y, 팔 x] (휴식 T자세 기준)
  clip(def) {
    const b = def.bones || [], Y = this.Y, X = this.X; let y0 = -1e3, y1 = 1e3, x1 = 1e3, on = false;
    if (b.includes('torso')) { on = true; y0 = Y.hips + .01 - this.hemLow + (def.hem || 0); y1 = this.nk ? this.nk.y : this.neckY - .02; x1 = def.armX !== undefined ? X.shoulder + def.armX : b.includes('upperArmHalf') ? Math.max((X.shoulder + X.elbow) / 2, this.armX0) : b.includes('lowerArm') ? X.hand - .03 : b.includes('shoulder') ? X.shoulder + .03 : 1e3 }
    else if (b.includes('hipsLow')) { on = true; y1 = Y.hips + .03; y0 = b.includes('foot') ? -1e3 : b.includes('lowerLeg') ? Y.ankle - .004 : b.includes('upperLegHalf') ? (Y.upperLeg + Y.knee) / 2 : -1e3 }
    else if (b.includes('foot') || b.includes('calf')) { on = true; y1 = b.includes('calf') && !b.includes('foot') ? Y.knee - .05 : b.includes('calf') ? Y.knee - .06 : Y.ankle + (def.top ?? .02) }
    return on ? [y0, y1, x1, b.includes('torso') ? 1 : 0] : null;
  }
  // 목둘레 고리: 방향마다 자르는 각도(위 = 0) → 그 방향의 높이 한계
  neckT(x, z) { const N = this.nk, d = Math.max(1e-4, Math.hypot(x, z - N.z)), c = (z - N.z) / d; return N.a[0] + (this._nw || 0) + N.a[1] * c + N.a[2] * (2 * c * c - 1) }
  topY(cl, x, z) { if (!cl) return 1e3; if (!cl[3] || !this.nk) return cl[1]; return cl[1] + Math.hypot(x, z - this.nk.z) / Math.tan(this.neckT(x, z)) }
  // 월드 정점(wp)을 용접해 Taubin 스무딩 → (상의) 가슴 아래 드레이프 → 법선 방향으로 off만큼 띄운다
  drape(def, wp, idx, n) {
    const used = new Uint8Array(n); for (const i of idx) used[i] = 1;
    const id = new Int32Array(n).fill(-1), map = new Map(); let W = 0;
    for (let i = 0; i < n; i++) if (used[i]) { const k = Math.round(wp[i * 3] * 2e3) + ',' + Math.round(wp[i * 3 + 1] * 2e3) + ',' + Math.round(wp[i * 3 + 2] * 2e3); let j = map.get(k); if (j === undefined) { j = W++; map.set(k, j) } id[i] = j }
    const P = new Float32Array(W * 3); for (let i = 0; i < n; i++) if (id[i] >= 0) { const j = id[i]; P[j * 3] = wp[i * 3]; P[j * 3 + 1] = wp[i * 3 + 1]; P[j * 3 + 2] = wp[i * 3 + 2] }
    const O = P.slice(), nb = Array.from({ length: W }, () => new Set());
    const ec = new Map(), ek = (a, b) => a < b ? a * 1e7 + b : b * 1e7 + a;
    for (let t = 0; t < idx.length; t += 3) { const a = id[idx[t]], b = id[idx[t + 1]], c = id[idx[t + 2]]; nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); for (const k of [ek(a, b), ek(b, c), ek(c, a)]) ec.set(k, (ec.get(k) || 0) + 1) }
    // 구멍·가장자리 정점은 고정 (스무딩이 구멍을 넓히지 않게)
    const lock = new Uint8Array(W); for (const [k, v] of ec) if (v === 1) { lock[Math.floor(k / 1e7)] = 1; lock[k % 1e7] = 1 }
    // 테두리(목둘레·V넥·소매 구멍·밑단)는 몸 삼각형을 따라 잘려 톱니처럼 들쭉날쭉했다 → 테두리 고리만 따로 1차원 스무딩해서 매끈한 곡선으로
    { const bn = Array.from({ length: W }, () => []); for (const [k, v] of ec) if (v === 1) { const a = Math.floor(k / 1e7), b = k % 1e7; bn[a].push(b); bn[b].push(a) }
      const ring = []; for (let j = 0; j < W; j++) if (bn[j].length === 2) ring.push(j);
      const Q = new Float32Array(W * 3), pass = f => { for (const j of ring) { const [a, b] = bn[j]; for (let c = 0; c < 3; c++) Q[j * 3 + c] = P[j * 3 + c] + f * ((P[a * 3 + c] + P[b * 3 + c]) * .5 - P[j * 3 + c]) } for (const j of ring) for (let c = 0; c < 3; c++) P[j * 3 + c] = Q[j * 3 + c] };
      for (let k = 0; k < (def.edgeIt ?? 20); k++) { pass(.6); pass(-.62) } }
    const NB = nb.map(x => [...x].filter(j => j >= 0)), T = new Float32Array(W * 3), it = def.smooth ?? 14;
    const step = f => { for (let j = 0; j < W; j++) { const L = NB[j]; if (!L.length || lock[j]) { T[j * 3] = P[j * 3]; T[j * 3 + 1] = P[j * 3 + 1]; T[j * 3 + 2] = P[j * 3 + 2]; continue } let x = 0, y = 0, z = 0; for (const k of L) { x += P[k * 3]; y += P[k * 3 + 1]; z += P[k * 3 + 2] } const q = 1 / L.length; T[j * 3] = P[j * 3] + f * (x * q - P[j * 3]); T[j * 3 + 1] = P[j * 3 + 1] + f * (y * q - P[j * 3 + 1]); T[j * 3 + 2] = P[j * 3 + 2] + f * (z * q - P[j * 3 + 2]) } P.set(T) };
    for (let k = 0; k < it; k++) { step(.6); step(-.62) }
    // 가슴 앞쪽: 몸의 작은 돌기(지름 2cm 이하)가 옷 위로 비치지 않게 순수 라플라시안으로 살짝 펴 준다(큰 굴곡은 남음). 경계는 3cm에 걸쳐 부드럽게
    if ((def.bones || []).includes('torso') && def.fab) {
      const y0 = (this.Y.chest ?? this.Y.spine) - .05, y1 = this.neckY - .05, xw = this.X.shoulder * .9, zc = this.spineZ, wg = new Float32Array(W), sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x) };
      for (let j = 0; j < W; j++) { if (lock[j]) continue; const x = Math.abs(P[j * 3]), y = P[j * 3 + 1], z = P[j * 3 + 2]; wg[j] = sm((y - y0) / .03) * sm((y1 - y) / .03) * sm((xw - x) / .03) * sm((z - zc) / .03) }
      for (let r = 0; r < 8; r++) { for (let j = 0; j < W; j++) { const L = NB[j]; if (!wg[j] || !L.length) { T[j * 3] = P[j * 3]; T[j * 3 + 1] = P[j * 3 + 1]; T[j * 3 + 2] = P[j * 3 + 2]; continue } let x = 0, y = 0, z = 0; for (const k of L) { x += P[k * 3]; y += P[k * 3 + 1]; z += P[k * 3 + 2] } const q = 1 / L.length, f = .5 * wg[j]; T[j * 3] = P[j * 3] + f * (x * q - P[j * 3]); T[j * 3 + 1] = P[j * 3 + 1] + f * (y * q - P[j * 3 + 1]); T[j * 3 + 2] = P[j * 3 + 2] + f * (z * q - P[j * 3 + 2]) } P.set(T) }
    }
    // 가슴 아래 드레이프: 앞쪽 정점을 위에서부터 훑으며 천이 아래로 떨어지는 '커튼' 높이를 유지
    if ((def.bones || []).includes('torso')) {
      const top = this.neckY - .1, bot = this.Y.hips - .05, xw = this.X.shoulder * .95, cols = new Map(), ord = [];
      for (let j = 0; j < W; j++) { const x = P[j * 3], y = P[j * 3 + 1], z = P[j * 3 + 2]; if (y < bot || y > top || Math.abs(x) > xw || z < this.chestZ - .06) continue; ord.push(j) }
      ord.sort((a, b) => P[b * 3 + 1] - P[a * 3 + 1]);
      for (const j of ord) { const c = Math.round(P[j * 3] / .02), y = P[j * 3 + 1]; let C = cols.get(c); if (!C) { C = { z: P[j * 3 + 2], y }; cols.set(c, C) } const cz = C.z - .45 * (C.y - y); if (P[j * 3 + 2] < cz) P[j * 3 + 2] = cz; C.z = P[j * 3 + 2]; C.y = y }
    }
    if (def.fx && def.fx.ease && def.fab) { const P0 = P.slice(); this.ease(def, P, W);
      // 메운 양을 이웃끼리 고르게 펴서 계단·접힘이 안 생기게
      const D = new Float32Array(W * 3); for (let j = 0; j < W * 3; j++) D[j] = P[j] - P0[j];
      for (let r = 0; r < 10; r++) { const D2 = D.slice(); for (let j = 0; j < W; j++) { const nn = NB[j]; if (!nn.length || lock[j]) continue; let x = 0, y = 0, z = 0; for (const k of nn) { x += D[k * 3]; y += D[k * 3 + 1]; z += D[k * 3 + 2] } const c = 1 / nn.length; D2[j * 3] = (D[j * 3] + x * c) * .5; D2[j * 3 + 1] = (D[j * 3 + 1] + y * c) * .5; D2[j * 3 + 2] = (D[j * 3 + 2] + z * c) * .5 } D.set(D2) }
      for (let j = 0; j < W * 3; j++) P[j] = P0[j] + D[j];
      // 다듬는 동안 허벅지 살보다 안쪽으로 들어간 바지 정점은 살 바깥으로 되돌린다 (반바지 밑단 앞이 갈라져 보이던 것)
      if (def.bones.includes('hipsLow')) for (let j = 0; j < W; j++) { if (O[j * 3 + 1] > this.Y.upperLeg) continue; const C = this.legC(P[j * 3 + 1]), sx = P[j * 3] > 0 ? 1 : -1, dx = P[j * 3] - C[0] * sx, dz = P[j * 3 + 2] - C[1], r = Math.hypot(dx, dz) || 1e-4; if (dx * sx < -Math.abs(dz) * .8) continue; const r0 = Math.hypot(O[j * 3] - C[0] * sx, O[j * 3 + 2] - C[1]) + .003; if (r < r0) { P[j * 3] += dx / r * (r0 - r); P[j * 3 + 2] += dz / r * (r0 - r) } } }
    let lastN = null; if ((def.bones || []).includes('foot')) lastN = this.last(P, W);
    // 용접된 법선 (면적 가중)
    const Nw = new Float32Array(W * 3), e1 = v3(), e2 = v3(), A = v3(), B = v3(), C = v3();
    for (let t = 0; t < idx.length; t += 3) { const a = id[idx[t]], b = id[idx[t + 1]], c = id[idx[t + 2]]; A.fromArray(P, a * 3); B.fromArray(P, b * 3); C.fromArray(P, c * 3); e1.subVectors(B, A); e2.subVectors(C, A); e1.cross(e2); for (const v of [a, b, c]) { Nw[v * 3] += e1.x; Nw[v * 3 + 1] += e1.y; Nw[v * 3 + 2] += e1.z } }
    // 법선도 이웃끼리 평균 (몸의 작은 굴곡이 옷 표면·외곽선에 비치지 않게)
    for (let j = 0; j < W; j++) { const l = Math.hypot(Nw[j * 3], Nw[j * 3 + 1], Nw[j * 3 + 2]) || 1; Nw[j * 3] /= l; Nw[j * 3 + 1] /= l; Nw[j * 3 + 2] /= l }
    for (let r = 0; r < (def.fab ? 4 : 0); r++) { const N2 = Nw.slice(); for (let j = 0; j < W; j++) { const nn = NB[j]; for (const k of nn) { N2[j * 3] += Nw[k * 3]; N2[j * 3 + 1] += Nw[k * 3 + 1]; N2[j * 3 + 2] += Nw[k * 3 + 2] } } Nw.set(N2); for (let j = 0; j < W; j++) { const l = Math.hypot(Nw[j * 3], Nw[j * 3 + 1], Nw[j * 3 + 2]) || 1; Nw[j * 3] /= l; Nw[j * 3 + 1] /= l; Nw[j * 3 + 2] /= l } }
    if (lastN) for (const [j, x, y, z, t] of lastN) { const a = Nw[j * 3] * (1 - t) + x * t, b = Nw[j * 3 + 1] * (1 - t) + y * t, c = Nw[j * 3 + 2] * (1 - t) + z * t, l = Math.hypot(a, b, c) || 1; Nw[j * 3] = a / l; Nw[j * 3 + 1] = b / l; Nw[j * 3 + 2] = c / l }
    // 피부가 두 메시로 나뉜 곳(발목·손목)의 이음새: 먼저 만든 쪽의 정점 자리와 법선을 그대로 써서 틈(피부가 비치는 밝은 선)이 생기지 않게
    if (this._seam) for (let j = 0; j < W; j++) { if (!lock[j]) continue; const k = Math.round(O[j * 3] * 1e3) + ',' + Math.round(O[j * 3 + 1] * 1e3) + ',' + Math.round(O[j * 3 + 2] * 1e3), v = this._seam.get(k); if (v && v.m !== idx) { for (let c = 0; c < 3; c++) { P[j * 3 + c] = v.p[c]; Nw[j * 3 + c] = v.n[c] } } else if (!v) this._seam.set(k, { m: idx, p: [P[j * 3], P[j * 3 + 1], P[j * 3 + 2]], n: [Nw[j * 3], Nw[j * 3 + 1], Nw[j * 3 + 2]] }) }
    const out = new Float32Array(n * 3), on = new Float32Array(n * 3), orig = new Float32Array(n * 3), rest = new Float32Array(n * 3), off = def.off;
    for (let i = 0; i < n; i++) { const j = id[i]; if (j < 0) continue; A.fromArray(Nw, j * 3).normalize(); out[i * 3] = P[j * 3] + A.x * off; out[i * 3 + 1] = P[j * 3 + 1] + A.y * off; out[i * 3 + 2] = P[j * 3 + 2] + A.z * off; on[i * 3] = A.x; on[i * 3 + 1] = A.y; on[i * 3 + 2] = A.z; orig[i * 3] = O[j * 3]; orig[i * 3 + 1] = O[j * 3 + 1]; orig[i * 3 + 2] = O[j * 3 + 2]; rest[i * 3] = P[j * 3]; rest[i * 3 + 1] = P[j * 3 + 1]; rest[i * 3 + 2] = P[j * 3 + 2] }
    // 테두리 정점과 그 바로 안쪽 한 줄: 테두리 스무딩이 모서리를 깎아 셸이 살짝 물러나므로, 여기 피부는 숨기지 않는다
    const near = new Uint8Array(W); for (let j = 0; j < W; j++) if (lock[j]) { near[j] = 1; for (const k of NB[j]) near[k] = 1 }
    const edge = new Uint8Array(n); for (let i = 0; i < n; i++) if (id[i] >= 0) edge[i] = near[id[i]];
    return { p: out, n: on, o: orig, s: rest, edge, used };
  }
  /* 티셔츠처럼 막힌 원래 상의(tee) 속 피부: 팔을 들면 어깨·겨드랑이 살이 얇은 원래 옷을 뚫고 나온다 → 옷이 4.5cm 안에서 덮고 있고 옷 끝(소매·목·밑단)에서 6cm 넘게 떨어진 피부는 그리지 않는다.
     피부 정점에서 법선 방향으로 빛을 쏘아 옷 삼각형에 닿는지 본다(3cm 격자로 후보만 검사) */
  underTops() {
    if (this._ut) return this._ut; const M = this._ut = new Map(), tops = this.orig.filter(o => /Tops/i.test([].concat(o.material).map(m => m.name).join())); if (!tops.length) return M;
    const C = .03, key = (x, y, z) => (x + 64) * 65536 + (y + 64) * 256 + (z + 64), G = new Map(), T = [], rim = [], q = v => Math.round(v * 2e3);
    for (const o of tops) { const g = o.geometry, p = g.attributes.position, ix = g.index, gr = g.groups[0] || { start: 0, count: ix.count }, E = new Map();
      for (let t = gr.start; t < gr.start + gr.count; t += 3) { const v = [0, 1, 2].map(k => { const i = ix.getX(t + k); return [p.getX(i), p.getY(i), p.getZ(i)] }), lo = [0, 1, 2].map(k => Math.floor(Math.min(v[0][k], v[1][k], v[2][k]) / C)), hi = [0, 1, 2].map(k => Math.floor(Math.max(v[0][k], v[1][k], v[2][k]) / C)), id = T.push(v) - 1;
        for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const k = key(x, y, z); G.has(k) ? G.get(k).push(id) : G.set(k, [id]) }
        const w = v.map(a => a.map(q).join()); for (let k = 0; k < 3; k++) { const a = w[k], b = w[(k + 1) % 3], e = a < b ? a + '|' + b : b + '|' + a, r = E.get(e); r ? r.n++ : E.set(e, { n: 1, a: v[k], b: v[(k + 1) % 3] }) } }
      for (const r of E.values()) if (r.n === 1) rim.push([(r.a[0] + r.b[0]) / 2, (r.a[1] + r.b[1]) / 2, (r.a[2] + r.b[2]) / 2]) }
    const hit = (o, d, v) => { const [a, b, c] = v, e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], h = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], det = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2]; if (Math.abs(det) < 1e-12) return false;
      const f = 1 / det, s = [o[0] - a[0], o[1] - a[1], o[2] - a[2]], u = f * (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]); if (u < -.02 || u > 1.02) return false; const r = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]], w = f * (d[0] * r[0] + d[1] * r[1] + d[2] * r[2]); if (w < -.02 || u + w > 1.02) return false; const t = f * (e2[0] * r[0] + e2[1] * r[1] + e2[2] * r[2]); return t > -.004 && t < .07 };
    for (const mesh of this.skins) { const p = mesh.geometry.attributes.position, nr = mesh.geometry.attributes.normal, c = new Uint8Array(p.count), si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight;
      for (let i = 0; i < p.count; i++) {
        // 어깨·위팔·가슴 위쪽 피부만(목·배는 목걸이나 열린 겉옷 사이로 보일 수 있어 건드리지 않는다)
        if (!/Shoulder|UpperArm|Chest/i.test(mesh.skeleton.bones[dom(si, sw, i)].name) || Math.abs(p.getX(i)) < .07) continue; const o = [p.getX(i), p.getY(i), p.getZ(i)], d = [nr.getX(i), nr.getY(i), nr.getZ(i)], seen = new Set(); let ok = false;
        for (let s = -.004; s < .071 && !ok; s += .012) { const L = G.get(key(Math.floor((o[0] + d[0] * s) / C), Math.floor((o[1] + d[1] * s) / C), Math.floor((o[2] + d[2] * s) / C))); if (L) for (const id of L) if (!seen.has(id)) { seen.add(id); if (hit(o, d, T[id])) { ok = true; break } } }
        if (ok) for (const r of rim) if ((r[0] - o[0]) ** 2 + (r[1] - o[1]) ** 2 + (r[2] - o[2]) ** 2 < .0042) { ok = false; break }
        c[i] = ok ? 1 : 0 }
      M.set(mesh, c) }
    return M;
  }
  // 입은 옷이 덮는 몸 피부 삼각형을 숨긴다 (옷 밑에서 몸이 비치거나 튀어나오지 않게)
  updateBody() {
    this.skinPaint.update();
    for (const mesh of this.skins) {
      const g = mesh.geometry; if (!this._idx) this._idx = new Map();
      let o = this._idx.get(mesh); if (!o) { o = { a: g.index.array.slice(), groups: g.groups.map(x => ({ ...x })) }; this._idx.set(mesh, o) }
      const cov = []; for (const k in this.on) { const c = this.on[k] && this.on[k].obj.userData.cover && this.on[k].obj.userData.cover.get(mesh); if (c) cov.push(c) }
      if (this.tee && this.orig.some(o => [].concat(o.material).some(m => /Tops/i.test(m.name) && !m.isOutline && m.visible))) { const c = this.underTops().get(mesh); if (c) cov.push(c) }
      const hid = i => { for (const c of cov) if (c[i]) return true; return false };
      const ms = [].concat(mesh.material), src = o.a, out = [], groups = [];
      const grs = o.groups.length ? o.groups : [{ start: 0, count: src.length, materialIndex: 0 }];
      for (const gr of grs) { const st = out.length, skin = /SKIN/i.test((ms[gr.materialIndex] || ms[0]).name);
        for (let t = gr.start; t < gr.start + gr.count; t += 3) { const a = src[t], b = src[t + 1], c = src[t + 2]; if (skin && cov.length && hid(a) && hid(b) && hid(c)) continue; out.push(a, b, c) }
        groups.push({ start: st, count: out.length - st, materialIndex: gr.materialIndex }) }
      g.setIndex(out); g.clearGroups(); if (o.groups.length) for (const x of groups) g.addGroup(x.start, x.count, x.materialIndex);
    }
  }
  build(def) {
    // 받쳐 입는 옷(조끼 안 셔츠): 안쪽 옷을 얇게 먼저 만들고 겉옷에 합친다
    if (typeof def.under === 'string') { const u = { ...WEAR.top.items[def.under], off: .009, hem: .03, thin: 1 }, a = this.build(u), b = this.build({ ...def, under: null }), U = a.userData, V = b.userData;
      V.parts.push(...U.parts); V.extra = (V.extra || []).concat(U.extra || []); for (const [m, c] of U.cover) { const d = V.cover.get(m); if (d) for (let i = 0; i < c.length; i++) d[i] |= c[i]; else V.cover.set(m, c) } V.under = U.mat; return b }
    const grp = new THREE.Group(); grp.name = 'wear'; grp.userData.parts = [];
    const pw = this.nk ? this.nk.side + .03 : .07, pv = y => pw / Math.max(.05, this.neckY + .005 - y);
    const pt = def.paint ? { va: [this.Y.hips + def.paint.v[1], pv(this.Y.hips + def.paint.v[1])], vb: def.paint.vest ? [this.Y.hips + def.paint.vest[1], pv(this.Y.hips + def.paint.vest[1]) * .72] : null, z: this.nk ? this.nk.z + .004 : this.chestZ, w: pw, shirt: def.paint.shirt, tie: def.paint.tie, ty: this.neckY - .03 } : null;
    const fx = def.fab ? { ...FX } : {}; def = { ...def, fx }; this._nw = def.nw || 0; this._seam = def.fab ? new Map() : null; this._fall = null; const cl0 = this.clip(def) || [-1e3, 1e3, 1e3]; this._cl = cl0; const made = def.fab && !def.vin && (def.bones || []).includes('torso'), zone = made ? torsoZone(this, def) : null, tris = [];
    const mo = { fx, fab: def.fab, kind: def.kind, geo: new THREE.Vector4(this.spineZ, this.X.shoulder, cl0[0], this.legX), geo2: new THREE.Vector4(cl0[1], this.chestZ, this.Y.hips, 0), cfp: new THREE.Vector4(this.spineZ, this.shJ.y, this.shJ.z, this.legX), cfq: new THREE.Vector4(this.legZ, this.Y.knee, (def.bones || []).includes('torso') ? this.armB : this.Y.upperLeg, (def.bones || []).includes('torso') ? 1 : 2) };
    if (this.armA) { const A = this.armA; mo.aa = new THREE.Vector4(A[0], A[1], A[2], A[3]); mo.ab = new THREE.Vector4(A[4], A[5], this.X.shoulder, 0) }
    if (def.kind >= 1 && def.kind <= 4 && this.neckY) mo.tieY = this.neckY - (def.kind === 1 ? .03 : .022);
    if (def.armX !== undefined) mo.ah = new THREE.Vector4(this.shJ.y - .005, this.armB - .042, .045, 1);
    mo.vc = def.vneck ? new THREE.Vector4(this.Y.hips + (def.vy ?? .12), made ? (pw + .004) / Math.max(.05, this.neckY + .005 - this.Y.hips - (def.vy ?? .12)) : def.vw ?? .55, this.spineZ + .01, 1) : null; this._mo = mo; const mat = clothMat(def.c, def.c2, def.pat, pt, mo), out = outlineMat(), loopsAll = []; out.uniforms.col.value.set(def.c).multiplyScalar(.62).lerp(new THREE.Color('#2a1d24'), .2); // 검은 선 대신 옷 색의 어두운 톤
    if (mo.vc) out.uniforms.vc.value.copy(mo.vc); if (mo.ah) out.uniforms.ah.value.copy(mo.ah);
    const cl = this.clip(def); if (cl) { mat.userData.u.hm.value.set(cl[0], cl[1], cl[2], 1); out.uniforms.hm.value.set(cl[0], cl[1], cl[2], 1); if (cl[3] && this.nk) { const N = this.nk; mat.userData.u.hn.value.set(N.z, N.a[0] + (this._nw || 0), N.a[1], N.a[2]); out.uniforms.hn.value.set(N.z, N.a[0] + (this._nw || 0), N.a[1], N.a[2]) } }
    grp.userData.cover = new Map();
    const wpts = [], wsk = [], spts = [], wnrm = [], snrm = []; // 셸 정점 위치 + (뼈 4개, 가중치 4개) — 허리 받침 천이 셸과 똑같이 움직이게
    for (const mesh of this.skins) {
      const g = mesh.geometry, pos = g.attributes.position, nor = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
      const inv = new THREE.Matrix4().copy(mesh.matrixWorld).invert(), M = mesh.matrixWorld;
      const ok = new Uint8Array(pos.count), P = v3(), wp = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        let bi = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; bi = si.getComponent(i, k) } }
        P.fromBufferAttribute(pos, i).applyMatrix4(M); wp[i * 3] = P.x; wp[i * 3 + 1] = P.y; wp[i * 3 + 2] = P.z;
        // V넥: 가슴 앞 가운데를 비워서 안쪽 옷이 보이게
        if (!this.vkeep(def, P)) { ok[i] = 0; continue }
        ok[i] = this.test(def.bones, mesh, i, P, mesh.skeleton.bones[bi]) || this.toClip(def, cl0, P, mesh.skeleton.bones[bi]) ? 1 : 0;
      }
      const O0 = this._idx && this._idx.get(mesh), idx = [], src = O0 ? { count: O0.a.length, getX: t => O0.a[t] } : g.index;
      // 이 메시의 몸 피부 그룹만 (옷·신발 그룹 제외)
      const g0 = O0 ? O0.groups : g.groups, groups = g0.length ? g0 : [{ start: 0, count: src.count, materialIndex: 0 }];
      const ms = [].concat(mesh.material);
      const seenStart = new Set();
      for (const gr of groups) {
        if (seenStart.has(gr.start)) continue; seenStart.add(gr.start);
        const mt = ms[gr.materialIndex] || ms[0]; if (!/SKIN/i.test(mt.name)) continue;
        for (let t = gr.start; t < gr.start + gr.count; t += 3) { const a = src.getX(t), b = src.getX(t + 1), c = src.getX(t + 2); if (ok[a] + ok[b] + ok[c] >= 2) idx.push(a, b, c) }
      }
      if (!idx.length) continue;
      // 몸 곡선을 그대로 따라가지 않도록: 정점을 용접해 부드럽게 다듬고(Taubin), 가슴 아래는 천이 떨어지듯 채운 뒤 바깥으로 띄운다
      const F = this.drape(def, wp, idx, pos.count);
      // 맞추는 과정(스무딩·여유핏)에서 뒤집힌 삼각형은 감김을 바꿔 앞면으로: 뒷면은 테두리 근처 말고는 그리지 않아서 어깨 뒤에 구멍(피부 비침)이 생겼다
      for (let t = 0; t < idx.length; t += 3) { const a = idx[t], b = idx[t + 1], c = idx[t + 2], A = v3().fromArray(F.p, a * 3), Bv = v3().fromArray(F.p, b * 3).sub(A), Cv = v3().fromArray(F.p, c * 3).sub(A); Bv.cross(Cv);
        if (Bv.x * (F.n[a * 3] + F.n[b * 3] + F.n[c * 3]) + Bv.y * (F.n[a * 3 + 1] + F.n[b * 3 + 1] + F.n[c * 3 + 1]) + Bv.z * (F.n[a * 3 + 2] + F.n[b * 3 + 2] + F.n[c * 3 + 2]) < 0) { idx[t + 1] = c; idx[t + 2] = b } }
      const [si2, sw2] = this.toHips(def, mesh, si, sw, wp);
      for (let i = 0; i < pos.count; i++) if (F.used[i]) { wpts.push(F.p[i * 3], F.p[i * 3 + 1], F.p[i * 3 + 2]); wnrm.push(F.n[i * 3], F.n[i * 3 + 1], F.n[i * 3 + 2]); wsk.push([0, 1, 2, 3].map(c => [mesh.skeleton.bones[si2.getComponent(i, c)], sw2.getComponent(i, c)])) }
      // 셸 삼각형 안쪽 표본(무게중심·변 중점): 정점이 성긴 등판에서도 '셸이 덮는 곳'을 놓치지 않게
      for (let t = 0; t < idx.length; t += 3) { const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3; for (const [u, v, w] of [[1, 1, 1], [1, 1, 0], [0, 1, 1], [1, 0, 1]]) { const k = u + v + w; spts.push((F.p[a] * u + F.p[b] * v + F.p[c] * w) / k, (F.p[a + 1] * u + F.p[b + 1] * v + F.p[c + 1] * w) / k, (F.p[a + 2] * u + F.p[b + 2] * v + F.p[c + 2] * w) / k); snrm.push(F.n[a] * u + F.n[b] * v + F.n[c] * w, F.n[a + 1] * u + F.n[b + 1] * v + F.n[c + 1] * w, F.n[a + 2] * u + F.n[b + 2] * v + F.n[c + 2] * w) } }
      const ng = new THREE.BufferGeometry();
      const np = pos.clone(), nn = nor.clone(), Q = v3(), N3 = new THREE.Matrix3().setFromMatrix4(inv);
      for (let i = 0; i < np.count; i++) { if (!F.used[i]) continue; Q.set(F.p[i * 3], F.p[i * 3 + 1], F.p[i * 3 + 2]).applyMatrix4(inv); np.setXYZ(i, Q.x, Q.y, Q.z); Q.set(F.n[i * 3], F.n[i * 3 + 1], F.n[i * 3 + 2]).applyMatrix3(N3).normalize(); nn.setXYZ(i, Q.x, Q.y, Q.z) }
      ng.setAttribute('position', np); ng.setAttribute('normal', nn); ng.setAttribute('skinIndex', si2); ng.setAttribute('skinWeight', sw2);
      // 잘라내기(V넥·밑단·목둘레) 기준 위치 = 다듬은 옷 표면: 원래 몸 위치로 자르면 다듬기·커튼으로 옮겨진 만큼 V 테두리가 삼각형 크기로 물결쳤다
      ng.setAttribute('wpos', new THREE.BufferAttribute(made ? F.p : F.s, 3));
      if (made) { const keep = [], P3 = F.p, inZ = i => zone.body(P3[i * 3], P3[i * 3 + 1], P3[i * 3 + 2]) ? 1 : zone.neck(P3[i * 3], P3[i * 3 + 1], P3[i * 3 + 2]) ? 2 : 0, nol = new Float32Array(pos.count);
        for (let t = 0; t < idx.length; t += 3) { const a = idx[t], b = idx[t + 1], c = idx[t + 2]; for (const i of [a, b, c]) tris.push(P3[i * 3], P3[i * 3 + 1], P3[i * 3 + 2]); const q = inZ(a); if (!q || inZ(b) !== q || inZ(c) !== q) keep.push(a, b, c) }
        for (let i = 0; i < pos.count; i++) if (F.used[i]) { const x = P3[i * 3], y = P3[i * 3 + 1], z = P3[i * 3 + 2]; if (y < zone.top(x, z) + .008 || zone.neck(x, y, z, .32)) nol[i] = 1;
          // 겨드랑이 접히는 곳은 외곽선 껍데기가 겉으로 뒤집혀 나와 검은 조각처럼 보인다 → 선을 뺀다
          else nol[i] = 1 - Math.min(1, Math.max(0, (Math.hypot(Math.abs(x) - this.X.shoulder, y - this.armB) - .04) / .035)) }
        ng.setAttribute('nol', new THREE.BufferAttribute(nol, 1)); ng.setIndex(keep) } else ng.setIndex(idx);
      if (def.fab) { const X = this.extras(def, F, idx, pos.count, cl, mesh, si2, sw2); ng.setAttribute('cf', new THREE.BufferAttribute(X.cf, 3)); ng.setAttribute('fo', new THREE.BufferAttribute(X.fo, 2)); ng.setAttribute('ed', new THREE.BufferAttribute(X.ed, 1)); for (const L of X.loops) if (!made || L.typ === 'v') loopsAll.push({ ...L, mesh, F, si: si2, sw: sw2, inv }) }
      ng.computeBoundingSphere();
      // 이 옷이 덮는 몸 피부 (가장자리 1.5cm는 남겨 구멍이 안 보이게)
      const cov = new Uint8Array(pos.count), c0 = cl || [-1e3, 1e3, 1e3], m = .015;
      // V넥 안쪽(셰이더가 비우는 곳)의 피부는 숨기지 않는다
      const inV = (x, y, z) => mo.vc && z > mo.vc.z && y > mo.vc.x && (y - mo.vc.x) * mo.vc.y - Math.abs(x) > -.015;
      for (let i = 0; i < pos.count; i++) if (ok[i] && F.used[i] && !F.edge[i] && !inV(F.o[i * 3], F.o[i * 3 + 1], F.o[i * 3 + 2])) { const y = F.o[i * 3 + 1], x = Math.abs(F.o[i * 3]); if (y > c0[0] + m && y < this.topY(cl, F.o[i * 3], F.o[i * 3 + 2]) - m && x < c0[2] - (made ? .004 : m)) cov[i] = 1 }
      grp.userData.cover.set(mesh, cov);
      for (const m of [mat, out]) { const sm = new THREE.SkinnedMesh(ng, m); sm.bind(mesh.skeleton, mesh.bindMatrix); sm.frustumCulled = false; sm.renderOrder = 2; mesh.parent.add(sm); grp.userData.parts = (grp.userData.parts || []).concat(sm) }
    }
    if (made && tris.length) { const bt = []; for (const m of this.orig) { if (!/Bottoms/i.test([].concat(m.material).map(q => q.name).join())) continue; const g = m.geometry, I = g.index, P = v3(), n = g.attributes.position.count, w = new Float32Array(n * 3); for (let i = 0; i < n; i++) P.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m.matrixWorld).toArray(w, i * 3);
        for (let t = 0; t < I.count; t++) { const i = I.getX(t) * 3; bt.push(w[i], w[i + 1], w[i + 2]) } }
      const G = torsoGarment(this, def, tris, bt, wpts, wnrm, wsk, cl0);
      if (G) { if (G.armW && mo.ah) for (const u of [mat.userData.u.ah, out.uniforms.ah]) u.value.z = Math.max(.012, G.armW - cl0[2]); for (const g of G.geos) for (const m of [mat, out]) { const sm = new THREE.SkinnedMesh(g, m); sm.bind(G.mesh.skeleton, G.mesh.bindMatrix); sm.frustumCulled = false; sm.renderOrder = 2; G.mesh.parent.add(sm); grp.userData.parts.push(sm) }
        loopsAll.push(...G.loops); for (let i = 0; i < G.pts.length; i++) { spts.push(G.pts[i]); snrm.push(G.nrm[i]) } } }
    if (def.fab && (fx.lip || fx.cshadow || fx.build)) this.trims(def, grp, loopsAll, mo, out, wpts.concat(spts));
    // 허리 받침 천: VRoid가 옷 밑 피부를 지운 모델은 허리 앞이 비어 안쪽(뒤판 외곽선)이 비친다 → 셸 바로 안쪽에 얇은 원통을 깔아 구멍을 막는다
    if (!made && (def.bones || []).includes('torso') && wpts.length) this.waist(def, grp, mat, wpts, wsk);
    // 피부가 지워진 곳(옷 밑)은 원래 옷 메시를 몸 굵기로 당겨 붙여 메운다
    // 셸이 이미 덮는 곳은 보조 천을 만들지 않는다 (걸을 때 셸 위로 비져 나와 얼룩처럼 보였다)
    const sh = new Map(), sc = .03, sk = (x, y, z) => Math.floor(x / sc) + ',' + Math.floor(y / sc) + ',' + Math.floor(z / sc);
    for (const [A, N] of [[wpts, wnrm], [spts, snrm]]) for (let i = 0; i < A.length; i += 3) { const k = sk(A[i], A[i + 1], A[i + 2]); let a = sh.get(k); if (!a) sh.set(k, a = []); const nl = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; a.push(A[i], A[i + 1], A[i + 2], N[i] / nl, N[i + 1] / nl, N[i + 2] / nl) }
    const nearShell = (Q, d) => { for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) { const a = sh.get(sk(Q.x + x * sc, Q.y + y * sc, Q.z + z * sc)); if (a) for (let i = 0; i < a.length; i += 6) if ((a[i] - Q.x) ** 2 + (a[i + 1] - Q.y) ** 2 + (a[i + 2] - Q.z) ** 2 < d * d) return true } return false };
    // 셸 바깥으로 튀어나온 보조 천 = 원래 옷이 헐렁해서 몸 굵기로 못 당긴 조각 → 버린다 (남자 등허리에 들쭉날쭉한 조각이 비져 나왔다)
    const outShell = Q => { let best = 1e9, j = null, a0 = null; for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) for (let z = -3; z <= 3; z++) { const a = sh.get(sk(Q.x + x * sc, Q.y + y * sc, Q.z + z * sc)); if (a) for (let i = 0; i < a.length; i += 6) { const d = (a[i] - Q.x) ** 2 + (a[i + 1] - Q.y) ** 2 + (a[i + 2] - Q.z) ** 2; if (d < best) { best = d; j = i; a0 = a } } }
      return a0 && (Q.x - a0[j]) * a0[j + 3] + (Q.y - a0[j + 1]) * a0[j + 4] + (Q.z - a0[j + 2]) * a0[j + 5] > .004 };
    if (def.fill !== false) for (const mesh of this.orig) {
      const mn = [].concat(mesh.material).map(m => m.name).join(); if (!def.fillRe || !def.fillRe.test(mn)) continue;
      const g = mesh.geometry, pos = g.attributes.position, nor = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
      const M = mesh.matrixWorld, inv = new THREE.Matrix4().copy(M).invert(), np = pos.clone(), ok = new Uint8Array(pos.count), P = v3(), wp = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        P.fromBufferAttribute(pos, i).applyMatrix4(M); const bone = mesh.skeleton.bones[dom(si, sw, i)];
        if (!this.test(def.bones.filter(b => !/lowerArm|upperArmHalf/.test(b)), mesh, i, P, bone)) continue;
        if (!this.vkeep(def, P)) continue;
        const A = this.ax.get(this.up(bone)); if (!A) continue; const c = this.cyl(A, P); if (!c || c.r < 1e-4) continue;
        const r = A.bins[c.b] || c.r; // 피부가 없는 구역은 원래 옷 표면 그대로
        const Q = A.s0.clone().add(A.d.clone().multiplyScalar(Math.min(1.1, Math.max(-.1, c.t)) * A.L)).add(c.pr.clone().normalize().multiplyScalar(Math.min(c.r, r + def.off * (def.fab ? .3 : .7))));
        if (!def.vin && (this.nearSkin(Q, .005) || nearShell(Q, .03) || outShell(Q))) continue; // 피부가 있는 곳은 피부 옷이 이미 덮음 (안쪽 옷은 같은 색이라 겹쳐도 됨)
        wp[i * 3] = Q.x; wp[i * 3 + 1] = Q.y; wp[i * 3 + 2] = Q.z; Q.applyMatrix4(inv); np.setXYZ(i, Q.x, Q.y, Q.z); ok[i] = 1;
      }
      const idx = [], src = g.index, E = (u, w) => Math.hypot(wp[u * 3] - wp[w * 3], wp[u * 3 + 1] - wp[w * 3 + 1], wp[u * 3 + 2] - wp[w * 3 + 2]), O = (u, w) => { P.fromBufferAttribute(pos, u).applyMatrix4(M); const x = P.x, y = P.y, z = P.z; P.fromBufferAttribute(pos, w).applyMatrix4(M); return Math.hypot(P.x - x, P.y - y, P.z - z) };
      // 늘어난 삼각형(뼈 축이 엉뚱하게 잡혀 등 뒤로 튀어나온 조각)은 버린다
      const okT = (u, w) => { const e = E(u, w); return e < .035 || e < O(u, w) * 1.8 };
      for (let t = 0; t < src.count; t += 3) { const a = src.getX(t), b = src.getX(t + 1), c = src.getX(t + 2); if (ok[a] && ok[b] && ok[c] && okT(a, b) && okT(b, c) && okT(c, a)) idx.push(a, b, c) }
      if (!idx.length) continue;
      // 원래 옷의 리본·치맛자락 같은 흔들림 뼈(J_Sec)는 사람 뼈로 바꿔 단다: 걸을 때 물리로 흔들려 보조 천이 셸 밖으로 튀어나왔다
      const siH = si.clone(), bs = mesh.skeleton.bones; for (let i = 0; i < siH.count; i++) for (let c = 0; c < 4; c++) { const b = bs[siH.getComponent(i, c)], u = this.up(b); if (u && u !== b) { const j = bs.indexOf(u); if (j >= 0) siH.setComponent(i, c, j) } }
      const [si3, sw3] = this.toHips(def, mesh, siH, sw, wp), ng = new THREE.BufferGeometry(); ng.setAttribute('position', np); ng.setAttribute('skinIndex', si3); ng.setAttribute('skinWeight', sw3); ng.setAttribute('wpos', new THREE.BufferAttribute(wp, 3)); ng.setIndex(idx); ng.computeVertexNormals(); if (def.fab) ng.setAttribute('cf', new THREE.BufferAttribute(this.cfW(def, wp, pos.count), 3));
      const m2 = clothMat(def.c, def.c2, def.pat, pt, mo); m2.side = THREE.DoubleSide; m2.polygonOffset = true; m2.polygonOffsetFactor = 3; m2.polygonOffsetUnits = 4; m2.userData.u.fxA.value.y = 0; m2.userData.u.hm = mat.userData.u.hm; m2.userData.u.hn = mat.userData.u.hn; // 보조 천은 안쪽 면도 바깥 면처럼
      const sm = new THREE.SkinnedMesh(ng, m2); sm.bind(mesh.skeleton, mesh.bindMatrix); sm.frustumCulled = false; mesh.parent.add(sm); grp.userData.parts.push(sm); grp.userData.extra = (grp.userData.extra || []).concat(m2);
    }
    grp.userData.mat = mat; return grp;
  }
  // 옷 둘레 좌표(무늬가 몸통·소매·바짓가랑이를 따라 감기게) + 주름 세기 + 테두리까지 거리 + 테두리 고리
  // 위치만으로 둘레 좌표 (보조 천·허리 관에도 같은 무늬가 이어지게)
  // 팔 중심선 위의 점 [y, z] (x = 몸 가운데에서 옆으로 떨어진 거리)
  arm(x) { const A = this.armA, a = Math.abs(x), t = Math.min(1, Math.max(0, (a - this.X.shoulder) / (A[0] - this.X.shoulder))), u = Math.min(1, Math.max(0, (a - A[0]) / (A[3] - A[0]))), y = this.shJ.y + (A[1] - this.shJ.y) * t, z = this.shJ.z + (A[2] - this.shJ.z) * t; return [y + (A[4] - A[1]) * u, z + (A[5] - A[2]) * u] }
  cfW(def, wp, n) { const b = def.bones || [], tops = b.includes('torso'), bots = b.includes('hipsLow'), X = this.X, Y = this.Y, cz = this.spineZ, sh = this.shJ, lx = this.legX, lz = this.legZ, cf = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const x = wp[i * 3], y = wp[i * 3 + 1], z = wp[i * 3 + 2], AX = this.arm(x); const reg = tops ? (Math.abs(x) > X.shoulder * 1.05 && Math.hypot(y - AX[0], z - AX[1]) < sh.y - this.armB + .012 ? 1 : 0) : bots ? (y < Y.upperLeg + .01 ? 2 : 0) : 0;
      let u, v; if (reg === 0) { u = Math.atan2(x, z - cz) * .16; v = y } else if (reg === 1) { u = Math.atan2(z - AX[1], y - AX[0]) * .05; v = Math.abs(x) } else { const sx = Math.sign(x) || 1; u = Math.atan2((x - sx * lx) * sx, z - lz) * .07; v = y }
      cf[i * 3] = u; cf[i * 3 + 1] = v; cf[i * 3 + 2] = reg } return cf }
  extras(def, F, idx, n, cl, mesh, si, sw) {
    const P = F.p, cz = this.spineZ, sh = this.shJ, lx = this.legX, lz = this.legZ, X = this.X, Y = this.Y, b = def.bones || [];
    const tops = b.includes('torso'), bots = b.includes('hipsLow'), longS = b.includes('lowerArm');
    const cf = new Float32Array(n * 3), fo = new Float32Array(n * 2), ed = new Float32Array(n).fill(1);
    const [y0, y1, x1] = cl || [-1e3, 1e3, 1e3], hemY = y0 > -1e3 ? y0 : Y.hips;
    for (let i = 0; i < n; i++) { if (!F.used[i]) continue; const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], AX = this.arm(x);
      const reg = tops ? (Math.abs(x) > X.shoulder * 1.05 && Math.hypot(y - AX[0], z - AX[1]) < sh.y - this.armB + .012 ? 1 : 0) : bots ? (y < Y.upperLeg + .01 ? 2 : 0) : 0;
      let u, v; if (reg === 0) { u = Math.atan2(x, z - cz) * .16; v = y } else if (reg === 1) { u = Math.atan2(z - AX[1], y - AX[0]) * .05; v = Math.abs(x) } else { const sx = Math.sign(x) || 1; u = Math.atan2((x - sx * lx) * sx, z - lz) * .07; v = y }
      cf[i * 3] = u; cf[i * 3 + 1] = v; cf[i * 3 + 2] = reg;
      let w = 0, t = 0; const put = (a, tt) => { if (a > w) { w = Math.min(1, a); t = tt } };
      if (tops) { if (reg === 1 && longS) { put(Math.exp(-(((Math.abs(x) - X.elbow) / .045) ** 2)), 1); put(Math.max(0, 1 - (X.hand - .03 - Math.abs(x)) / .07) * .8, 1) }
        if (reg === 0) { put(Math.max(0, 1 - (y - hemY) / .09), 2); put(Math.exp(-(((y - (sh.y - .09)) / .05) ** 2)) * Math.max(0, (Math.abs(x) - X.shoulder * .55) / (X.shoulder * .5)) * .9, 3) } }
      if (bots) { if (reg === 2) { put(Math.exp(-(((y - Y.knee) / .05) ** 2)) * .8, 4); put(Math.max(0, 1 - (y - Y.ankle - .02) / .12), 4) } else if (z > lz && y < Y.upperLeg + .04) put(Math.exp(-(((y - Y.upperLeg) / .035) ** 2)) * (Math.abs(x) < lx * 1.2 ? .45 : 0), 5) }
      fo[i * 2] = w; fo[i * 2 + 1] = t }
    // 테두리 고리 찾기 (같은 자리 정점은 하나로 보고, 삼각형 하나에만 속한 변 = 가장자리)
    // 같은 자리는 '원래 피부 위치'로 판단: 띄운 뒤 위치로 하면 발목이 붙은 체형에서 양쪽 바짓단 정점이 합쳐져 걸을 때 발목 사이에 띠가 생겼다
    const O = F.o || P, rep = new Int32Array(n).fill(-1), km = new Map(), key = i => Math.round(O[i * 3] * 1e3) + ',' + Math.round(O[i * 3 + 1] * 1e3) + ',' + Math.round(O[i * 3 + 2] * 1e3);
    for (const i of idx) if (rep[i] < 0) { const k = key(i); let r = km.get(k); if (r === undefined) { r = i; km.set(k, i) } rep[i] = r }
    const ec = new Map(), ek = (a, c) => a < c ? a * 1e6 + c : c * 1e6 + a;
    for (let t = 0; t < idx.length; t += 3) { const a = rep[idx[t]], c = rep[idx[t + 1]], d = rep[idx[t + 2]]; if (a === c || c === d || a === d) continue;
      for (const [p, q, r] of [[a, c, d], [c, d, a], [d, a, c]]) { const k = ek(p, q), e = ec.get(k); if (e) e.n++; else ec.set(k, { n: 1, p, q, r }) } }
    const adj = new Map(); for (const e of ec.values()) if (e.n === 1) for (const v of [e.p, e.q]) (adj.get(v) || adj.set(v, []).get(v)).push(e);
    const usedE = new Set(), raw = [];
    for (const [v0, es] of adj) for (const e0 of es) { if (usedE.has(e0)) continue; const L = [v0], R = []; let cur = v0, e = e0;
      while (e && !usedE.has(e)) { usedE.add(e); R.push(e.r); const nx = e.p === cur ? e.q : e.p; if (nx === v0) break; L.push(nx); cur = nx; e = (adj.get(cur) || []).find(z => !usedE.has(z)) }
      if (L.length < 6) continue;
      // 두 다리의 밑단 고리가 한 점에서 맞닿으면(8자) 하나로 이어져, 걸을 때 발목 사이에 띠가 늘어난다 → 다리별로 나눈다
      // (바지·양말·신발 공통: 상의 밑단처럼 몸을 한 바퀴 도는 고리가 아니면 다리별로 나눈다)
      if (!tops) { const bs = mesh && mesh.skeleton.bones, sideV = i => { if (!bs) return 0; let q = 0; for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (!w) continue; const g = this.side.get(this.up(bs[si.getComponent(i, c)])); if (g) q += w * g } return Math.abs(q) > .5 ? Math.sign(q) : 0 };
        const sd = L.map(i => P[i * 3 + 1] < Y.upperLeg ? (sideV(i) || Math.sign(P[i * 3])) : 0), nL = sd.filter(x => x > 0).length, nR = sd.filter(x => x < 0).length;
        if (nL >= 4 && nR >= 4) { for (const g of [1, -1]) { const k = L.map((_, j) => j).filter(j => sd[j] === g); raw.push({ v: k.map(j => L[j]), r: k.map(j => R[j % R.length]) }) } continue } }
      raw.push({ v: L, r: R }) }
    // 자르는 선(밑단 y0·목 y1·소매 x1)에 걸친 고리만 남기고, 선 위로 붙인 뒤 지그재그를 펴 준다
    const cut = bots && y0 > -1e3 && y0 < Y.upperLeg, loops = [], clampP = p => { if (y0 > -1e3) p[1] = Math.max(p[1], y0 + .0015); if (y1 < 1e3) p[1] = Math.min(p[1], this.topY(cl, p[0], p[2]) - .0015); if (x1 < 1e3 && Math.abs(p[0]) > x1 - .0015) p[0] = Math.sign(p[0]) * (x1 - .0015) };
    for (const L of raw) { const pts = L.v.map(i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]), T = { h: 0, n: 0, s: 0 }; let near = 0, len = 0;
      for (const p of pts) { if (y0 > -1e3 && p[1] < y0 + .03) { near++; T.h++ } else if (y1 < 1e3 && p[1] > this.topY(cl, p[0], p[2]) - .03) { near++; T.n++ } else if (x1 < 1e3 && Math.abs(p[0]) > x1 - .03) { near++; T.s++ } }
      for (let k = 0; k < pts.length; k++) { const a = pts[k], c = pts[(k + 1) % pts.length]; len += Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]) }
      const vn = def.vneck && pts.filter(p => p[2] > this.chestZ - .02 && Math.abs(p[0]) < .08).length > pts.length * .3;
      if (len < .1 || (near < pts.length * .55 && !vn)) continue; if (cut && T.h >= T.n && T.h >= T.s) continue;
      pts.forEach(clampP);
      for (let it = 0; it < 8; it++) { const q = pts.map((p, k) => { const a = pts[(k - 1 + pts.length) % pts.length], c = pts[(k + 1) % pts.length]; return [(a[0] + 2 * p[0] + c[0]) / 4, (a[1] + 2 * p[1] + c[1]) / 4, (a[2] + 2 * p[2] + c[2]) / 4] }); q.forEach(clampP); pts.splice(0, pts.length, ...q) }
      const typ = vn && near < pts.length * .55 ? 'v' : T.h >= T.n && T.h >= T.s ? 'h' : T.n >= T.s ? 'n' : 's';
      loops.push({ pts, v: L.v, r: L.r, typ }) }
    // 바짓단: 몸 삼각형 경계가 아니라 '밑단 높이의 평면'으로 셸을 잘라 생기는 단면을 테두리로 쓴다 (앞 발목처럼 삼각형이 큰 곳에서 바짓단이 끊기지 않게)
    if (cut) { const S = F.s || P, nd = new Map(), hy = y0 + .0015, node = (a, c) => { const k = ek(a, c); let q = nd.get(k); if (!q) { const ya = S[a * 3 + 1], yc = S[c * 3 + 1], t = (hy - ya) / (yc - ya), up = ya > yc ? a : c, dn = up === a ? c : a; nd.set(k, q = { p: [0, 1, 2].map(d => P[a * 3 + d] + (P[c * 3 + d] - P[a * 3 + d]) * t), v: up, r: dn, to: [], on: false }) } return q };
      for (let t = 0; t < idx.length; t += 3) { const q = [rep[idx[t]], rep[idx[t + 1]], rep[idx[t + 2]]], N = []; for (const [a, c] of [[q[0], q[1]], [q[1], q[2]], [q[2], q[0]]]) if (a !== c && (S[a * 3 + 1] > hy) !== (S[c * 3 + 1] > hy)) N.push(node(a, c)); if (N.length === 2 && N[0] !== N[1]) { N[0].to.push(N[1]); N[1].to.push(N[0]) } }
      for (const q0 of nd.values()) { if (q0.on) continue; const L = []; let q = q0; while (q && !q.on) { q.on = true; L.push(q); q = q.to.find(z => !z.on) } if (L.length < 6) continue; let pts = L.map(q => q.p.slice());
        for (let it = 0; it < 3; it++) pts = pts.map((p, k) => { const a = pts[(k - 1 + pts.length) % pts.length], c = pts[(k + 1) % pts.length]; return [(a[0] + 2 * p[0] + c[0]) / 4, p[1], (a[2] + 2 * p[2] + c[2]) / 4] });
        loops.push({ pts, v: L.map(q => q.v), r: L.map(q => q.r), typ: 'h' }) } }
    // 각 정점에서 가장 가까운 테두리까지 거리 (스티치 줄 위치)
    const lp = []; for (const L of loops) for (const p of L.pts) lp.push(p);
    if (lp.length) for (let i = 0; i < n; i++) { if (!F.used[i]) continue; const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; let best = 1; for (const p of lp) { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2; if (d < best) best = d } ed[i] = Math.sqrt(best) }
    return { cf, fo, ed, loops };
  }
  legC(y) { const [a, b, c] = this.legP, m = (p, q) => { const t = Math.min(1, Math.max(0, (p[0] - y) / (p[0] - q[0]))); return [p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t] }; return y > b[0] ? m(a, b) : m(b, c) }
  // 여유핏: 몸의 오목한 곳(허리·등골·가랑이)은 천이 건너가게 메우고, 밑단·소맷부리는 살짝 퍼지게, 바짓가랑이는 일자로
  ease(def, P, W) {
    const b = def.bones || [], tops = b.includes('torso'), bots = b.includes('hipsLow'), X = this.X, Y = this.Y, cz = this.spineZ, sh = this.shJ, lx = this.legX, lz = this.legZ;
    const clp = this.clip(def) || [-1e3, 1e3, 1e3];
    // 부위별 축: 0 몸통(세로) 1·2 팔(가로) 3·4 다리(세로)
    const part = new Int8Array(W).fill(-1), ax = (j, x, y, z) => { const r = part[j]; if (r === 0) return [0, cz, y]; if (r <= 2) return [...this.arm(x), Math.abs(x)]; return [(r === 3 ? 1 : -1) * lx, lz, y] };
    for (let j = 0; j < W; j++) { const x = P[j * 3], y = P[j * 3 + 1]; part[j] = tops ? (Math.abs(x) > X.shoulder * 1.05 ? (x > 0 ? 1 : 2) : 0) : bots ? (y < Y.upperLeg + .01 ? (x > 0 ? 3 : 4) : 0) : 0 }
    const polar = j => { const x = P[j * 3], y = P[j * 3 + 1], z = P[j * 3 + 2], r = part[j]; let a, rad, h, c1, c2;
      if (r === 0) { c1 = 0; c2 = cz; a = Math.atan2(x, z - cz); rad = Math.hypot(x, z - cz); h = y } else if (r <= 2) { [c1, c2] = this.arm(x); a = Math.atan2(z - c2, y - c1); rad = Math.hypot(y - c1, z - c2); h = Math.abs(x) } else { const C = this.legC(y); c1 = (r === 3 ? 1 : -1) * C[0]; c2 = C[1]; a = Math.atan2(x - c1, z - c2); rad = Math.hypot(x - c1, z - c2); h = y }
      return { a, rad, h, c1, c2 } };
    const setR = (j, q, nr) => { const k = nr / Math.max(q.rad, 1e-4), r = part[j]; if (r === 0 || r >= 3) { P[j * 3] = q.c1 + (P[j * 3] - q.c1) * k; P[j * 3 + 2] = q.c2 + (P[j * 3 + 2] - q.c2) * k } else { P[j * 3 + 1] = q.c1 + (P[j * 3 + 1] - q.c1) * k; P[j * 3 + 2] = q.c2 + (P[j * 3 + 2] - q.c2) * k } };
    const HB = .015, AB = 28;
    for (const pr of [0, 1, 2, 3, 4]) { const bins = new Map(), Q = [];
      for (let j = 0; j < W; j++) { if (part[j] !== pr) continue; const q = polar(j); Q.push([j, q]); const k = Math.floor(q.h / HB) * 100 + ((Math.floor((q.a + Math.PI) / (2 * Math.PI) * AB) % AB + AB) % AB); bins.set(k, Math.max(bins.get(k) || 0, q.rad)) }
      if (!Q.length) continue;
      const get = (hi, ai) => bins.get(hi * 100 + ((ai % AB) + AB) % AB);
      const dil = new Map(); for (const k of bins.keys()) { const hi = Math.floor(k / 100), ai = k - hi * 100; let m = 0; for (let dh = -1; dh <= 1; dh++) for (let da = -2; da <= 2; da++) { const v = get(hi + dh, ai + da); if (v > m) m = v } dil.set(k, m) }
      for (const [j, q] of Q) { const hi = Math.floor(q.h / HB), ai = ((Math.floor((q.a + Math.PI) / (2 * Math.PI) * AB) % AB) + AB) % AB; let m = 1e9; for (let dh = -1; dh <= 1; dh++) for (let da = -2; da <= 2; da++) { const v = dil.get(hi * 100 + (((ai + da) % AB) + AB) % AB + dh * 100); if (v !== undefined && v < m) m = v }
        let tr = m < 1e8 ? m * .985 : q.rad;
        // 밑단 퍼짐(상의 몸통), 소맷부리 퍼짐, 일자 바짓가랑이
        if (tops && pr === 0 && clp[0] > -1e3) tr += .013 * Math.max(0, 1 - (q.h - clp[0]) / .08) ** 2;
        if (tops && pr > 0 && clp[2] < 1e3) tr += (b.includes('lowerArm') ? .002 : .006) * Math.min(1, Math.max(0, 1 - (clp[2] - q.h) / .07)) ** 2;
        if (bots && pr >= 3 && q.h < Y.knee) { const s = Math.min(1, (Y.knee - q.h) / Math.max(.05, Y.knee - Y.ankle)); tr = Math.max(tr, q.rad + (def.kind === 10 ? .006 : .011) * s) }
        if (bots && pr === 0 && q.h < Y.upperLeg + .06) tr += .004;
        if (tops) { const x = Math.abs(P[j * 3]), y = P[j * 3 + 1], ax0 = X.shoulder * .75, ax1 = X.shoulder * 1.35; if (x > ax0 && x < ax1 && y > sh.y - .14) { const f = Math.min(1, Math.abs(x - X.shoulder * 1.05) / (X.shoulder * .3)); tr = q.rad + (tr - q.rad) * f * f } }
        // 어깨 윗면은 옆으로 부풀리면 천이 접혀 뒤집힌다(검은 틈으로 보였다) → 어깨 높이부터는 밀지 않는다
        if (tops && pr === 0) { const f = Math.min(1, Math.max(0, (P[j * 3 + 1] - sh.y + .02) / .035)); tr = q.rad + (tr - q.rad) * (1 - f * f * (3 - 2 * f)) }
        if (tr > q.rad) setR(j, q, tr) } }
    if (bots && def.fall) this.fall(def, P, W, part);
  }
  // 바지통이 떨어지는 선: 천은 무릎 뒤로 말려 들어가지 않고 엉덩이·허벅지에서 종아리까지 건너간다. 방향마다 세로 줄의 볼록선을 구해 fall만큼 당긴다(안쪽 솔기는 약하게)
  fall(def, P, W, part) {
    const Y = this.Y, NA = 32, dy = .012, y1 = Y.upperLeg, y0 = Y.ankle - .02, NB = Math.ceil((y1 - y0) / dy) + 1, TAU = Math.PI * 2;
    for (const pr of [3, 4]) { const sg = pr === 3 ? 1 : -1, R = new Float32Array(NA * NB), J = [];
      for (let j = 0; j < W; j++) { if (part[j] !== pr) continue; const y = P[j * 3 + 1], C = this.legC(y), x = P[j * 3] * sg - C[0], z = P[j * 3 + 2] - C[1], r = Math.hypot(x, z), a = ((Math.atan2(x, z) / TAU * NA) % NA + NA) % NA, h = (y - y0) / dy; J.push([j, x, z, r, a, h]); if (h < -.5 || h > NB - .5) continue; const k = Math.round(h) * NA + Math.round(a) % NA; if (r > R[k]) R[k] = r }
      // 빈 칸 메우기 → 가볍게 다듬기
      for (let it = 0; it < 40; it++) { let left = 0; const Q = R.slice(); for (let y = 0; y < NB; y++) for (let a = 0; a < NA; a++) { const i = y * NA + a; if (R[i]) continue; let q = 0, n = 0; for (const m of [y * NA + (a + 1) % NA, y * NA + (a + NA - 1) % NA, y ? i - NA : -1, y < NB - 1 ? i + NA : -1]) if (m >= 0 && R[m]) { q += R[m]; n++ } if (n) Q[i] = q / n; else left++ } R.set(Q); if (!left) break }
      let D = new Float32Array(NA * NB); const S = new Float32Array(NB);
      // 발목 아래가 다른 메시로 나뉜 모델: 먼저 만든 다리 쪽 값을 그대로 써야 이음새가 벌어지지 않는다
      let top = -1e3; for (const q of J) top = Math.max(top, q[5]); const F = this._fall ??= {}; if (!J.length) continue; if (top * dy + y0 < y1 - .15) { if (!F[pr]) continue; D = F[pr] } else {
      for (let a = 0; a < NA; a++) { const an = a / NA * TAU, dx = Math.sin(an), dz = Math.cos(an), st = []; for (let y = 0; y < NB; y++) { const C = this.legC(y0 + y * dy); S[y] = C[0] * dx + C[1] * dz + R[y * NA + a] }
        // 종아리에서 밑단으로는 거의 수직으로 떨어진다
        for (let y = NB - 2; y >= 0; y--) if (y0 + y * dy < Y.knee) S[y] = Math.max(S[y], S[y + 1] - dy * .1);
        for (let y = 0; y < NB; y++) { while (st.length > 1) { const p = st[st.length - 1], q = st[st.length - 2]; if ((S[p] - S[q]) * (y - q) <= (S[y] - S[q]) * (p - q)) st.pop(); else break } st.push(y) }
        const inn = Math.max(0, -dx), k = def.fall * (1 - .85 * inn * inn);
        for (let q = 0; q + 1 < st.length; q++) for (let y = st[q]; y < st[q + 1]; y++) { const e = S[st[q]] + (S[st[q + 1]] - S[st[q]]) * (y - st[q]) / (st[q + 1] - st[q]), C = this.legC(y0 + y * dy), s0 = C[0] * dx + C[1] * dz + R[y * NA + a]; D[y * NA + a] = Math.max(0, e - s0) * k } }
      for (let it = 0; it < 4; it++) { const Q = D.slice(); for (let y = 0; y < NB; y++) for (let a = 0; a < NA; a++) { const i = y * NA + a; D[i] = (2 * Q[i] + Q[y * NA + (a + 1) % NA] + Q[y * NA + (a + NA - 1) % NA] + Q[y ? i - NA : i] + Q[y < NB - 1 ? i + NA : i]) / 6 } }
      F[pr] = D }
      for (const [j, x, z, r, a, h] of J) { const hh = Math.max(0, Math.min(NB - 1.001, h)), y = Math.floor(hh), f = hh - y, b = Math.floor(a) % NA, c = (b + 1) % NA, g = a - Math.floor(a), d = (D[y * NA + b] * (1 - g) + D[y * NA + c] * g) * (1 - f) + (D[(y + 1) * NA + b] * (1 - g) + D[(y + 1) * NA + c] * g) * f, t = Math.min(1, Math.max(0, (y1 - P[j * 3 + 1]) / .09)), m = d * t * t * (3 - 2 * t) / Math.max(r, 1e-4); P[j * 3] += x * m * sg; P[j * 3 + 2] += z * m } }
  }
  // 구두골: 신발 앞코는 맨발을 그대로 부풀린 모양이라 발가락 골이 비쳤다 → 발볼 안쪽 한 점에서 방향별로 가장 바깥 거리를 재서, 골을 메운 둥근 앞코로 바꾼다
  last(P, W) { const out = [];
    for (const sg of [1, -1]) { const V = []; let zt = -1e9; for (let j = 0; j < W; j++) if (P[j * 3] * sg > 0 && P[j * 3 + 1] < this.Y.ankle) { V.push(j); zt = Math.max(zt, P[j * 3 + 2]) } if (V.length < 30) continue;
      let cx = 0, n = 0, y0 = 1e9, y1 = -1e9; for (const j of V) if (P[j * 3 + 2] > zt - .07) { cx += P[j * 3]; n++; y0 = Math.min(y0, P[j * 3 + 1]); y1 = Math.max(y1, P[j * 3 + 1]) } cx /= n; const cy = y0 + (y1 - y0) * .38, cz = zt - .062, NA = 40, NE = 20, R = new Float32Array(NA * NE);
      const dir = j => { const x = P[j * 3] - cx, y = P[j * 3 + 1] - cy, z = P[j * 3 + 2] - cz, r = Math.hypot(x, y, z) || 1e-5; return [(Math.atan2(x, z) / (Math.PI * 2) + .5) * NA, (Math.asin(y / r) / Math.PI + .5) * (NE - 1), r] }, near = V.filter(j => P[j * 3 + 2] > cz - .035);
      for (const j of near) { const [a, e, r] = dir(j), k = Math.round(e) * NA + Math.round(a) % NA; R[k] = Math.max(R[k], r) }
      const at = (F, e, a) => F[Math.min(NE - 1, Math.max(0, e)) * NA + ((a % NA) + NA) % NA]; let D = R.map((_, k) => { const e = Math.floor(k / NA), a = k % NA; let m = 0; for (let de = -1; de <= 1; de++) for (let da = -2; da <= 2; da++) m = Math.max(m, at(R, e + de, a + da)); return m });
      for (let t = 0; t < 3; t++) { const o = D; D = o.map((v, k) => { const e = Math.floor(k / NA), a = k % NA; let q = 0, w = 0; for (let de = -1; de <= 1; de++) for (let da = -1; da <= 1; da++) { const u = at(o, e + de, a + da); if (u) { q += u; w++ } } return w ? q / w : v }) }
      for (const j of near) { const [a, e, r] = dir(j), a0 = Math.floor(a), e0 = Math.floor(e), fa = a - a0, fe = e - e0, m = (at(D, e0, a0) * (1 - fa) + at(D, e0, a0 + 1) * fa) * (1 - fe) + (at(D, e0 + 1, a0) * (1 - fa) + at(D, e0 + 1, a0 + 1) * fa) * fe; let t = Math.min(1, Math.max(0, (P[j * 3 + 2] - cz + .03) / .04)); t = t * t * (3 - 2 * t); const k = 1 + (Math.max(r, m) / r - 1) * t;
        P[j * 3] = cx + (P[j * 3] - cx) * k; P[j * 3 + 1] = Math.max(y0, cy + (P[j * 3 + 1] - cy) * k); P[j * 3 + 2] = cz + (P[j * 3 + 2] - cz) * k; if (t > .05) { const x = P[j * 3] - cx, y = (P[j * 3 + 1] - cy) * 1.5, z = P[j * 3 + 2] - cz, l = Math.hypot(x, y, z) || 1; out.push([j, x / l, y / l, z / l, t]) } } }
    return out }
  // 테두리 천(두께), 그 밑의 접촉 그림자, 옷별 입체 장식(셔츠 깃·후드·끈)
  trims(def, grp, loops, mo, out, front = []) {
    const fx = def.fx, cw = new THREE.Color(def.c), lipMat = clothMat(def.rib > .012 ? '#' + cw.clone().multiplyScalar(.93).getHexString() : def.c, def.c2, 0, null, { ...mo, lip: 1 });
    lipMat.userData.u.fxA.value.set(0, 0, 0, def.kind === 1 || def.kind === 5 ? 1 : 0); lipMat.userData.u.fxB.value.set(fx.shade ? 1 : 0, 0, 0, 1);
    const lout = outlineMat(); lout.uniforms.th.value = .0012; lout.uniforms.col.value.copy(out.uniforms.col.value); lout.uniforms.vc.value.copy(out.uniforms.vc.value); if (mo.ah) lipMat.userData.u.ah.value.set(0, 0, 0, 0);
    const shm = shadowMat(), V = v3(), V2 = v3();
    const add = (mesh, inv, geo, mats) => { for (const m of mats) { const sm = new THREE.SkinnedMesh(geo, m); sm.bind(mesh.skeleton, mesh.bindMatrix); sm.frustumCulled = false; sm.renderOrder = m === shm ? 3 : 2; mesh.parent.add(sm); grp.userData.parts.push(sm) } };
    // 고리 하나를 따라 관(tube) 모양을 만든다. prof(k,s) → [N 방향, S 방향] 오프셋
    const tube = (L, SEG, prof, extra = {}) => { const { pts, v, F, si, sw, inv } = L, N = pts.length, closed = extra.open ? 0 : 1;
      const pos = [], wp = [], sk = [], swt = [], cf = [], al = [], idx = [];
      const frames = pts.map((p, k) => { const a = pts[(k - 1 + N) % N], c = pts[(k + 1) % N]; const T = V.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize().clone();
        const vi = v[k]; let Nn = V2.set(F.n[vi * 3], F.n[vi * 3 + 1], F.n[vi * 3 + 2]); Nn = Nn.clone().sub(T.clone().multiplyScalar(Nn.dot(T))).normalize();
        let S = T.clone().cross(Nn); const o = L.typ === 'h' ? [0, -1, 0] : L.typ === 'n' ? [0, 1, 0] : L.typ === 's' ? [Math.sign(p[0]), 0, 0] : null;
        if (o) { if (S.x * o[0] + S.y * o[1] + S.z * o[2] < 0) S.negate() } else { const r = L.r[k % L.r.length]; const ic = V.set(F.p[r * 3] - p[0], F.p[r * 3 + 1] - p[1], F.p[r * 3 + 2] - p[2]); if (S.dot(ic) > 0) S.negate() }
        if (extra.frame || L.fr) { const f = (extra.frame || L.fr)(p, k); if (f) { Nn = f[0]; S = f[1] } }
        return { p, Nn, S, vi } });
      let arc = 0;
      for (let k = 0; k < N; k++) { const f = frames[k]; if (k) { const q = pts[k - 1]; arc += Math.hypot(f.p[0] - q[0], f.p[1] - q[1], f.p[2] - q[2]) }
        for (let s = 0; s < SEG; s++) { const [dn, ds, a] = prof(k, s, f); const q = V.set(f.p[0], f.p[1], f.p[2]).addScaledVector(f.Nn, dn).addScaledVector(f.S, ds); if (extra.dy) q.y += extra.dy(k, s, f);
          wp.push(q.x, q.y, q.z); q.applyMatrix4(inv); pos.push(q.x, q.y, q.z);
          for (let c = 0; c < 4; c++) { sk.push(si.getComponent(f.vi, c)); swt.push(sw.getComponent(f.vi, c)) } cf.push(arc, s / SEG * .03, 9); al.push(a ?? 1) } }
      const ring = extra.strip ? SEG - 1 : SEG;
      for (let k = 0; k < (closed ? N : N - 1); k++) for (let s = 0; s < ring; s++) { const s2 = (s + 1) % SEG, a = k * SEG + s, c = k * SEG + s2, d = ((k + 1) % N) * SEG + s, e = ((k + 1) % N) * SEG + s2; idx.push(a, d, c, c, d, e) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('wpos', new THREE.Float32BufferAttribute(wp, 3));
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(sk, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(swt, 4)); g.setAttribute('cf', new THREE.Float32BufferAttribute(cf, 3)); g.setAttribute('al', new THREE.Float32BufferAttribute(al, 1));
      g.setIndex(idx); g.computeVertexNormals();
      // 감김 방향이 안쪽이면 뒤집기 (관의 바깥이 보이게)
      if (!extra.strip) { const nn = g.attributes.normal; const mk = Math.floor(N / 2) * SEG, P0 = V.set(0, 0, 0); for (let s = 0; s < SEG; s++) P0.set(P0.x + wp[(mk + s) * 3] / SEG, P0.y + wp[(mk + s) * 3 + 1] / SEG, P0.z + wp[(mk + s) * 3 + 2] / SEG); let fs = 0, fd = -1; for (let s = 0; s < SEG; s++) { const d = Math.hypot(wp[(mk + s) * 3] - P0.x, wp[(mk + s) * 3 + 1] - P0.y, wp[(mk + s) * 3 + 2] - P0.z); if (d > fd) { fd = d; fs = s } } P0.set(wp[(mk + fs) * 3] - P0.x, wp[(mk + fs) * 3 + 1] - P0.y, wp[(mk + fs) * 3 + 2] - P0.z); const n0 = V2.fromBufferAttribute(nn, mk + fs).transformDirection(new THREE.Matrix4().copy(inv).invert()); if (n0.dot(P0) < 0) { for (let t = 0; t < idx.length; t += 3) { const x = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = x } g.setIndex(idx); g.computeVertexNormals() } }
      return g };
    // V넥(셰이더로 비우는 곳)에 걸친 목 고리는 테두리 천·그림자를 만들지 않는다
    const inVc = p => mo.vc && p[2] > mo.vc.z && p[1] > mo.vc.x && (p[1] - mo.vc.x) * mo.vc.y - Math.abs(p[0]) > -.02;
    for (const L of loops) { if (def.thin && L.typ === 'h') continue; if (L.typ === 'n' && L.made && (def.kind === 1 || def.kind === 5)) continue; if (mo.vc && L.pts.filter(inVc).length > L.pts.length * .2) continue; const mesh = L.mesh, wd = L.typ === 'h' && def.band && def.bones.includes('hipsLow') && L.pts[0][1] > this.Y.hips - .05 ? def.band : (def.rib || .007), th = L.made ? (wd > .012 ? .0018 : .0009) : def.bones.includes('hipsLow') && L.typ === 'h' && L.pts[0][1] > this.Y.hips - .05 ? .002 : wd > .012 ? .0045 : .0035, shf = wd > .012 ? .7 : .45;
      if (fx.lip) { const SEG = 10; add(mesh, L.inv, tube(L, SEG, (k, s) => { const a = s / SEG * Math.PI * 2; return [th * (1 + Math.cos(a)) * .95 + .0006, wd * Math.sin(a) * .5 - wd * shf * .5 + wd * .25] }), [lipMat, lout]) }
      if (fx.cshadow && !(L.made && L.typ === 's' && def.bones.includes('lowerArm'))) { const o0 = fx.lip ? wd * (.5 - shf * .5 + .25) + .001 : .001, offN = (def.off || .015);
        const rows = [[o0, -.0008, .34], [o0 + .0035, -offN * .5, .16], [o0 + .008, -offN * .85, .05], [o0 + .013, -offN * .98, 0]];
        add(mesh, L.inv, tube(L, rows.length, (k, s) => [rows[s][1], rows[s][0], rows[s][2]], { strip: 1 }), [shm]) } }
    if (fx.build) {
      const neck = loops.filter(L => L.typ === 'n');
      // 셔츠 깃: 앞이 트인 깃. 목을 따라 선 밴드가 바깥으로 접혀 내려오고 앞에서 뾰족한 깃 끝이 된다. 정장은 안쪽 셔츠 깃 + 뒤·옆을 두르는 재킷 깃
      const cut = (L, f0) => { const cz = this.nk ? this.nk.z : this.spineZ, A = L.pts.map((p, k) => [Math.atan2(p[0], p[2] - cz), k]).filter(([a]) => Math.abs(a) > f0).map(([a, k]) => [(a + Math.PI * 2) % (Math.PI * 2), k]).sort((a, b) => a[0] - b[0]); return { ...L, pts: A.map(x => L.pts[x[1]]), v: A.map(x => L.v[x[1]]), r: A.map(x => L.r[x[1]]), ang: A.map(x => Math.min(x[0], Math.PI * 2 - x[0])) } };
      const upFr = L => { const cz = this.nk ? this.nk.z : this.spineZ; return p => { const o = new THREE.Vector3(p[0], 0, p[2] - cz).normalize(); return [o, new THREE.Vector3(0, 1, 0)] } };
      const shirtCol = (L, m, k0) => { const C = cut(L, .05); add(L.mesh, L.inv, tube(C, 9, (k, s) => { const a = C.ang[k], fr = Math.exp(-(((a - .36) / .3) ** 2)), h = .025 - .011 * Math.max(0, Math.cos(a)) ** 2, eo = .012 + .007 * fr, ey = -.003 - .027 * fr, e = Math.min(1, .35 + a * 2.2);
            const q = [[-.002, -.004], [-.005, h * .5], [-.0055, h - .002], [-.003, h + .002], [.002, h + .002], [.006, h - .004], [eo * .75, (h + ey) * .45], [eo, ey], [eo - .003, ey + .001]][s]; return [q[0] * k0, s > 5 ? q[1] * e + (1 - e) * h * .3 : q[1]] }, { open: 1, frame: upFr(L) }), [m, lout]) };
      if (def.kind === 1) for (const L of neck) shirtCol(L, mat2(lipMat), 1);
      if (def.kind === 5) for (const L of neck) { shirtCol(L, mat2(lipMat, def.paint ? def.paint.shirt : '#ffffff'), .8);
        const C = cut(L, .85); add(L.mesh, L.inv, tube(C, 8, (k, s) => { const a = C.ang[k], b = Math.min(1, Math.max(0, (a - .85) / .5)), h = .016 * b + .002, eo = .02, ey = -.012;
            return [[.004, -.004], [.003, h * .6], [.0035, h], [.007, h + .002], [.012, h - .003], [eo, (h + ey) * .4], [eo + .006, ey], [eo + .003, ey - .002]][s] }, { open: 1, frame: upFr(L) }), [mat2(lipMat), lout]) }
      // 후드: 목 뒤에 접혀 쌓인 모자 덩어리 + 앞 끈 두 줄
      if (def.kind === 2) for (const L of neck) { const back = L.pts.map((p, k) => [p, k]).filter(([p]) => p[2] < this.spineZ + .01);
        if (back.length > 6) { back.sort((a, c) => Math.atan2(a[0][0], -(a[0][2] - this.spineZ)) - Math.atan2(c[0][0], -(c[0][2] - this.spineZ)));
          const sub = { ...L, pts: back.map(x => x[0]), v: back.map(x => L.v[x[1]]), r: back.map(x => L.r[x[1] % L.r.length]), typ: 'n' }, M = sub.pts.length;
          add(L.mesh, L.inv, tube(sub, 12, (k, s) => { const a = s / 12 * Math.PI * 2, e = Math.sin(Math.PI * Math.min(1, Math.max(0, k / (M - 1)))) ** .7; return [(.024 * (1 + Math.cos(a)) + .004) * e, (.03 * Math.sin(a) - .006) * e] }, { open: 1 }), [mat2(lipMat), lout]) }
        for (const sx of [-1, 1]) { let bi = -1, bd = 1e9; L.pts.forEach((p, k) => { const d = Math.hypot(p[0] - sx * .035, p[2] - (this.chestZ + .2)); if (p[2] > this.spineZ && d < bd) { bd = d; bi = k } }); if (bi < 0) continue;
          const p0 = L.pts[bi], cord = []; for (let t = 0; t <= 8; t++) { const x = p0[0] + sx * .004 * t / 8, y = p0[1] - .008 - t * .017; let z = -1e9; for (let i = 0; i < front.length; i += 3) if (Math.abs(front[i] - x) < .014 && Math.abs(front[i + 1] - y) < .014 && front[i + 2] > z) z = front[i + 2]; cord.push([x, y, z > -1e8 ? z + .0035 : (cord.length ? cord[cord.length - 1][2] : p0[2])]) } for (let q = 0; q < 2; q++) for (let t = 1; t < 8; t++) cord[t][2] = Math.max(cord[t][2], (cord[t - 1][2] + cord[t + 1][2]) / 2);
          const CL = { ...L, pts: cord, v: cord.map(() => L.v[bi]), r: cord.map(() => L.r[bi % L.r.length]), typ: 'v' };
          add(L.mesh, L.inv, tube(CL, 6, (k, s) => { const a = s / 6 * Math.PI * 2, r = k === 8 ? .0045 : .0026; return [r * Math.cos(a), r * Math.sin(a)] }, { open: 1, frame: () => [new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)] }), [mat2(lipMat, '#f4efe6'), lout]) } }
    }
    function mat2(m, c) { const x = m.clone(); x.userData = m.userData; x.onBeforeCompile = m.onBeforeCompile; x.customProgramCacheKey = m.customProgramCacheKey; x.side = THREE.DoubleSide; if (c) x.color.set(c); return x }
  }
  waist(def, grp, mat, pts, wsk) {
    const H = this.vrm.humanoid, raw = n => H.getRawBoneNode(n), mesh = this.skins[0], bones = mesh.skeleton.bones;
    // 뼈 위치는 만들 때(휴식 자세) 재 둔 값을 쓴다: 허브의 SD 모드에서는 실제 뼈 높이가 달라진다
    const ys = this.Y.spine, yc = this.Y.chest ?? ys + .12;
    const ARC = 1.35, y0 = this.Y.hips + .01, y1 = Math.min(this.neckY - .13, yc + .06), NB = 8, SEG = 16, xw = Math.max(this.X.shoulder * .9, .16), cz = this.spineZ;
    if (!(y1 > y0 + .05)) return;
    let R = [];
    for (let b = 0; b <= NB; b++) { const y = y0 + (y1 - y0) * b / NB, h = (y1 - y0) / NB * .7; let xm = 0, zf = -1e3, zb = 1e3, n = 0;
      for (let i = 0; i < pts.length; i += 3) { if (Math.abs(pts[i + 1] - y) > h || Math.abs(pts[i]) > xw) continue; xm = Math.max(xm, Math.abs(pts[i])); zf = Math.max(zf, pts[i + 2]); zb = Math.min(zb, pts[i + 2]); n++ }
      R.push(n > 8 && xm > .04 ? { xm, zf, zb } : null) }
    for (let pass = 0; pass < NB; pass++) R = R.map((r, b) => r || R[b - 1] || R[b + 1] || null);
    if (R.some(r => !r)) return;
    const bi = n => { let b = raw(n), k = -1; while (b && (k = bones.indexOf(b)) < 0) b = b.parent; return Math.max(0, k) };
    const iH = bi('hips'), iS = bi('spine'), iC = raw('chest') ? bi('chest') : iS;
    const inv = new THREE.Matrix4().copy(mesh.matrixWorld).invert(), N = (NB + 1) * (SEG + 1);
    const pos = new Float32Array(N * 3), wpos = new Float32Array(N * 3), sk = new Float32Array(N * 4), sw = new Float32Array(N * 4), P = v3();
    for (let b = 0; b <= NB; b++) { const y = y0 + (y1 - y0) * b / NB, r = R[b], rx = r.xm * .95 - .004, df = Math.max(r.zf - cz, rx * .68) * .93 - .005, db = Math.max(cz - r.zb, rx * .45) * .84 - .01; // 뒤쪽은 더 안으로 (등·엉덩이 위로 비치지 않게)
      let a0, a1, t; if (y < ys) { a0 = iH; a1 = iS; t = (y - this.Y.hips) / Math.max(.01, ys - this.Y.hips) } else { a0 = iS; a1 = iC; t = (y - ys) / Math.max(.01, yc - ys) } t = Math.min(1, Math.max(0, t));
      for (let j = 0; j <= SEG; j++) { const a = (j / SEG * 2 - 1) * ARC, c = Math.cos(a), k = b * (SEG + 1) + j; // 앞쪽 반원만: 구멍은 앞에서만 보이고, 뒤쪽 받침은 걸을 때 등 위로 비쳤다
        // 타원이 셸 밖으로 나가지 않게: 같은 높이·방향의 셸 점 중 가장 안쪽보다 6mm 안으로 (허리 뒤 오목한 곳에서 받침 천이 비치던 문제)
        let rr = Math.hypot(Math.sin(a) * rx, c * (c > 0 ? df : db)); const hb = (y1 - y0) / NB * .6, da = Math.PI * 2 / SEG * 1.2; let rm = 1e9;
        for (let i = 0; i < pts.length; i += 3) { if (Math.abs(pts[i + 1] - y) > hb) continue; const pa = Math.atan2(pts[i], pts[i + 2] - cz); let d = Math.abs(pa - a); d = Math.min(d, Math.PI * 2 - d); if (d > da) continue; const pr = Math.hypot(pts[i], pts[i + 2] - cz); if (pr < rm) rm = pr }
        const sc = rm < 1e8 && rm - .006 < rr ? Math.max(.2, (rm - .006) / rr) : 1;
        P.set(Math.sin(a) * rx * sc, y, cz + c * (c > 0 ? df : db) * sc); wpos.set([P.x, P.y, P.z], k * 3); P.applyMatrix4(inv); pos.set([P.x, P.y, P.z], k * 3);
        // 가장 가까운 셸 정점의 뼈 가중치를 그대로 (골반·척추가 비틀리거나 숙여져도 셸 안쪽에 붙어 있게)
        let bi = -1, bd = 1e9; if (wsk) for (let i = 0; i < pts.length; i += 3) { const d = (pts[i] - wpos[k * 3]) ** 2 + (pts[i + 1] - wpos[k * 3 + 1]) ** 2 + (pts[i + 2] - wpos[k * 3 + 2]) ** 2; if (d < bd) { bd = d; bi = i / 3 } }
        const nw = bi >= 0 ? wsk[bi].map(([bn, w]) => [bones.indexOf(bn), w]) : null;
        if (nw && nw.every(([ix, w]) => ix >= 0 || w === 0)) { sk.set(nw.map(([ix]) => Math.max(0, ix)), k * 4); sw.set(nw.map(([, w]) => w), k * 4) } else { sk.set([a0, a1, 0, 0], k * 4); sw.set([1 - t, t, 0, 0], k * 4) } } }
    const idx = []; for (let b = 0; b < NB; b++) for (let j = 0; j < SEG; j++) { const p = b * (SEG + 1) + j, q = p + SEG + 1; idx.push(p, p + 1, q, p + 1, q + 1, q) } // 바깥을 향하게 감기
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('wpos', new THREE.BufferAttribute(wpos, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(sk, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(idx); g.computeVertexNormals(); if (def.fab) g.setAttribute('cf', new THREE.BufferAttribute(this.cfW(def, wpos, N), 3));
    const wm = def.fab ? clothMat(def.c, def.c2, def.pat, null, { ...this._mo, fx: { ...def.fx, inner: 0 } }) : mat.clone(); if (def.fab) { wm.userData.u.hm = mat.userData.u.hm; wm.userData.u.hn = mat.userData.u.hn } else { wm.userData = mat.userData; wm.onBeforeCompile = mat.onBeforeCompile; wm.customProgramCacheKey = mat.customProgramCacheKey } wm.side = THREE.FrontSide; wm.polygonOffset = true; wm.polygonOffsetFactor = 3; wm.polygonOffsetUnits = 4;
    const sm = new THREE.SkinnedMesh(g, wm); sm.bind(mesh.skeleton, mesh.bindMatrix); sm.frustumCulled = false; sm.renderOrder = 1; mesh.parent.add(sm); grp.userData.parts.push(sm);
  }
  skirt(def, dresserAnchor) {
    // 플레어 스커트: 엉덩이 뼈에 붙는 원뿔 (다리가 움직여도 자연스럽게 보이도록 길이를 무릎 위로)
    const H = this.vrm.humanoid, hips = H.getRawBoneNode('hips'), K = skirtGeo(this);
    const m = clothMat(def.c, def.c2, def.pat, null, { fx: { ...FX }, fab: 7, kind: 0, geo: new THREE.Vector4(this.spineZ, 9, 0, this.legX), geo2: new THREE.Vector4(), cfp: new THREE.Vector4(this.spineZ, 9, 0, this.legX), cfq: new THREE.Vector4(this.legZ, this.Y.knee, 0, 1) }); m.side = THREE.DoubleSide;
    const o = new THREE.Mesh(K.o, new THREE.MeshBasicMaterial({ color: new THREE.Color(def.c).multiplyScalar(.4).lerp(new THREE.Color('#2a1d24'), .35), side: THREE.BackSide })), a = new THREE.Group(); a.add(new THREE.Mesh(K.g, m), o); a.updateMatrix();
    a.matrix.premultiply(this.hipsInv); a.matrix.decompose(a.position, a.quaternion, a.scale); hips.add(a);
    a.traverse(x => x.frustumCulled = false); a.userData.mat = m; a.userData.parts = [a]; return a;
  }
  set(slot, id, c, c2, pat) {
    const cur = this.on[slot]; if (cur) { cur.obj.userData.parts.forEach(p => p.removeFromParent()); this.on[slot] = null }
    this.applyHide();
    if (!id) { this.updateBody(); this.tuck(); return } const def0 = WEAR[slot].items[id]; if (!def0) return;
    const def = { ...def0, fillRe: WEAR[slot].fillRe, c: c || def0.c, c2: c2 || def0.c2, pat: pat ?? def0.pat };
    let obj;
    if (def.layers) { obj = new THREE.Group(); obj.userData.parts = []; obj.userData.mats = [];
      for (const L of def.layers) { const ld = { ...def, ...L, layers: null, c: L.fixed ? L.c : def.c, pat: L.fixed ? 0 : def.pat }; const o = this.build(ld); obj.userData.parts.push(...o.userData.parts); obj.userData.mats.push({ mat: o.userData.mat, extra: o.userData.extra || [], main: !L.fixed }) } }
    else { obj = def.skirt ? this.skirt(def) : this.build(def); obj.userData.mats = [{ mat: obj.userData.mat, extra: obj.userData.extra || [], main: true }] }
    const hook = o => { if (o.isMesh && o.material.userData.u) o.onBeforeRender = lodHook }; (obj.userData.parts || []).forEach(hook); obj.traverse(hook);
    this.on[slot] = { id, c: def.c, c2: def.c2, pat: def.pat, obj }; this.applyHide(); this.updateBody(); this.tuck();
  }
  // 겹쳐 입은 하의에서 가려지는 곳은 그리지 않는다.
  // 위: 상의가 덮는 허리춤·벨트 (밑단에서 1.4cm까지만 남김) / 아래: 부츠를 신으면 바짓단을 부츠 안으로 넣는다
  tuck() {
    const T = this.on.top, B = this.on.bottom, S = this.on.shoes; if (!B) return;
    const hi = T ? (this.clip(WEAR.top.items[T.id]) || [-1e3])[0] + (B.id === 'skirt' ? .003 : .014) : 1e3, lo = S && S.id === 'boots' && B.id !== 'skirt' ? this.clip(WEAR.shoes.items.boots)[1] - .003 : -1e3, parts = new Set(); B.obj.traverse(o => parts.add(o)); for (const p of B.obj.userData.parts) p.traverse(o => parts.add(o));
    // 상의 밑단에 덮인 바지 허리는 8mm 안으로 눌러 넣는다: 키가 크거나 골반이 넓은 체형에서 바지 조각이 셔츠 밑단 위로 비져 나왔다
    const hem = T && B.id !== 'skirt' ? hi - .014 : 1e3, seen = new Set();
    for (const o of parts) { const g = o.geometry, w = g && g.attributes.wpos, ps = g && g.attributes.position, nr = g && g.attributes.normal; if (!w || !nr || seen.has(g)) continue; seen.add(g); const p0 = g.userData.p0 ??= ps.array.slice(); if (g.userData.tk === hem) continue; g.userData.tk = hem; ps.array.set(p0);
      if (hem < 1e3) for (let i = 0; i < w.count; i++) { const t = Math.min(1, Math.max(0, (w.getY(i) - hem + .012) / .024)); if (!t) continue; const k = .008 * t * t * (3 - 2 * t) / (Math.hypot(nr.getX(i), nr.getY(i), nr.getZ(i)) || 1); ps.setXYZ(i, p0[i * 3] - nr.getX(i) * k, p0[i * 3 + 1] - nr.getY(i) * k, p0[i * 3 + 2] - nr.getZ(i) * k) } ps.needsUpdate = true }
    for (const o of parts) { const g = o.geometry; if (!g || !g.attributes.wpos) continue; const m = o.material, hm = m.uniforms && m.uniforms.hm || m.userData.u && m.userData.u.hm, w = g.attributes.wpos; if (o.userData.y0 === undefined) { let a = 1e9, b = -1e9; for (let i = 0; i < w.count; i++) { a = Math.min(a, w.getY(i)); b = Math.max(b, w.getY(i)) } o.userData.y0 = a; o.userData.y1 = b }
      o.visible = o.userData.y0 < hi && o.userData.y1 > lo; if (!hm) continue; if (hm.v0 === undefined) hm.v0 = hm.value.clone(); if (hm.v0.w > .5) hm.value.copy(hm.v0); else hm.value.set(-1e3, 1e3, 1e3, 0); if (T || lo > -1e3) { hm.value.x = Math.max(hm.value.x, lo); hm.value.y = Math.min(hm.value.y, hi); hm.value.w = 1 } }
  }
  applyHide() {
    const hide = Object.keys(this.on).filter(k => this.on[k] && WEAR[k].hide).map(k => WEAR[k].hide);
    // 스커트는 원래 하의를 숨기지 않으면 겹치므로 숨김. 단, 상의를 숨겨도 몸 피부 메시는 그대로 둔다.
    this.vrm.scene.traverse(o => {
      if (!o.isMesh || !o.geometry || o.name === 'wear') return;
      const ms = [].concat(o.material); if (ms.length < 2 && !/Tops|Bottoms|Shoes/i.test(ms[0] && ms[0].name)) return;
      // 그룹(재질) 단위로 숨기기: 숨길 재질을 투명으로
      ms.forEach(m => { if (!/Tops|Bottoms|Shoes/i.test(m.name)) return; const h = hide.some(r => r.test(m.name)); if (m.userData.vis0 === undefined) m.userData.vis0 = m.visible; m.visible = h ? false : m.userData.vis0 });
    });
  }
  color(slot, c, c2, pat) { const cur = this.on[slot]; if (!cur) return; if (c) cur.c = c; if (c2) cur.c2 = c2; if (pat !== undefined) cur.pat = pat;
    for (const L of cur.obj.userData.mats) { if (!L.main) continue; const m = L.mat; if (c) { m.color.set(c); L.extra.forEach(e => e.color.set(c)) } if (c2) m.userData.u.c2.value.set(c2); if (pat !== undefined) m.userData.u.pat.value = pat } }
  state() { const s = {}; for (const k in this.on) if (this.on[k]) { const o = this.on[k]; s[k] = [o.id, o.c, o.c2, o.pat] } return s }
}

/* ---------- 원래 옷·머리·눈 다시 칠하기 (그림의 밝기는 살리고 색만 바꿈) ---------- */
export const RECOLOR = [
  { k: 'Tops', n: '원래 상의' }, { k: 'Bottoms', n: '원래 하의' }, { k: 'Shoes', n: '원래 신발' }, { k: 'HAIR', n: '머리' }, { k: 'EyeIris', n: '눈동자' }];
export class Painter {
  constructor(root) {
    this.mats = {}; const seen = new Set();
    root.traverse(o => { if (!o.isMesh) return; [].concat(o.material).forEach(m => { if (!m || seen.has(m) || !m.map) return; seen.add(m); for (const r of RECOLOR) if (new RegExp(r.k).test(m.name)) (this.mats[r.k] ||= []).push({ m, map0: m.map, sh0: m.shadeMultiplyTexture, c0: m.color.clone(), s0: m.shadeColorFactor && m.shadeColorFactor.clone() }) }) });
    this.skin = []; root.traverse(o => { if (!o.isMesh) return; [].concat(o.material).forEach(m => { if (m && /SKIN/i.test(m.name) && !this.skin.find(s => s.m === m)) this.skin.push({ m, c0: m.color.clone(), s0: m.shadeColorFactor && m.shadeColorFactor.clone() }) }) });
    this.cache = new Map();
  }
  has(k) { return !!this.mats[k] }
  paint(k, hex) {
    for (const e of this.mats[k] || []) {
      const { m, map0 } = e;
      if (!hex) { m.map = map0; if ('shadeMultiplyTexture' in m) m.shadeMultiplyTexture = e.sh0; m.needsUpdate = true; continue }
      const key = map0.uuid + hex; let t = this.cache.get(key);
      if (!t) {
        const img = map0.image, w = img.width, h = img.height, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, w, h), a = d.data, col = new THREE.Color(hex), L = .2126 * col.r + .7152 * col.g + .0722 * col.b;
        // 원래 밝기(명암)를 0~1로 펴서 새 색에 곱하기. 어두운 옷도 새 색이 보이도록 밝기를 끌어올림.
        let mx = 0; for (let i = 0; i < a.length; i += 4) if (a[i + 3] > 10) mx = Math.max(mx, .2126 * a[i] + .7152 * a[i + 1] + .0722 * a[i + 2]);
        mx = Math.max(mx, 1);
        for (let i = 0; i < a.length; i += 4) { const l = (.2126 * a[i] + .7152 * a[i + 1] + .0722 * a[i + 2]) / mx, s = .45 + .65 * Math.pow(l, .8); a[i] = Math.min(255, col.r * 255 * s); a[i + 1] = Math.min(255, col.g * 255 * s); a[i + 2] = Math.min(255, col.b * 255 * s) }
        g.putImageData(d, 0, 0); t = new THREE.CanvasTexture(c); t.flipY = map0.flipY; t.colorSpace = map0.colorSpace; t.wrapS = map0.wrapS; t.wrapT = map0.wrapT; this.cache.set(key, t);
      }
      m.map = t; if ('shadeMultiplyTexture' in m) m.shadeMultiplyTexture = t; m.needsUpdate = true;
    }
  }
  skinTone(hex) { for (const s of this.skin) { if (!hex) { s.m.color.copy(s.c0); if (s.s0) s.m.shadeColorFactor.copy(s.s0); continue } const c = new THREE.Color(hex); s.m.color.copy(c); if (s.s0) s.m.shadeColorFactor.copy(s.s0).multiply(c) } }
}
