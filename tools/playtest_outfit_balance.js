// nice -n 16 node tools/playtest_outfit_balance.js [world seed ...]
// Test-only fitting, same touch bot as audit_balance.js. No connection to Yandex or player saves.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const makeEnv=require('./_env');
const {climbByTouch,seeds}=require('./playtest_first_five');
const noop=()=>{};
const ctx=new Proxy({}, {get:(_,key)=>/Gradient$/.test(key)?()=>({addColorStop:noop}):noop});
const order=['meat','nerve','charge','grit','fury','meat','appetite','crust',
  'nerve','charge','fury','meat','grit','appetite','meat','charge','repel','crust'];
const pairs=[['trailHoney','landFlour'],['trailFrost','landLeaf'],['trailStars','landSugar']];
const out=path.join(__dirname,'../shots/outfit-balance');
const choose=process.argv.slice(2).map(Number);
const worlds=choose.length ? choose : seeds;
assert.ok(worlds.every(s=>Number.isSafeInteger(s)&&s>=0&&s<=0xffffffff));
assert.equal(new Set(worlds).size,worlds.length);
function report(rows){
  const done=r=>r.state==='finish';
  const ranges=[[1,5],[6,10],[11,15],[16,20],[21,25],[26,30],[20,20],[27,27],[1,30]];
  console.table(ranges.map(([a,b])=>{
    const list=rows.filter(r=>r.n>=a&&r.n<=b);
    return {towers:a===b?String(a):a+'–'+b,pairs:list.length,first:list.filter(r=>done(r)&&!r.retries).length,
      finished:list.filter(done).length,frames:list.reduce((s,r)=>s+r.frames,0)};
  }));
  const chains=Object.values(Object.groupBy(rows,r=>r.seed)).map(w=>w.filter(r=>r.campaign&&done(r)));
  const exams=rows.filter(r=>r.n%5===0);
  const counts=values=>Object.fromEntries(Object.entries(Object.groupBy(values,x=>x)).map(([k,a])=>[k,a.length]));
  const summary={
    campaignsCompleted:chains.filter(w=>w.length===30).length,
    unlockedAfterFive:counts(chains.filter(w=>w.length>=5).map(w=>w[4].unlocked.length)),
    wardrobeCompletedAfter:counts(chains.map(w=>w.find(r=>r.items===12)?.n??'never')),
    finishedExams:exams.filter(done).length,rankS:exams.filter(r=>r.rank==='S').length,
    missedFood:exams.filter(r=>done(r)&&r.food*5<r.total*4).length,
    triggeredBoth:rows.filter(r=>r.trail&&r.landing).length,
  };
  console.log(summary);
}
function shop(d,n) {
  const bought=[];
  while(n<30 && d.tefaStrength()<d.suggestedStrength(n+1)){
    const key=order.find((k,i)=>order.slice(0,i+1).filter(x=>x===k).length>d.save.up[k]
      && !d.offerFor(k).locked && !d.offerFor(k).full);
    if(!key || !d.buyOffer(key))break;
    bought.push(key);
  }
  // Spend only after reaching the recommended strength for the next tower.
  if(n===30 || d.tefaStrength()>=d.suggestedStrength(n+1)){
    for(const id of Object.keys(d.TAILOR_PRICES)){
      if(d.save.skins.includes(id))continue;
      if(!d.buyOffer(id))break;
      assert.equal(d.buyOffer(id),false);
      bought.push(id);
    }
  }
  return bought;
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const game=makeEnv(ctx,{width:390,height:548,touch:true,
    instrument:src=>src+'\nexpose({buyOffer,offerFor,TAILOR_PRICES});'});
  await game.boot();
  const d=game.dbg(),update=d.update;
  let frames=0,wear=false,trail=0,landing=0;
  // Retain only one tower at a time. Compare raw numbers without rounding.
  const stride=11,trace=new Float64Array(30000*stride);
  d.update=dt=>{
    update(dt);
    const b=d.ball,run=d.run;
    if(run.outfitFx?.marks.length)trail++;
    if(run.outfitFx?.landing)landing++;
    const values=[b.x,b.y,b.vx,b.vy,b.mass,b.charges,d.camY,run.cp,run.foodEaten,run.runCoins,d.power.v];
    for(let i=0;i<stride;i++){
      const index=frames*stride+i;
      if(!wear)trace[index]=values[i];
      else if(trace[index]!==values[i])assert.fail('frame '+frames+', field '+i+' differs on tower '+d.tower.tp.N);
    }
    frames++;
  };
  function attempt(profile,n,dressed) {
    Object.assign(d.save,d.migrate(profile));
    // Fit the complete look even before its unlocks. Never change wallet, grades, owned items or upgrades.
    const [jump,impact]=pairs[(n-1)%3];
    if(dressed)d.save.outfit={head:'berryCrown',eyes:'starSpecs',mouth:'royalWhiskers',trail:jump,landing:impact};
    wear=dressed;frames=trail=landing=0;
    Math.random=d.mulberry32(profile.worldSeed+1+(n-1)*100003);
    d.startTower(n);d.state='play';
    const {state,retries}=climbByTouch(game,d,{skipMenus:true});
    const r=d.run;
    if(!dressed)assert.equal(trail+landing,0);
    return {state,retries,frames,rank:r.rating?.letter??null,food:r.foodEaten,total:r.foodTotal,
      gain:d.save.earned-profile.earned,bonus:r.bonus,awards:r.awards??[],log:{...d.save.log},
      strength:d.tefaStrength(),coins:d.coins(),tower:d.save.tower,cp:d.save.cp,reason:r.reason};
  }
  const rows=[];
  const oldRandom=Math.random;
  try {
    for(const seed of worlds) {
      let profile=d.migrate({v:6,worldSeed:seed}),campaign=true;
      for(let n=1;n<=30;n++){
        if(campaign)assert.equal(profile.tower,n);
        const first=attempt(profile,n,false),base=d.snapshot();
        const second=attempt(profile,n,true);
        assert.deepEqual(second,first,'outfit mismatch on '+seed+'/'+n);
        const {log,...entry}=first;
        Object.assign(d.save,base);
        const bought=entry.state==='finish'?shop(d,n):[];
        const items=Object.keys(d.TAILOR_PRICES).filter(id=>d.save.skins.includes(id));
        assert.ok(d.save.earned>=d.save.spent);
        rows.push({seed,n,campaign,...entry,trail,landing,bought,items:items.length,wallet:d.coins(),unlocked:d.awardItems(d.save)});
        if(entry.state!=='finish')campaign=false;
        profile=d.snapshot();
      }
      console.log('seed',seed,rows.length,'pairs,',rows.filter(r=>r.state!=='finish').length,'at limit');
      fs.writeFileSync(path.join(out,'pairs.json'),JSON.stringify(rows)+'\n');
    }
  } finally {Math.random=oldRandom;}
  report(rows);
})().catch(err=>{console.error(err);process.exitCode=1;});
