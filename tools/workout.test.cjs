// Run with node --test. Exercise the app's actual inline module without a camera or network.
const {test} = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync, existsSync} = require("node:fs");
const {join} = require("node:path");
const vm = require("node:vm");

const root = join(__dirname,"..");
const moduleBody = readFileSync(join(root,"index.html"),"utf8")
  .split('<script type="module">')[1].split("</script>")[0]
  .replace(/^import .*$/gm,"").split("\nhome();")[0];

function app(saved) {
  const noop = () => {};
  const element = {style:{}, classList:{toggle:noop,add:noop,remove:noop}, getContext:noop,
    setAttribute:noop, pause:noop, load:noop, removeAttribute:noop};
  let time = 5000;
  const context = vm.createContext({
    window:{}, navigator:{}, location:{search:""}, URLSearchParams,
    document:{getElementById:()=>element,addEventListener:noop},
    localStorage:{getItem:()=>JSON.stringify(saved),setItem:noop},
    performance:{now:()=>time+=100}, clearInterval, clearTimeout, setTimeout:noop,
    stop:noop, scrollTo:noop
  });
  return vm.runInContext(moduleBody + `
    S.sound="off";draw=()=>{};
    const begin=id=>{
      W={ids:[id],i:0,cd:0,t0:Date.now(),pauseMs:0,done:[]};
      run=mkRun(id);run.live=true;return run;
    };
    const frames=(lm,n=10)=>{while(n-->0)step(lm)};
    ;({S,EX,EXM,T,routines,plan,begin,frames,finish,workout:()=>W})
  `,context);
}

function pose(arms="down",wide=false) {
  const lm=Array.from({length:33},()=>({x:.5,y:.5}));
  for(const i of [0,1]){
    const k=i?1:-1,x=.5+.1*k;
    lm[11+i]={x,y:.3};lm[23+i]={x,y:.55};
    lm[25+i]={x,y:.74};lm[27+i]={x:wide?.5+.25*k:x,y:.92};
    const dx=arms==="side"||arms==="bent"?k*.13:0;
    const dy=arms==="up"?-.12:dx?0:.13;
    lm[13+i]={x:x+dx,y:.3+dy};
    lm[15+i]=arms==="bent"?{x:x+dx,y:.18}:{x:x+dx*2,y:.3+dy*2};
  }
  return lm;
}

test("routines have unique playable moves, bilingual cues and local demos",()=>{
  const {EX,EXM,T,routines}=app();
  assert.equal(EX.length,19);
  assert.equal(routines.length,10);
  assert.equal(EXM.wallpush.old,1);
  for(const r of routines){
    assert.equal(r.ids.length,new Set(r.ids).size);
    assert.ok(r.en&&r.hi&&r.ids.every(id=>EX.includes(EXM[id])));
  }
  for(const e of EX){
    for(const lang of ["en","hi"])assert.ok(e[lang]&&e.tip[lang]&&T[lang].cue[e.endCue]&&T[lang].view[e.view]);
    for(const ext of ["jpg","mp4"])assert.ok(existsSync(join(root,"demo",e.id+"."+ext)));
  }
});

test("migration keeps custom order, rounds and history without retired moves",()=>{
  const {S,plan}=app({lang:"hi",data:{},v:7,rounds:2,on:["step","wallpush","open","step"],
    sessions:[{ex:[{id:"wallpush",reps:10}]}]});
  assert.equal(plan().join(),"step,open,step,open");
  assert.equal(S.sessions[0].ex[0].reps,10);
  assert.ok(app({lang:"en",data:{},v:7,on:["wallpush"]}).S.on.length>1);
});

test("step jacks require a step, a raise, and a return",()=>{
  const {begin,frames}=app(), r=begin("jacks");
  frames(pose());frames(pose("up"));frames(pose());
  frames(pose("down",true));frames(pose());
  assert.equal(r.reps,0);
  frames(pose("up",true));frames(pose("down",true));
  assert.equal(r.reps,0);
  frames(pose());assert.equal(r.reps,1);
});

test("balance needs a raised foot and a switch, T holds need both arms",()=>{
  const {begin,frames}=app(), r=begin("balance");
  const bent=pose();bent[25].x=.55;
  frames(bent,30);assert.equal(r.reps,0);
  const left=pose(),right=pose();left[27].y=.79;right[28].y=.79;
  frames(left,150);assert.equal(r.reps,10);
  frames(right,120);assert.equal(r.reps,20);
  const t=begin("thold");
  frames(pose("bent"),20);assert.equal(t.reps,0);
  frames(pose("side"),120);assert.equal(t.reps,10);
});

test("raises and overhead reaches count a full cycle, tracking loss cancels partial reps",()=>{
  const {begin,frames}=app();
  for(const [id,rest,peak] of [["lateral","down","side"],["press","bent","up"]]){
    const r=begin(id);
    frames(pose(rest));frames(pose(peak));frames(null);frames(pose(rest));
    assert.equal(r.reps,0);
    frames(pose(peak));frames(pose(rest));assert.equal(r.reps,1);
  }
});

test("a heel curl needs a bent knee and one raised heel",()=>{
  const {begin,frames}=app(), r=begin("hamcurl");
  const bent=pose();bent[25].x=.6;
  frames(pose());frames(bent);frames(pose());assert.equal(r.reps,0);
  const curl=pose();curl[27]={x:.24,y:.75};
  frames(curl);frames(pose());assert.equal(r.reps,1);
});

test("skipping later rounds prevents a level up and one long set cannot dominate credit",()=>{
  const {begin,workout,finish,S}=app(), r=begin("march");
  r.good=r.reps=r.target;workout().ids=["march","lateral","march","lateral"];
  workout().done=[r];finish();
  assert.equal(S.data.march.level,0);
  assert.equal(S.sessions[0].ex[0].target,2*r.target);
  assert.equal(S.sessions[0].w,false);
  begin("press");finish();assert.equal(S.sessions.length,1);
});
