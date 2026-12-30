'use strict';
// node tools/audit_economy.js [shots/balance/touch.json [shots/balance/upgraded.json]]
// No file writes. Run without an argument for the shop and payout checks only.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const noop = () => {};
const ctx = new Proxy({}, {get: (_,key) => /Gradient$/.test(key) ? () => ({addColorStop: noop}) : noop});
const game = require('./_env')(ctx, {
  instrument: src => src + '\nexpose({offerFor,buyOffer,SHOP_BASE,TAILOR_PRICES,STRENGTH_WEIGHT,awardFoodCoins});',
});
const d = game.dbg();
const sum = numbers => numbers.reduce((a,b) => a+b,0);
const range = numbers => {
  if (!numbers.length) return null;
  const a = numbers.slice().sort((x,y)=>x-y), mid = Math.floor(a.length/2);
  return [a[0],(a[mid]+a[Math.floor((a.length-1)/2)])/2,a.at(-1)];
};
const baskets = {
  start: {meat:1,crust:1,charge:1},
  early31: {meat:4,crust:2,appetite:1,spice:2,nerve:2,grit:2,repel:1,charge:1,fury:2},
  middle: {meat:2,crust:1,nerve:2,grit:1,charge:2,fury:1},
  exam30: {meat:4,crust:3,nerve:2,grit:2,charge:2,fury:2},
  maxCharges: {meat:3,crust:2,nerve:2,grit:2,charge:3,fury:2},
};
function reset(n) {
  Object.assign(d.save,d.migrate(null),{tower:n,worldSeed:42});
  d.startTower(n);
  d.state='play';
}
// Synthetic accounting cases. Never add their payouts to the measured runs.
function payoutChecks() {
  reset(5);
  const item=d.items[0];
  const eatFirst=()=>{
    const it=d.items[0];
    assert.equal(it.kind,item.kind);
    Object.assign(it,{x:d.ball.x,y:d.ball.y});
    d.update(1/60);
    assert.ok(it.dead);
  };
  eatFirst();
  const loot=d.run.runCoins;
  assert.ok(loot>0);
  d.run.cp=1;
  d.die('fall'); d.restartFromCp();
  assert.equal(d.coins(),loot);
  assert.ok(d.items[0].dead);
  assert.equal(d.ratingFor({...d.run,foodEaten:d.run.foodTotal},d.tower.tp).letter,'A');
  d.die('fall'); d.restartTower();
  assert.equal(d.coins(),loot);
  assert.equal(d.run.deaths,0);
  assert.ok(!d.items[0].dead);
  eatFirst();
  d.die('fall'); d.continueRun();
  assert.equal(d.coins(),2*loot);
  d.finishTower();
  assert.equal(d.run.rating.letter,'D');
  assert.equal(d.coins(),2*loot+d.run.bonus);
  const beforeDouble = d.run.runCoins;
  d.doubleCoins(); d.doubleCoins();
  assert.equal(d.coins(),loot+2*beforeDouble);
  assert.equal(d.save.tower,6);
  assert.ok(!d.save.skins.includes('exam_5'));
  d.finishScreen(true);
  const missedExamButtons=d.buttons.map(b=>b.id);
  assert.ok(!missedExamButtons.includes('restart'));
  reset(1);
  d.save.up.spice=1;
  const spicePrice=d.SHOP_BASE.spice;
  for(let i=0;i<20*spicePrice;i++) d.awardFoodCoins('ketchup');
  assert.equal(d.run.runCoins,21*spicePrice);
  return {loot,beforeDouble,missedExamButtons,spicePrice};
}
// Enumerate all permitted prefixes of each branch using its real successive offers.
// For each strength keep the cheapest combination, capping at the target (overshoot allowed).
function minCost(n,target) {
  d.save.tower=n;
  let cost=[0,...Array(target).fill(Infinity)];
  for(const [key,weight] of Object.entries(d.STRENGTH_WEIGHT)) {
    const next=cost.slice();
    let spent=0;
    for(let i=0;i*weight<target;i++) {
      d.save.up[key]=i;
      const {price,locked,full}=d.offerFor(key);
      if (locked||full) break;
      spent+=price;
      for(let j=0;j<target;j++) {
        const k=Math.min(target,j+(i+1)*weight);
        next[k]=Math.min(next[k],cost[j]+spent);
      }
    }
    d.save.up[key]=0;
    cost=next;
  }
  return cost[target];
}
function priceBasket(basket) {
  reset(1);
  d.save.earned=100000;
  let gate=1;
  for(const [key,count] of Object.entries(basket)) {
    for(let level=0;level<count;level++) {
      const locked=d.offerFor(key).locked;
      if (locked) { gate=locked+1; d.save.tower=gate; }
      assert.ok(d.buyOffer(key));
    }
  }
  return {gate,price:d.save.spent,strength:d.tefaStrength()};
}
function measured(file,plans) {
  const bySeed = new Map();
  for (const row of JSON.parse(fs.readFileSync(file,'utf8'))) {
    const {seed,n}=row;
    if(!bySeed.has(seed)) bySeed.set(seed,[]);
    const rows=bySeed.get(seed);
    assert.ok(Number.isInteger(n) && n>=1 && n<=30 && !rows[n]);
    rows[n]=row;
  }
  const chains=[],stops=[];
  for (const rows of bySeed.values()) {
    const chain=[{n:0,wallet:0}], seed=rows[1]?.seed;
    for(let n=1;n<=30;n++) {
      const r=rows[n];
      assert.ok(r.uninterrupted);
      assert.equal(r.strength,0,'Use the no-purchase run');
      assert.equal(r.wallet,chain.at(-1).wallet+r.gain);
      if(r.status==='limit') {
        stops.push({seed,n,income:r.gain});
        break;
      }
      assert.equal(r.status,'finish');
      assert.equal(r.bonus,d.bonusCoins(n,r.rank,d.biomeRules(n,seed).bonusPct));
      assert.ok(r.gain>=r.bonus+r.foodCoins && r.foodCoins>=0);
      chain.push(r);
    }
    chains.push(chain);
  }
  assert.ok(chains.length);
  const times = getN => {
    const seen=chains.map(getN).filter(n=>n!=null);
    return {count:seen.length,afterTower:range(seen)};
  };
  const milestones={};
  for(const [id,p] of Object.entries(plans))
    milestones[id]=times(c=>c.find(r=>r.n+1>=p.gate && r.wallet>=p.price)?.n);
  const paidOff=times(chain=>{
    let invested=false, food=0;
    for(const r of chain) {
      if(invested) food+=r.foodCoins;
      if(food>=d.SHOP_BASE.spice*20) return r.n;
      if(r.wallet>=d.SHOP_BASE.spice) invested=true;
    }
  });
  const summary=[];
  for(let n=1;n<=30;n++) {
    const rows=chains.filter(c=>c[n]).map(c=>c[n]);
    if(!rows.length) break;
    const target=d.suggestedStrength(n+1), cost=minCost(n+1,target);
    summary.push({n,worlds:rows.length,revenue:range(rows.map(r=>r.gain)),wallet:range(rows.map(r=>r.wallet)),
      target,cost,enough:rows.filter(r=>r.wallet>=cost).length,
      early31:rows.filter(r=>r.n+1>=plans.early31.gate && r.wallet>=plans.early31.price).length});
  }
  const split=[5,10,15,20,25,30].map(n=>{
    const finished=chains.filter(c=>c.length>n).flatMap(c=>c.slice(1,n+1));
    const whole=sum(finished.map(r=>r.gain));
    const share=fn=>whole? +(100*sum(finished.map(fn))/whole).toFixed(2):null;
    return {n,worlds:finished.length/n,bonusPct:share(r=>r.bonus),foodPct:share(r=>r.foodCoins),
      examBonusPct:share(r=>r.n%5===0?r.bonus:0)};
  });
  const canBuy1=Object.fromEntries(['meat','crust','sprout'].map(k=>[k,chains.filter(c=>c[1]?.wallet>=plans[k].price).length]));
  return {worlds:chains.length,canBuy1,milestones,paidOff,stops,split,summary};
}
// Only purchases made on a real sequence of clears count towards the spending curve.
function spending(file) {
  const rows=JSON.parse(fs.readFileSync(file,'utf8')).filter(r=>r.uninterrupted);
  return Array.from({length:30},(_,i)=>{
    const n=i+1, inputs=rows.filter(r=>r.n===n);
    const spent=inputs.map(r=>{
      const offered=priceBasket(r.up);
      assert.equal(r.strength,offered.strength);
      assert.ok(offered.gate<=n);
      return offered.price;
    });
    const reserves=inputs.map(r=>r.wallet-r.gain);
    return {n,worlds:inputs.length,finished:inputs.filter(r=>r.status==='finish').length,
      meets:inputs.filter(r=>r.strength>=r.target).length,
      strength:range(inputs.map(r=>r.strength)),spent:range(spent),available:range(reserves)};
  }).filter(r=>r.worlds);
}
(async()=>{
  await game.boot();
  const checks=payoutChecks();
  const plans=Object.fromEntries(Object.entries(baskets).map(([id,b])=>[id,priceBasket(b)]));
  reset(1);
  plans.looks={price:sum(Object.values(d.TAILOR_PRICES)),gate:1};
  plans.both={price:plans.looks.price+plans.exam30.price,gate:plans.exam30.gate};
  for(const id of ['meat','crust','sprout','teacup']) plans[id]={price:d.offerFor(id).price,gate:1};
  let floor=0,withContinues=0;
  const rules=Array.from({length:30},(_,i)=>{
    const n=i+1, target=d.suggestedStrength(n), cost=minCost(n,target), before=floor;
    floor+=d.bonusCoins(n,'C');
    withContinues+=d.bonusCoins(n,'D');
    return {n,target,cost,before,after:floor,withContinues,cost31:minCost(n,31)};
  });
  const result={checks,plans,rules};
  assert.equal(plans.early31.strength,d.suggestedStrength(30));
  assert.equal(plans.early31.price,rules[7].cost31);
  if(process.argv[2]) result.runs=measured(process.argv[2],plans);
  if(process.argv[3]) result.upgraded=spending(process.argv[3]);
  console.log(JSON.stringify(result));
})().catch(err=>{console.error(err);process.exitCode=1;});
