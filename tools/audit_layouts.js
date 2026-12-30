// Structural sample and hands-off starts for the first 30 towers.
// nice -n 10 node tools/audit_layouts.js [--json]  (stdout only)
'use strict';
const assert = require('node:assert/strict');
const makeEnv = require('./_env');
const {seeds:reference} = require('./playtest_first_five');
const seeds = reference.concat(Array.from({length:80}, (_,i)=>Math.imul(i+1,0x9e3779b9)>>>0));
assert.equal(new Set(seeds).size,100);
const noop = ()=>{};
const ctx = new Proxy({}, {get:(_,key)=>/Gradient$/.test(key) ? ()=>({addColorStop:noop}) : noop});
const sum = a=>a.reduce((s,n)=>s+n,0);
const sorted = a=>a.slice().sort((a,b)=>a-b);
const mean = a=>sum(a)/a.length;
const round = n=>Math.round(n*10)/10;
const starts = {6:'pendulum',7:'mousetrap',8:'burner',9:'tape',10:'mallet',11:'roller',
  12:'hood',13:'fork',14:'splash',15:'grater',16:'pendulum'};
const firstBiomes = [2,3,4,5,21,24,29];

function inspect(d, n, seed) {
  d.save.worldSeed = seed;
  d.startTower(n);
  d.state = 'play';
  const {platforms, hazards, tp, path, items} = d.tower;
  const byId = new Map(platforms.map(p=>[p.id,p]));
  const route = path.map(id=>byId.get(id));
  const rises = route.slice(1).map((p,i)=>p.row-route[i].row);
  const four = [];
  for (let i=0;i<rises.length;i++) if (rises[i]===4) {
    const from = route[i], to = route[i+1];
    four.push({
      from:from.row, to:to.row, launch:from.type, target:to.roof?'roof':to.cp?'cp':to.type,
      empty:!platforms.some(p=>p.row>from.row && p.row<to.row)
    });
  }
  const widths = route.filter(p=>!p.start && !p.roof && !p.rest && !p.room && !p.cp).map(p=>p.w);
  const actual = tp.trapPool.filter(type=>hazards.some(h=>h.type===type)).sort();
  const missing = tp.trapPool.filter(type=>!actual.includes(type));
  const intro = hazards.filter(h=>h.y>=-300);
  const sig = d.BIOMES[tp.theme].trap;
  const unique = tp.uniques[0];
  const first = route[1];
  const pend = hazards.filter(h=>h.type==='pendulum');
  const debut = starts[n];
  const paired = firstBiomes.includes(n) ? first.row===1 && first.type===unique &&
    hazards.some(h=>h.host===first.id && h.type===sig) : null;
  const exam = hazards.filter(h=>h.y < -tp.baseRows*d.ROW_H);
  const result = {
    n,seed,theme:tp.theme,rows:tp.rows,mods:tp.mods,types:actual,missing,
    food:items.length, hazardCount:hazards.length, sigCount:hazards.filter(h=>h.type===sig).length,
    pathSteps:rises.length, high:rises.filter(h=>h>=2).length, maxGap:four.length, four,
    maxRise:Math.max(...rises), minWidth:Math.min(...widths), avgWidth:mean(widths),
    lessonPaired:paired, debutIsolated:debut ? intro.length===(n===16 ? 2 : 1) && intro.every(h=>h.type===debut) : null,
    pendulumHost:pend.length ? byId.get(pend[0].host).type : null,
    hasChoice:platforms.some(p=>p.room==='safe') && platforms.some(p=>p.room==='rich'),
    pantry:platforms.some(p=>p.room==='pantry'),
    examRoute:tp.exam ? route.filter(p=>p.row>tp.baseRows).map(p=>p.row-tp.baseRows) : null,
    examHazards:tp.exam ? exam.map(h=>h.type) : null,
    firstDamageFrame:null, damageText:null
  };
  // No input. Stop at first loss, before respawning. The speed and camera follow the mobile preset.
  const health = d.ball.mass;
  for (let frame=1; frame<=180; frame++) {
    d.update(1/60);
    if (d.ball.mass<health || !d.ball.alive) {
      result.firstDamageFrame = frame;
      result.damageText = d.run.reason || d.texts.at(-1)?.str || '?';
      break;
    }
  }
  return result;
}

// Vertical reach only. No jumpPlan, no injected velocity, no teleports.
// Check every possible frame of the second press during the first jump.
function jumpWindow(game,fps,short) {
  const d=game.dbg(), dt=Math.min(.033,1/fps);
  const down=()=>game.touch('pointerdown',170,477);
  const up=()=>game.touch('pointerup',170,477);
  d.save.worldSeed=0;
  const heights=[];
  for(let frame=1;frame<1.5/dt;frame++) {
    d.startTower(1);
    d.state='play';
    const b=d.ball, y=b.y;
    down();
    if (short) up();
    for(let i=0;i<frame && b.onPlatform===null;i++) d.update(dt);
    if (b.onPlatform!==null) break;
    assert.equal(b.charges,2);
    if (!short) up();
    down();
    assert.equal(b.charges,1);
    let height=y-b.y;
    for(let k=0;k<1/dt && b.vy<0;k++) {
      d.update(dt);
      height=Math.max(height,y-b.y);
    }
    up();
    heights.push(height);
  }
  const valid=heights.flatMap((h,i)=>h>=4*d.ROW_H ? [i+1] : []);
  return {fps,short,best:Math.max(...heights),valid:valid.length,first:valid[0]??null,last:valid.at(-1)??null};
}

function summarize(rows) {
  const count = test=>rows.filter(test).length;
  const avg = key=>round(mean(rows.map(r=>r[key])));
  const kinds = new Set(rows.map(r=>r.types.join('+')));
  const widths = sorted(rows.map(r=>r.minWidth));
  const exam = rows[0].examRoute;
  const rises = sum(rows.map(r=>r.pathSteps));
  const pct = key=>round(100*sum(rows.map(r=>r[key]))/rises);
  return {
    n:rows[0].n, theme:rows[0].theme, rows:rows[0].rows, mods:rows[0].mods.length,
    width:avg('avgWidth'), smallest:round(widths[0]), highPct:pct('high'), maxGapPct:pct('maxGap'),
    threats:avg('hazardCount'), per10:round(10*mean(rows.map(r=>r.hazardCount/r.rows))),
    food:avg('food'), kinds:kinds.size, missing:count(r=>r.missing.length),
    introDefect:count(r=>r.lessonPaired===false || r.debutIsolated===false),
    idle2s:count(r=>r.firstDamageFrame!==null && r.firstDamageFrame<=120),
    idle3s:count(r=>r.firstDamageFrame!==null), pantry:count(r=>r.pantry),
    examOnlyKnife:exam ? count(r=>r.examHazards.join()==='knife') : null
  };
}

(async()=>{
  const game = makeEnv(ctx,{width:390,height:548,touch:true});
  await game.boot();
  const d=game.dbg(), rows=[], summary=[], timing=[];
  assert.equal(d.save.oldBiomesThrough,0);
  const random=Math.random;
  try {
    for(let n=1;n<=30;n++) {
      const group=seeds.map(seed=>{
        Math.random=d.mulberry32((n*3109)^seed);
        return inspect(d,n,seed);
      });
      rows.push(...group);
      summary.push(summarize(group));
    }
    for(const fps of [30,60,120]) for(const short of [false,true]) timing.push(jumpWindow(game,fps,short));
  } finally { Math.random=random; }
  if (process.argv.includes('--json')) console.log(JSON.stringify({seeds,summary,timing,rows}));
  else { console.table(summary); console.table(timing); }
})().catch(err=>{console.error(err); process.exitCode=1;});
