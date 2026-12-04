// How-to animations: one flat 2D character, drawn in code and posed by keyframes, for every exercise.
// No image or video files: the same figure shows in the demo, the exercise list and the placement guide.
//
// Pose: hip centre x,y; t = torso lean in degrees (+ leans towards +x); arms a/b = [upper, forearm] angles
// relative to the torso (0 = hanging down, 90 = pointing to +x, 180 = overhead); feet fa/fb = ankle positions,
// the knees are solved from them (two-bone IK) so planted feet stay planted.
// Front view: a = viewer's left limbs, b = right. Side view (facing +x): a = far limbs, b = near limbs.

const C={skin:"#c68a5e",skin2:"#a6704a",shirt:"#0a8f5a",shirt2:"#08784b",pants:"#2f3b5c",pants2:"#232d47",
 shoe:"#f3efe6",shoe2:"#d6cfc2",hair:"#5f6368",chair:"#7a5232"};
const THIGH=40,SHIN=40,UP=29,FORE=27,TORSO=50,FLOOR=184;
const rad=d=>d*Math.PI/180,dir=a=>[Math.sin(rad(a)),Math.cos(rad(a))];
const add=(p,v,k=1)=>[p[0]+v[0]*k,p[1]+v[1]*k],f=n=>n.toFixed(1),pt=p=>f(p[0])+" "+f(p[1]);

// Knee from hip and ankle; `fwd` picks the side the knee bends to (+1 = towards +x).
function knee(h,a,fwd){
 let dx=a[0]-h[0],dy=a[1]-h[1],d=Math.hypot(dx,dy);const max=THIGH+SHIN-.5;
 if(d>max){dx*=max/d;dy*=max/d;d=max}
 const al=Math.acos(Math.min(1,d/(2*THIGH))),b=Math.atan2(dy,dx);
 const k1=[h[0]+THIGH*Math.cos(b+al),h[1]+THIGH*Math.sin(b+al)],k2=[h[0]+THIGH*Math.cos(b-al),h[1]+THIGH*Math.sin(b-al)];
 return[(k1[0]-k2[0])*fwd>0?k1:k2,[h[0]+dx,h[1]+dy]];
}

// One frame as SVG markup.
function frame(p,side,props=""){
 const H=[p.x,p.y],up=[Math.sin(rad(p.t)),-Math.cos(rad(p.t))],rt=[Math.cos(rad(p.t)),Math.sin(rad(p.t))];
 const S=add(H,up,TORSO),hd=add(S,up,19);
 const sh=side?[add(S,[-2,0]),S]:[add(S,rt,-15),add(S,rt,15)];
 const hp=side?[add(H,[-2,0]),H]:[add(H,rt,-8),add(H,rt,8)];
 const line=(a,b,c,w)=>`<path d="M${pt(a)}L${pt(b)}" stroke="${c}" stroke-width="${w}"/>`;
 const arm=(i,[u,l])=>{const s=sh[i],far=side&&!i,e=add(s,dir(u-p.t),UP),w=add(e,dir(l-p.t),FORE);
  return line(s,e,far?C.shirt2:C.shirt,11)+line(e,w,far?C.skin2:C.skin,9)+`<circle cx="${f(w[0])}" cy="${f(w[1])}" r="5" fill="${far?C.skin2:C.skin}"/>`};
 // Front view: a knee bends towards the viewer, so the leg reads straight (knee halfway down).
 const leg=(i,ft)=>{const h=hp[i],far=side&&!i,[k0,a]=knee(h,ft,1),k=side?k0:[(h[0]+a[0])/2,(h[1]+a[1])/2],toe=side?[13,0]:[i?7:-7,0];
  return `<path d="M${pt(h)}L${pt(k)}L${pt(a)}" stroke="${far?C.pants2:C.pants}" stroke-width="13"/>`+line(add(a,[side?-3:0,2]),add(a,toe,1).map((v,j)=>j?v+2:v),far?C.shoe2:C.shoe,8)};
 const torso=line(add(H,up,3),S,C.shirt,side?26:32)+(side?`<circle cx="${f(H[0])}" cy="${f(H[1])}" r="9" fill="${C.pants}"/>`:line(hp[0],hp[1],C.pants,16));
 const neck=line(S,add(S,up,10),C.skin,9);
 const head=side
  ?`<circle cx="${f(hd[0]-3)}" cy="${f(hd[1]-2)}" r="13.5" fill="${C.hair}"/><circle cx="${f(hd[0]+1.5)}" cy="${f(hd[1]+1.5)}" r="12" fill="${C.skin}"/><circle cx="${f(hd[0]+7)}" cy="${f(hd[1])}" r="1.8" fill="#222"/>`
  :`<circle cx="${f(hd[0])}" cy="${f(hd[1]-2.5)}" r="13.5" fill="${C.hair}"/><circle cx="${f(hd[0])}" cy="${f(hd[1]+1.5)}" r="12" fill="${C.skin}"/><circle cx="${f(hd[0]-4.5)}" cy="${f(hd[1]+1)}" r="1.8" fill="#222"/><circle cx="${f(hd[0]+4.5)}" cy="${f(hd[1]+1)}" r="1.8" fill="#222"/><path d="M${f(hd[0]-3.5)} ${f(hd[1]+6)}q3.5 3 7 0" stroke="#7a3e2a" stroke-width="1.6"/>`;
 const shadow=`<ellipse cx="${f((p.fa[0]+p.fb[0])/2)}" cy="${FLOOR+3}" rx="${f(26+Math.abs(p.fa[0]-p.fb[0])/2)}" ry="5" fill="#000" opacity=".08"/>`;
 // Back to front: far limbs, torso, near limbs (side); legs, torso, head, arms (front).
 return shadow+props+(side
  ?leg(0,p.fa)+arm(0,p.a)+torso+neck+head+leg(1,p.fb)+arm(1,p.b)
  :leg(0,p.fa)+leg(1,p.fb)+torso+neck+head+arm(0,p.a)+arm(1,p.b));
}

// ---------- the moves ----------
const SIDE={x:100,y:104,t:0,a:[6,10],b:[-6,-2],fa:[104,181],fb:[98,181]};
const FRONT={x:100,y:104,t:0,a:[-12,-6],b:[12,6],fa:[90,181],fb:[110,181]};
const P=(base,o)=>({...base,...o});
const CHAIR=`<path d="M55 96L59 149M57 149H99M60 150V184M96 150V184" stroke="${C.chair}" stroke-width="6" fill="none"/>`;
// keys: [seconds to the next key, pose]; the loop goes back to the first key. icon: key used for still pictures.
const MOVES={
 march:{side:1,icon:1,keys:[[.45,SIDE],[.45,P(SIDE,{fb:[120,143],a:[45,100],b:[-35,-15]})],[.45,SIDE],[.45,P(SIDE,{fa:[120,143],b:[45,100],a:[-35,-15]})]]},
 raise:{icon:2,keys:[[.5,FRONT],[1,FRONT],[.5,P(FRONT,{a:[-172,-178],b:[172,178]})],[1,P(FRONT,{a:[-172,-178],b:[172,178]})]]},
 squat:{side:1,icon:0,props:CHAIR,keys:(()=>{const sit={x:80,y:140,t:12,a:[100,100],b:[102,102],fa:[116,181],fb:[120,181]},
  mid={x:96,y:124,t:38,a:[126,126],b:[128,128],fa:sit.fa,fb:sit.fb},st={x:111,y:106,t:0,a:[88,88],b:[90,90],fa:sit.fa,fb:sit.fb};
  return[[.6,sit],[.55,mid],[.6,st],[.6,st],[.7,mid],[.5,sit]]})()},
 punch:{side:1,icon:1,keys:(()=>{const g={x:100,y:107,t:4,a:[30,165],b:[22,160],fa:[88,181],fb:[114,181]};
  return[[.3,g],[.35,P(g,{b:[90,90]})],[.3,g],[.35,P(g,{a:[90,90]})]]})()},
 step:{icon:1,keys:(()=>{const t={...FRONT,fa:[92,181],fb:[108,181]},arms={a:[-42,-30],b:[42,30]};
  return[[.45,t],[.45,P(t,{x:114,y:108,fb:[140,181],...arms})],[.45,t],[.45,P(t,{x:86,y:108,fa:[60,181],...arms})]]})()},
 jacks:{icon:1,keys:(()=>{const t={...FRONT,fa:[92,181],fb:[108,181]},up={a:[-165,-172],b:[165,172]};
  return[[.5,t],[.5,P(t,{x:114,y:108,fb:[140,181],...up})],[.5,t],[.5,P(t,{x:86,y:108,fa:[60,181],...up})]]})()},
 bend:{icon:1,keys:(()=>{const b={...FRONT,y:106,fa:[82,181],fb:[118,181]},L={a:[-38,42],b:[172,182]},R={b:[38,-42],a:[-172,-182]};
  return[[1,P(b,L)],[.5,P(b,{...L,t:-24})],[1,P(b,{...L,t:-24})],[.6,P(b,L)],[1,P(b,R)],[.5,P(b,{...R,t:24})],[1,P(b,{...R,t:24})],[.6,P(b,R)]]})()},
 hinge:{side:1,icon:1,keys:(()=>{const s={...SIDE,a:[-40,40],b:[-44,36]},d={...s,x:86,y:110,t:58};
  return[[1.1,s],[.45,d],[1.1,d],[.45,s]]})()}
};

const ease=u=>.5-.5*Math.cos(Math.PI*u);
const mix=(a,b,u)=>Array.isArray(a)?a.map((v,i)=>mix(v,b[i],u)):typeof a=="number"?a+(b-a)*u:a;
function poseAt(m,s){
 const total=m.keys.reduce((a,k)=>a+k[0],0);let t=s%total;
 for(let i=0;i<m.keys.length;i++){const[d,p]=m.keys[i];if(t<d||i==m.keys.length-1){const q=m.keys[(i+1)%m.keys.length][1],u=ease(Math.min(1,t/d));
  return Object.fromEntries(Object.keys(p).map(k=>[k,mix(p[k],q[k],u)]))}t-=d}
}
const svg=(inner,cls="")=>`<svg class="${cls}" viewBox="12 -8 176 200" fill="none" stroke="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

// Still picture of a move (exercise list, today card, placement guide).
export const still=(id,cls="")=>{const m=MOVES[id];return m?svg(frame(m.keys[m.icon][1],m.side,m.props),cls):""};

// Looping animation in `box`; stops by itself once the box leaves the page.
export function play(box,id){
 const m=MOVES[id];if(!m)return;box.innerHTML=svg("","anim");const el=box.firstChild,t0=performance.now();
 const tick=now=>{if(!el.isConnected)return;el.innerHTML=frame(poseAt(m,(now-t0)/1000),m.side,m.props);requestAnimationFrame(tick)};
 requestAnimationFrame(tick);
}
export const MOVE_IDS=Object.keys(MOVES);
// One moment of a move as a picture (frame strips for checking poses).
export const at=(id,s)=>{const m=MOVES[id];return svg(frame(poseAt(m,s),m.side,m.props))};
export const length=id=>MOVES[id].keys.reduce((a,k)=>a+k[0],0);
