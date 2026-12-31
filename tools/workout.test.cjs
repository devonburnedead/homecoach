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
  const els = {};
  const mkEl = () => ({style:{}, hidden:false, disabled:false, textContent:"", innerHTML:"",
    classList:{toggle:noop,add:noop,remove:noop}, getContext:noop,
    setAttribute:noop, pause:noop, load:noop, removeAttribute:noop,
    querySelector:()=>null, querySelectorAll:()=>[]});
  let time = 5000;
  const context = vm.createContext({
    window:{}, navigator:{}, location:{search:""}, URLSearchParams,
    document:{getElementById:id=>els[id]??=(mkEl()),addEventListener:noop},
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
    ;({S,EX,EXM,T,routines,plan,begin,frames,finish,go,remindPlan,el:id=>document.getElementById(id),workout:()=>W})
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
  assert.equal(EX.length,30);
  assert.equal(routines.length,13);
  assert.equal(EXM.wallpush.old,1);
  assert.equal(T.en.skip,undefined);
  assert.equal(T.hi.skip,undefined);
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

test("skip button is hidden and disabled during live exercises and clicking next does not skip",()=>{
  const {begin,workout,go,el}=app();
  begin("march");
  workout().ids=["march","squat"];
  go();
  assert.equal(el("next").hidden,true);
  assert.equal(el("next").disabled,true);
  el("next").onclick();
  assert.equal(workout().i,0);
});

test("new v2.0 exercises accurately count reps and holds",()=>{
  const {begin,frames}=app();

  // calf raises
  const calf=begin("calf");
  const calfRest=pose();calfRest[25]={x:.40,y:.72};calfRest[27]={x:.40,y:.90};calfRest[31]={x:.50,y:.90};calfRest[26]={x:.60,y:.72};calfRest[28]={x:.60,y:.90};calfRest[32]={x:.70,y:.90};
  const calfPeak=pose();calfPeak[25]={x:.40,y:.68};calfPeak[27]={x:.40,y:.84};calfPeak[31]={x:.47,y:.94};calfPeak[26]={x:.60,y:.68};calfPeak[28]={x:.60,y:.84};calfPeak[32]={x:.67,y:.94};
  frames(calfRest);frames(calfPeak);frames(calfRest);
  assert.equal(calf.reps,1);

  // arm circles, wall angels (symmetric -> 1), high diagonal reach (alternating both arms -> 2)
  for(const [id,want] of [["circles",1],["wallangel",1],["highreach",2]]){
    const r=begin(id);
    frames(pose("down"));frames(pose("up"));frames(pose("down"));
    assert.equal(r.reps,want,`${id} failed to count rep`);
  }

  // torso twist
  const twist=begin("twist");
  const twistPeak=pose("down");twistPeak[15].x+=.16;twistPeak[16].x+=.16;
  frames(pose("down"));frames(twistPeak);frames(pose("down"));
  assert.equal(twist.reps,1);

  // hip kickback
  const kick=begin("kickback");
  const kickPeak=pose();kickPeak[27].x=kickPeak[23].x-.16;
  frames(pose());frames(kickPeak);frames(pose());
  assert.equal(kick.reps,1);

  // seated knee lift
  const ke=begin("kneeext");
  const keRest=pose();keRest[23]={x:.4,y:.55};keRest[25]={x:.55,y:.55};keRest[27]={x:.55,y:.80};
  const kePeak=pose();kePeak[23]={x:.4,y:.55};kePeak[25]={x:.55,y:.55};kePeak[27]={x:.74,y:.55};
  frames(keRest);frames(kePeak);frames(keRest);
  assert.equal(ke.reps,1);

  // shoulder shrugs
  const sh=begin("shrug");
  const shRest=pose();shRest[0]={x:.5,y:.18};
  const shPeak=pose();shPeak[0]={x:.5,y:.18};shPeak[11].y=.23;shPeak[12].y=.23;
  frames(shRest);frames(shPeak);frames(shRest);
  assert.equal(sh.reps,1);

  // heel-to-toe tandem balance
  const td=begin("tandem");
  const td1=pose();td1[27]={x:.49,y:.90};td1[28]={x:.51,y:.94};
  const td2=pose();td2[27]={x:.49,y:.94};td2[28]={x:.51,y:.90};
  frames(td1,130);assert.equal(td.reps,10);
  frames(td2,120);assert.equal(td.reps,20);

  // seated chair march
  const cm=begin("chairmarch");
  const cmRest=pose();cmRest[11]={x:.4,y:.30};cmRest[23]={x:.4,y:.55};cmRest[25]={x:.56,y:.58};
  const cmPeak=pose();cmPeak[11]={x:.4,y:.30};cmPeak[23]={x:.4,y:.55};cmPeak[25]={x:.54,y:.42};
  frames(cmRest);frames(cmPeak);frames(cmRest);
  assert.equal(cm.reps,1);

  // back squeeze
  const ws=begin("widesqueeze");
  const wsPeak=pose("side");wsPeak[15]={x:.42,y:.42};wsPeak[16]={x:.58,y:.42};
  frames(pose("side"));frames(wsPeak);frames(pose("side"));
  assert.equal(ws.reps,1);
});

test("remindPlan schedules hourly/2-hourly nags strictly within 08:00-19:59 (no 8 PM+)",()=>{
  const a1=app({lang:"hi",data:{},v:9,remFreq:1,sessions:[]});
  const p1=a1.remindPlan(new Date("2026-06-15T07:00:00").getTime());
  assert.ok(p1.length>=12);
  for(const item of p1){
    const h=new Date(item.at).getHours();
    assert.ok(h>=8&&h<20,`out-of-hours reminder at ${h}:00`);
  }
  const a2=app({lang:"hi",data:{},v:9,remFreq:2,sessions:[]});
  const p2=a2.remindPlan(new Date("2026-06-15T07:00:00").getTime());
  assert.ok(p2.length>=6&&p2.length<p1.length);
  for(const item of p2){
    const h=new Date(item.at).getHours();
    assert.ok(h>=8&&h<20,`out-of-hours 2h reminder at ${h}:00`);
  }
});
