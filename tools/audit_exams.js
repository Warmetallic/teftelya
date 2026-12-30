// Paired runs in the unmodified game. One attempt per strategy, world and exam.
// nice -n 10 node tools/audit_exams.js [--json]
'use strict';
const assert = require('node:assert/strict');
const makeEnv = require('./_env');
const { aimX } = require('./bot');
const {seeds} = require('./playtest_first_five');
const exams = [5,10,15,20,25,30];
const noop = () => {};
const ctx = new Proxy({}, {get: (_, k) => /Gradient$/.test(k) ? () => ({addColorStop: noop}) : noop});

// Score the game's nominal arcs, without knowing future hazard positions or simulating
// an outcome and rolling it back. Aim left/right of a plate centre to pick up more food.
function choose(d,foodFirst) {
  const b = d.ball, feet = b.y+b.r, maxRise = b.charges>1 ? 485 : 255;
  const items = foodFirst ? d.items.filter(i=>!i.dead && i.y<=feet && i.y>=d.camY) : [];
  let best = null;
  for (const p of d.platforms) {
    const rise = feet-p.y;
    if (p.gone || rise < 25 || rise > maxRise || p.y<d.camY+10) continue;
    const offsets = p.type==='tray' ? [0] : [0,-22,22,-40,40];
    for (const dx of offsets) {
      const x = aimX(p)+dx;
      if (x < b.r || x > 480-b.r || Math.abs(dx)>p.w/2-3) continue;
      const plan = d.jumpPlan(b.x,b.y,b.r,x,p.y);
      if (plan.double && b.charges<2) continue;
      const arc = foodFirst ? d.flightPath(b.x,b.y,b.r,x,p.y) : [];
      let eaten = 0, lost = 0;
      for (const it of items) {
        const reach = it.r + b.r*.92;
        if (it.y < p.y-195) continue;
        if (arc.some(([ax,ay])=>(it.x-ax)**2 + (it.y-ay)**2 < reach**2)) eaten++;
        else if (it.y>p.y-40) lost++;
      }
      const score = 95*eaten - 175*lost + rise*.17 - .09*Math.abs(x-b.x) - .18*Math.abs(dx)
        - (plan.double ? 11 : 0) - (p.type==='spatula'?42:0);
      if (!best || best.score<score) best={x,y:p.y,score,plan};
    }
  }
  return best;
}

function runOne(game,d,n,seed,foodFirst) {
  Math.random = d.mulberry32(seed+1);
  d.startTower(n);
  d.state='play';
  const b=d.ball, tp=d.tower.tp;
  let previousMass=b.mass, target, second=false, taps=0;
  function click(x,y) {
    const sy=Math.max(8,Math.min(846,y-d.camY));
    if (Math.abs(x-240)<=22 && Math.abs(sy-33)<=22) x= x<240 ? 216 : 264;
    game.tap(x,sy);
    taps++;
  }
  for(let f=0;f<Math.ceil((tp.par+5)*60) && d.state==='play';f++) {
    if (d.powerReady()) {game.key('ShiftLeft');game.keyUp('ShiftLeft');}
    const hurt=b.mass<previousMass;
    previousMass=b.mass;
    if (b.tape || b.stuck) {
      click(b.x,b.y);
      target=null;
    } else if (b.onPlatform!==null || hurt || (b.charges && b.vy>100 && (!target || b.y+b.r>target.y+6))) {
      const on=d.platforms.find(p=>p.id===b.onPlatform);
      if (on?.type==='spatula') target=null;
      else {
        target=choose(d,foodFirst);
        if (target) {
          second=target.plan.double;
          click(target.plan.tx,target.plan.ty);
        }
      }
    } else if (second && target && b.vy > -30) {
      second=false; click(target.x,target.y);
    }
    d.update(1/60);
    assert.ok(!d.awaitTap);
  }
  const r=d.run;
  assert.equal(!!r.finished,d.state==='finish');
  if (r.finished) {
    assert.equal(r.deaths,0);
    assert.equal(r.rating.letter==='S',d.save.skins.includes('exam_'+n));
    assert.equal(d.save.tower,n+1);
    d.finishScreen(true);
    assert.ok(!d.buttons.some(b=>b.id==='restart'));
  }
  return {seed,n,foodFirst,theme:tp.theme,finished:r.finished,rank:r.rating?.letter || d.state,reason:r.reason,
    withinTime:r.rating?.checks.time ?? false,
    time:+r.time.toFixed(2),par:+tp.par.toFixed(1),eaten:r.foodEaten,total:r.foodTotal,taps};
}

function checkRules(d) {
  d.startTower(5,1);
  assert.equal(d.run.deaths,1);
  assert.equal(d.run.foodEaten,0);
  const tp=d.tower.tp;
  const ideal={deaths:0,time:tp.par,foodTotal:100,foodEaten:80};
  assert.equal(d.ratingFor(ideal,tp).letter,'S');
  assert.equal(d.ratingFor({...ideal,foodEaten:79},tp).letter,'A');
  assert.equal(d.ratingFor({...ideal,usedContinue:1},tp).letter,'D');
  assert.equal(d.ratingFor({...ideal,time:tp.par+.1},tp).letter,'A');
  assert.notEqual(d.fmtTime(tp.par),d.fmtTime(tp.par+.1));
}

function summarize(results) {
  const countS=rows=>rows.filter(r=>r.rank==='S').length;
  const median=values=>{
    values.sort((a,b)=>a-b);
    const i=values.length>>1;
    return values.length%2 ? values[i] : (values[i-1]+values[i])/2;
  };
  return [...exams,0].map(n=>{
    const paired=results.filter(r=>!n || r.n===n);
    const selected=paired.filter(r=>r.foodFirst), control=paired.filter(r=>!r.foodFirst);
    const finished=selected.filter(r=>r.finished);
    const both=[];
    selected.forEach((b,i)=>{
      const a=control[i];
      assert.deepEqual([a.seed,a.n,a.total],[b.seed,b.n,b.total]);
      if (a.finished && b.finished) both.push(100*(b.eaten-a.eaten)/b.total);
    });
    const qualify=pct=>finished.filter(r=>r.eaten*100>=pct*r.total && r.withinTime).length;
    assert.equal(qualify(80),countS(selected));
    return {
      exam:n||'total', runs:selected.length, controlFinished:control.filter(r=>r.finished).length,
      controlS:countS(control), finished:finished.length, S:countS(selected),
      foodPct:+median(finished.map(r=>r.eaten*100/r.total)).toFixed(1),
      timeSec:+median(finished.map(r=>r.time)).toFixed(1),
      budgetPct:+median(finished.map(r=>r.time*100/r.par)).toFixed(1),
      missedTime:finished.filter(r=>!r.withinTime).length,
      both:both.length, improved:both.filter(v=>v>0).length, gainPp:+median(both).toFixed(1),
      oneShort:finished.filter(r=>Math.ceil(.8*r.total)-r.eaten===1).length,
      S78:qualify(78), S75:qualify(75), S70:qualify(70)
    };
  });
}
(async()=>{
  const results=[], original=Math.random;
  try {
    for(const seed of seeds) for(const foodFirst of [false,true]) {
      const game = makeEnv(ctx,{worldSeed:seed});
      const d=game.dbg();
      await game.boot();
      assert.equal(d.save.worldSeed,seed);
      if (seed===seeds[0] && !foodFirst) checkRules(d);
      for(const n of exams) results.push(runOne(game,d,n,seed,foodFirst));
    }
  } finally { Math.random=original; }
  const summary=summarize(results);
  if(process.argv.includes('--json')) console.log(JSON.stringify({summary,results},null,2));
  else console.table(summary);
})().catch(err=>{console.error(err);process.exitCode=1;});
