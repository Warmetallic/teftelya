'use strict';
// Exercise the course separately from the result screen and the ranking service.
const assert = require('node:assert/strict');
const makeEnv = require('./_env');
const {climbByTouch} = require('./playtest_first_five');
const {climbLive} = require('./bot');
const noop = () => {};
const ctx = new Proxy({}, {get:(_,key) => /Gradient$/.test(key) ? () => ({addColorStop:noop}) : noop});
const firstDay = Date.UTC(2026,11,30)/86400000;
const days = process.argv.includes('--year') ? 365 : 64;
const input = process.argv.includes('--mouse') ? 'mouse' : process.argv.includes('--keyboard') ? 'keyboard' : 'touch';
const device = input==='touch' ? {touch:true,width:390,height:548} : {width:1440,height:840};

(async () => {
  const game = makeEnv(ctx, {...device, instrument: src => src + `
    expose({suspendTower});
    dailyReady = () => true; // exercise future dates without changing the host clock
    completeDailyRun = () => { state = 'finish'; };
  `});
  await game.boot();
  const d = game.dbg();
  const fresh = d.migrate({v:6,worldSeed:1});
  const veteran = d.migrate({v:6,worldSeed:42,tower:31,cp:2,earned:333,spent:80,
    spiceUnits:19,oldBiomesThrough:31,legacyThrough:31,log:{5:{r:'A',t:52}},
    up:{meat:8,charge:3,crust:5,spice:7,appetite:5,nerve:2,repel:15,grit:2,fury:2}});
  const course = d.dailyCourse(firstDay);
  function ready(c) {
    d.startDailyTower(c);
    d.state = 'play';
    assert.ok(d.run.replay && d.run.daily.day===c.day);
    assert.deepEqual([d.massMax(),d.ball.mass,d.chargesMax(),d.ball.charges,d.berserkLimit(),d.berserkDur(),d.flyChase()],
      [4,4,3,3,1,6,6]);
    assert.equal(d.panTime(d.tower.tp), d.PAN_TIME-d.tower.tp.heat);
    assert.equal(d.run.spiceUnits,0);
  }
  // Old layouts and powerful saved builds must not change any route or trap.
  const themes = new Set(), seeds = new Set(), times = [];
  let direct = 0;
  // The controller sends 60 updates/s. Run the same route at 120 physics steps/s.
  const tick = d.update;
  d.update = dt => {tick(dt/2); if (d.state==='play') tick(dt/2);};
  for (let offset=0;offset<days;offset++) {
    const c = d.dailyCourse(firstDay+offset);
    themes.add(c.theme);
    seeds.add(c.seed);
    Object.assign(d.save,fresh); ready(c);
    const level = structuredClone(d.tower);
    Object.assign(d.save,veteran); ready(c);
    assert.deepEqual(d.tower,level);
    const {tp,path,platforms,hazards} = level;
    assert.equal(tp.theme,c.theme);
    assert.equal(tp.rows,36);
    assert.deepEqual(tp.mods,[]);
    assert.ok(!tp.exam && !platforms.some(p=>p.cp));
    assert.ok(platforms.some(p=>p.type===tp.uniques[0]));
    assert.ok(hazards.some(h=>h.type===d.BIOMES[c.theme].trap));
    const byId = new Map(platforms.map(p=>[p.id,p]));
    assert.equal(byId.size,platforms.length);
    assert.equal(byId.get(path.at(-1)).row,tp.rows);
    for(let i=1;i<path.length;i++) {
      const gap = byId.get(path[i]).row-byId.get(path[i-1]).row;
      assert.ok(gap>=1 && gap<=3);
    }
    const before = structuredClone(d.save);
    // Vary the jump timing on retries instead of replaying the same collision.
    const result = input==='mouse' ? climbLive(d,5) :
      climbByTouch(game,d,{skipMenus:true,keyboard:input==='keyboard',waitFrames:attempt=>attempt*3});
    if (!result.retries) direct++;
    times.push(d.run.time);
    assert.equal(result.state,'finish','Unfinished day '+c.day);
    assert.equal(d.run.daily.day,c.day);
    assert.ok(d.run.finished && !d.run.runCoins && !d.run.bonus && !d.run.cp);
    d.doubleCoins();
    assert.deepEqual(d.save,before);
  }
  assert.equal(themes.size,8);
  assert.equal(seeds.size,days);
  // The proximity window for cyclic traps must not shrink with a shorter viewport.
  ready(course);
  function bladePhase(height) {
    global.innerWidth=390; global.innerHeight=height;
    game.fire('resize');
    const blade={type:'blades',x:200,y:d.ball.y-850,ang:0};
    d.updateHazards(1/60,[blade],{tp:d.tower.tp,camY:d.camY});
    return blade.ang;
  }
  const tall=bladePhase(844);
  assert.ok(tall>0);
  assert.equal(bladePhase(548),tall);
  // Compare RNG on retry with unrelated ambient randomness, including fly chance,
  // entry side, phase, oil aim and upgrade bonuses. Check campaign handoff too.
  d.startTower(31,2);
  d.powerAdd(10);
  d.spawnFly(false);
  const campaign = {tower:d.tower, run:d.run, flies:d.flies, ball:{...d.ball}, power:{...d.power}};
  const restore = d.suspendTower();
  ready(course);
  function sample() {
    d.powerAdd(20);
    assert.equal(d.power.v,20);
    d.powerHit();
    assert.equal(d.power.v,12.5);
    const wanted = Array.from({length:64},()=>d.flyWanted(.1,19,0,false,true));
    d.spawnFly();
    d.resetPours(0);
    d.updatePours(1/60,{tp:d.tower.tp,camY:d.camY,platforms:d.platforms});
    return structuredClone({wanted,flies:d.flies,pours:d.pours});
  }
  const random=Math.random;
  try {
    Math.random=()=>.01;
    const first = sample();
    d.die('fall'); d.continueRun(); d.restartFromCp();
    assert.equal(d.state,'dead');
    d.restartTower();
    Math.random=()=>.99;
    assert.deepEqual(sample(),first);
    restore();
    assert.equal(d.tower,campaign.tower);
    assert.equal(d.run,campaign.run);
    assert.equal(d.flies,campaign.flies);
    assert.deepEqual(d.ball,campaign.ball);
    assert.deepEqual(d.power,campaign.power);
    assert.deepEqual([d.massMax(),d.chargesMax(),d.berserkLimit(),d.flyChase()],[12,6,3,1.5]);
    d.spawnFly();
    assert.equal(d.flies.at(-1).side,1);
    assert.equal(d.flies.at(-1).phase,.99*6.28);
  } finally { Math.random=random; }
  console.log('test_daily_course ok:',input,days,'routes,',direct,'first try,',
    Math.min(...times).toFixed(1)+'–'+Math.max(...times).toFixed(1)+'s, 8 biomes, fixed upgrades, RNG and campaign restoration');
})().catch(err => {console.error(err); process.exitCode=1;});
