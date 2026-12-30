// From the game root: nice -n 10 node tools/audit_balance.js [profile ...]
// Use the normal collision, save, payment and rating code. No assets, network or real player data.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const makeEnv = require('./_env');
const {seeds,climbByTouch} = require('./playtest_first_five');
const {climbLive} = require('./bot');
const out = process.env.TEFT_AUDIT_DIR ?? path.resolve(__dirname,"../shots/balance");
const noop=()=>{};
const ctx=new Proxy({}, {get:(_,k)=>/Gradient$/.test(k)?()=>({addColorStop:noop}):noop, set:()=>true});
const profiles = ['touch','upgraded','pause','aim','keyboard','timing','fewer','combined','soft','softUp'];
const order = ['meat','nerve','charge','grit','fury','meat','appetite','crust',
  'nerve','charge','fury','meat','grit','appetite','meat','charge','repel','crust'];

// Only the test environment sees these observers. Count applied hits (not contact frames),
// including hits offset by healing in the same frame and food from eaten hazards.
function instrument(src) {
  return src + `
    expose({buyOffer, offerFor, FOOD_SHARE});
    const applyDamage=damage, creditFood=awardFoodCoins, endLife=die;
    damage=(n,reason,...args)=>{
      const hit=applyDamage(n,reason,...args);
      if(hit) opts.stats.hits[reason]=(opts.stats.hits[reason]||0)+1;
      return hit;
    };
    awardFoodCoins=kind=>{
      const gain=creditFood(kind);
      opts.stats.foodCoins+=gain;
      return gain;
    };
    die=reason=>{
      endLife(reason);
      if(state==='dead') opts.stats.deaths.push([reason,run.cp,Math.round(-(ball.y+ball.r)/ROW_H)]);
    };
    // Counterfactual only. Keep the RNG sequence, platforms, food, board and final exam intact.
    if (opts.thin) {
      const originalTower=buildTower;
      buildTower=(n,seed)=>{
        const level=originalTower(n,seed);
        if (n<13) return level;
        let count=0;
        level.hazards=level.hazards.filter(h=>h.type!=='knife'||h.board!==undefined||
          h.y < -level.tp.baseRows*ROW_H || ++count%opts.thin!==0);
        return level;
      };
    }
  `;
}
function shop(d, n) {
  const purchased=[];
  while(d.tefaStrength()<d.suggestedStrength(n+1)) {
    const wanted=order.find((key,i)=>order.slice(0,i+1).filter(k=>k===key).length>d.save.up[key]
      && !d.offerFor(key).locked && !d.offerFor(key).full);
    if(!wanted || !d.buyOffer(wanted)) break;
    purchased.push(wanted);
  }
  return purchased;
}
const rounded=x=>Math.round(x*100)/100;
async function audit(mode) {
  assert.ok(profiles.includes(mode), 'Unknown profile '+mode);
  const desktop=mode==='aim'||mode==='keyboard';
  const opts={width:desktop?1280:390,height:desktop?720:548,touch:!desktop,instrument,
    thin:({fewer:2,combined:2,soft:4,softUp:4})[mode]||0};
  // Match the first attempt, then shift the timing by 50 ms more per retry, cycling after 250 ms.
  const waitFrames=mode==='timing' ? retries=>(retries%6)*3 : mode==='pause' ? 18 : 0;
  const g=makeEnv(ctx,opts);
  await g.boot();
  const d=g.dbg(), rows=[];
  const baseStep=d.update;
  let frames=0;
  d.update=dt=>{frames++;baseStep(dt);};
  for(const seed of seeds) {
    Object.assign(d.save,d.migrate({v:6,worldSeed:seed}));
    let uninterrupted=true;
    for(let n=1;n<=30;n++) {
      // Reset ambient RNG at the tower boundary so both builds see the same start.
      Math.random=d.mulberry32(seed+1+(n-1)*100003);
      const stats=opts.stats={hits:{},deaths:[],foodCoins:0};
      const earned=d.save.earned, strength=d.tefaStrength(), up={...d.save.up};
      if(uninterrupted) assert.equal(d.save.tower,n);
      d.startTower(n);d.state='play';frames=0;
      const t=d.tower.tp;
      const result=mode==='aim'?climbLive(d,12,{maxFrames:30000,perTower:true})
        :climbByTouch(g,d,{waitFrames,keyboard:mode==='keyboard',skipMenus:true});
      const ok=result.state==='finish', r=d.run, rating=r.rating;
      const entry={
        seed,n,theme:t.theme,mods:t.mods,status:ok?'finish':'limit',uninterrupted,strength,up,
        target:d.suggestedStrength(n),rows:t.rows,par:rounded(t.par),seconds:rounded(r.time),
        elapsed:rounded(frames/60),food:r.foodEaten,total:r.foodTotal,need:Math.ceil(r.foodTotal*d.FOOD_SHARE),
        rank:rating?.letter??null,checks:rating?.checks??null,rankDeaths:r.deaths,
        retries:ok?stats.deaths.length:result.retries,cp:r.cp,
        gain:d.save.earned-earned,wallet:d.coins(),bonus:r.bonus,...stats,
      };
      if (ok) {
        assert.deepEqual(rating,d.ratingFor(r,t));
        assert.equal(result.retries,entry.deaths.length);
        assert.equal(entry.checks.food,entry.food>=entry.need);
        assert.ok(entry.gain>=entry.bonus+entry.foodCoins);
        assert.ok(entry.rank!=='S' || (r.deaths===0 && r.time<=t.par));
        if(['upgraded','combined','softUp'].includes(mode) && n<30) entry.bought=shop(d,n);
      } else uninterrupted=false; // Later towers are independent tests, not a claimed clear.
      rows.push(entry);
    }
    console.log(mode,seed,rows.length,'towers,',rows.filter(r=>r.status!=='finish').length,'at limit');
    fs.writeFileSync(path.join(out,mode+'.json'),JSON.stringify(rows)+'\n');
  }
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const random=Math.random;
  try { for(const mode of process.argv.length>2 ? process.argv.slice(2) : profiles) await audit(mode); }
  finally { Math.random=random; }
})().catch(err=>{console.error(err);process.exitCode=1;});
