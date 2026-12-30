'use strict';
// In-memory SDK only. Exercise the real menus, touch input, physics and finish.
const assert = require('node:assert/strict');
const makeEnv = require('./_env');
const {climbByTouch} = require('./playtest_first_five');
const noop = () => {};
const ctx = new Proxy({}, {get:(_,key) => /Gradient$/.test(key) ? () => ({addColorStop:noop}) : noop});

(async () => {
  const msDay = 86400000, day = Date.UTC(2026,11,30)/msDay;
  let date = day, cloud = {v:6,tower:8,cp:1,worldSeed:42,earned:537,spent:80,spiceUnits:17,
    up:{meat:3,charge:1,nerve:2},log:{5:{r:'A',t:52}}};
  const scores = [];
  const player = {isAuthorized:()=>true, getData:async()=>structuredClone(cloud),
    setData:async data=>{cloud=structuredClone(data);}};
  const sdk = {
    on:noop, serverTime:()=>date*msDay+3600000+performance.now(),
    getStorage:async()=>global.localStorage, getPlayer:async()=>player, isAvailableMethod:async()=>true,
    leaderboards:{
      async getPlayerEntry() {
        if (!scores.length) throw {code:'LEADERBOARD_PLAYER_NOT_PRESENT'};
        return {rank:1,score:scores.at(-1),player:{publicName:'Тест'}};
      },
      async setScore(name,value) { scores.push(value); },
      async getEntries() {
        return {entries:scores.length ? [await this.getPlayerEntry()] : [],userRank:scores.length ? 1 : 0};
      },
    },
  };
  const g = makeEnv(ctx,{width:390,height:548,touch:true,YaGames:{init:async()=>sdk}});
  await g.boot();
  const d = g.dbg();
  function frame(n=1) { for (let i=0;i<n;i++) g.step(); }
  function has(id) { return d.buttons.some(b=>b.id===id); }
  function tap(id,draw=true) {
    const b=d.buttons.find(b=>b.id===id);
    assert.ok(b,id+' missing on '+d.state+': '+d.buttons.map(b=>b.id).join(', '));
    const {offX,offY,scale}=d.view;
    g.touch('pointerdown',offX+b.x*scale,offY+b.y*scale);
    g.touch('pointerup',offX+b.x*scale,offY+b.y*scale);
    if (draw) frame();
  }
  function jump() { g.key('Space');frame(5);g.keyUp('Space'); }
  function leave() {
    g.key('Escape');g.keyUp('Escape');frame();
    assert.ok(d.awaitTap);
    tap('pauseMenu');
    assert.ok(!d.awaitTap);
  }
  function campaign({worldSeed,tower,cp,earned,spent,spiceUnits,up,log,bestFood,skins}) {
    return structuredClone({worldSeed,tower,cp,earned,spent,spiceUnits,up,log,bestFood,skins});
  }
  function motion() {
    const {x,y,vx,vy,mass,charges,onPlatform}=d.ball;
    return structuredClone({x,y,vx,vy,mass,charges,onPlatform,power:d.power,camY:d.camY,
      time:d.run.time,food:d.run.foodEaten,coins:d.run.runCoins,items:d.items});
  }
  frame();
  const original=campaign(d.save);
  assert.equal(d.dailyClock().day,day);
  tap('play'); jump();
  assert.equal(d.ball.onPlatform,null);
  leave();
  const originalMotion=motion(), originalRun=d.run, originalTower=d.tower;
  function restored() {
    assert.equal(d.tower,originalTower);
    assert.equal(d.run,originalRun);
    assert.deepEqual(motion(),originalMotion);
    assert.deepEqual(campaign(d.save),original);
  }
  tap('daily');
  assert.equal(d.state,'daily');
  tap('dailyGift_trailHearts');
  assert.equal(d.state,'wardrobe');
  assert.ok(!has('wear'),'cannot equip an unearned daily reward');
  tap('backTitle');assert.equal(d.state,'daily');
  tap('dailyPlay');
  assert.equal(d.state,'play');
  assert.equal(d.run.daily.day,day);
  const initialLevel=structuredClone(d.tower);
  frame(80);
  assert.equal(d.run.time,0,'race starts on the first jump');
  assert.deepEqual(d.tower,initialLevel,'no pre-start trap cycle');
  jump(); assert.ok(d.run.time>0);
  // A hidden tab and the prompt after focus must not advance either the
  // simulation or the ranking clock. The first tap resumes without jumping.
  const frozen=motion();
  g.hide(); frame(70);
  g.show(); frame(70);
  assert.ok(d.awaitTap && !d.YG.gameplayActive);
  assert.deepEqual(motion(),frozen);
  g.tap(160,280); frame();
  assert.ok(!d.awaitTap && d.YG.gameplayActive);
  assert.equal(d.ball.charges,frozen.charges);
  assert.ok(d.run.time>frozen.time && d.run.time-frozen.time<=2/120+1e-8);
  assert.equal(d.run.dailyLag||0,0);
  // A one-second rendering stall, unlike a pause, still costs one second
  // on the ranking clock. Advancing at most 30 ticks avoids a catch-up loop.
  const beforeStall=d.run.time;
  d.run.dailyTick-=1000;
  frame();
  assert.ok(Math.abs((d.run.time-beforeStall)-.25)<1e-8);
  assert.ok(Math.abs(d.run.dailyLag-.766)<1e-8);
  leave();assert.equal(d.state,'daily');restored();
  tap('dailyPlay');jump();d.die('fall');frame(44);
  assert.equal(d.state,'dead');
  assert.ok(!has('continue') && !has('cp') && !has('double'));
  assert.deepEqual(d.save.daily,{});
  tap('dailyPlay');
  assert.deepEqual(d.tower,initialLevel);
  // One controller decision per real animation frame, including the first jump.
  // Stop on any death rather than invoking a debug restart behind the menu.
  const realFrames = Object.create(d);
  realFrames.update = () => {
    frame();
    assert.notEqual(d.state,'dead','unexpected death on the test route');
  };
  const outcome = climbByTouch(g,realFrames,{skipMenus:true});
  assert.equal(outcome.state,'finish');
  frame(44); await g.flush(); frame();
  const best = d.run.dailyCs;
  assert.ok(Number.isSafeInteger(best) && best>0);
  assert.deepEqual(d.save.daily,{[day]:best});
  assert.deepEqual(cloud.daily,d.save.daily);
  assert.deepEqual(JSON.parse(g.store.get('teft_save')).daily,d.save.daily);
  assert.deepEqual(campaign(cloud),original);
  assert.ok(!d.YG.gameplayActive && !has('double') && !has('next'));
  assert.deepEqual(d.awardItems(d.save).filter(id=>id==='trailHearts'),['trailHearts']);
  assert.equal(scores.length,1);
  const board=await d.dailyLeaderboard(day);
  assert.equal(board.status,'ok');assert.equal(board.mine.cs,best);
  tap('dailyWear');
  assert.equal(d.save.outfit.trail,'trailHearts');
  tap('dailyPlay');assert.deepEqual(d.tower,initialLevel);
  // Match a second run under identical controls. The day's gift is permanent.
  assert.equal(climbByTouch(g,realFrames,{skipMenus:true}).state,'finish');
  frame(44); await g.flush(); frame();
  const expected = Math.min(d.run.dailyCs,best);
  assert.deepEqual(d.save.daily,{[day]:expected});
  assert.ok(!has('dailyWear'));
  assert.equal(scores.length,expected<best ? 2 : 1);
  tap('dailyHome'); assert.equal(d.state,'daily'); restored();
  tap('dailyPlay');jump();
  const before=scores.length;
  date++;
  d.finishTower(); frame(44); await g.flush(); frame();
  assert.deepEqual(d.save.daily,{[day]:expected},'an expired course gives no credit on the next day');
  assert.equal(scores.length,before);
  assert.ok(!has('dailyWear'));
  tap('dailyHome');tap('dailyPlay');
  assert.equal(d.run.daily.day,date);
  assert.notEqual(d.tower.tp.theme,initialLevel.tp.theme);
  date++;frame();
  assert.equal(d.state,'daily','stale course returns to the lobby before the first jump');
  assert.equal(d.dailyView.course.day,date);
  tap('dailyPlay');
  assert.equal(d.run.daily.day,date);
  jump();d.die('fall');frame(44);tap('dailyHome');
  assert.equal(d.state,'daily');restored();
  tap('dailyBack');assert.equal(d.state,'title');
  tap('play',false);assert.equal(d.state,'play');restored();
  assert.equal(d.massMax(),7);assert.equal(d.chargesMax(),4);
  assert.ok(!d.YG.log.includes('reward') && !d.YG.log.includes('inter'));
  assert.deepEqual(campaign(cloud),original);
  assert.equal(cloud.outfit.trail,'trailHearts');
  console.log('test_daily_flow ok: race, ranking, retry, outfit, midnight, campaign resume');
})().catch(err=>{console.error(err);process.exitCode=1;});
