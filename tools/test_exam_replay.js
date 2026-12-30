// Exercise real menus and saves. One full climb plus controlled outcomes at the finish line.
'use strict';
const assert = require('node:assert/strict');
const makeEnv = require('./_env');
const noop = () => {};
const ctx = new Proxy({}, {get: (_,k) => /Gradient$/.test(k) ? () => ({addColorStop:noop}) : noop});

async function session(initial, touch = false) {
  const g = makeEnv(ctx, touch ? {width:390,height:548,touch:true} : {});
  if (initial) g.store.set('teft_save', JSON.stringify(initial));
  await g.boot();
  const d = g.dbg();
  const frame = (count=1) => { for (let i=0;i<count;i++) g.step(); };
  frame();
  const ids = () => d.buttons.map(b=>b.id);
  function click(id, render=true) {
    const b = d.buttons.find(b=>b.id===id);
    assert.ok(b, 'Expected '+id+' on '+d.state+', found '+ids().join(', '));
    const x = d.view.offX+b.x*d.view.scale, y = d.view.offY+b.y*d.view.scale;
    if (touch) {
      g.touch('pointerdown',x,y);
      g.touch('pointerup',x,y);
    } else g.tap(x,y);
    if (render) frame();
  }
  function menu() {
    g.key('Escape'); g.keyUp('Escape'); frame();
    assert.ok(d.awaitTap);
    click('pauseMenu');
    assert.ok(!d.awaitTap);
  }
  function finish(food,time) {
    d.run.foodEaten=food; d.run.time=time;
    d.finishTower(); frame(42);
    assert.equal(d.state,'finish');
  }
  return {g,d,frame,ids,click,menu,finish,stored:()=>JSON.parse(g.store.get('teft_save'))};
}

function progress(s) {
  const {tower,cp,worldSeed,earned,spent,spiceUnits,up}=s;
  return {tower,cp,worldSeed,earned,spent,spiceUnits,up:{...up}};
}

async function journal() {
  const fresh=await session();
  assert.ok(!fresh.ids().includes('exams'));
  const log={};
  for (const n of [4,5,10,15,20,25,30]) log[n]={r:n===10?'S':n===5?'D':'A',t:45};
  const {d,g,click,menu,ids,frame,finish,stored}=await session({
    v:6,worldSeed:128,tower:31,cp:2,earned:430,spent:80,spiceUnits:19,up:{spice:2},log
  },true);
  const original=progress(d.save);
  function unchanged() {
    assert.deepEqual(progress(d.save),original);
    assert.deepEqual(progress(d.migrate(stored())),original);
  }
  const eligible=()=>ids().filter(id=>id.startsWith('replay_'));
  click('exams'); assert.equal(d.state,'exams');
  assert.deepEqual(eligible(),['replay_30','replay_25','replay_20','replay_15']);
  click('examsNext'); assert.deepEqual(eligible(),['replay_5']);
  click('examsPrev'); click('examsBack'); assert.equal(d.state,'title');
  click('exams'); click('examsNext'); click('replay_5');
  function freshAttempt() {
    assert.equal(d.state,'play'); assert.equal(d.tower.tp.N,5);
    assert.equal(d.run.replay,true); assert.equal(d.run.cp,0);
    assert.equal(d.run.deaths,0); assert.equal(d.run.runCoins,0);
    assert.equal(d.run.foodEaten,0); unchanged();
  }
  freshAttempt();
  // Food still counts toward the exam and power, even with fractional spice income.
  const item=d.items[0];
  item.x=d.ball.x; item.y=d.ball.y; d.update(1/60);
  assert.ok(item.dead); assert.equal(d.run.foodEaten,1); assert.ok(d.power.v>0);
  assert.equal(d.run.runCoins,0); unchanged();
  const p=d.platforms.find(p=>p.cp===1);
  Object.assign(d.ball,{onPlatform:null,x:p.x,y:p.y-d.ball.r-1,vx:0,vy:200});
  d.setCamY(p.y-400); d.update(1/60);
  assert.equal(d.ball.onPlatform,p.id); unchanged();
  d.die('fall'); frame(42);
  assert.deepEqual(ids().sort(),['exitExam','restart']); unchanged();
  click('restart'); freshAttempt();
  const required=Math.ceil(d.run.foodTotal*.8);
  finish(required-1,31);
  assert.deepEqual(d.run.awards,['landSugar']);
  assert.deepEqual(ids().sort(),['awards','exitExam','restart']);
  assert.equal(d.run.bonus,0); assert.equal(d.run.runCoins,0);
  assert.equal(d.save.log[5].r,'A'); assert.ok(!d.save.skins.includes('exam_5'));
  unchanged();
  click('restart'); freshAttempt();
  finish(0,d.tower.tp.par+1);
  assert.deepEqual(d.save.log[5],{r:'A',t:31},'a weaker attempt must not replace the record');
  click('restart'); freshAttempt();
  finish(required,40);
  assert.equal(d.run.rating.letter,'S'); assert.equal(d.run.bonus,0);
  assert.deepEqual(d.run.awards,[],'the existing S on tower 10 already unlocked the trail');
  assert.deepEqual(ids().sort(),['exitExam','wearReward']);
  d.finishTower(); d.doubleCoins();
  assert.equal(d.save.skins.filter(x=>x==='exam_5').length,1); unchanged();
  click('wearReward'); click('exitExam');
  assert.equal(d.state,'title'); assert.equal(d.tower.tp.N,31); assert.equal(d.run.cp,2);
  assert.equal(d.save.skin,'exam_5'); unchanged();
  // Abandon a different replay midair. Resume the exact paused run, not the last checkpoint.
  click('play'); d.jumpTo(120,d.ball.y-180); frame(4);
  d.run.runCoins=17; d.run.foodEaten=3; d.run.shield=true; d.power.v=8;
  menu(); assert.equal(d.state,'title');
  const snapshot=()=>structuredClone({ball:d.ball,power:d.power,run:d.run,cam:d.camY,items:d.items});
  const suspended=snapshot();
  click('exams'); click('replay_30'); frame(6); menu();
  assert.equal(d.state,'title'); unchanged();
  click('play',false); assert.equal(d.state,'play');
  assert.deepEqual(snapshot(),suspended); assert.equal(d.tower.tp.N,31);
  assert.ok(!d.YG.log.includes('reward'));
  await g.flush();
  const reload=await session(stored());
  assert.deepEqual(progress(reload.d.save),original);
  assert.equal(reload.d.run.cp,2); assert.equal(reload.d.save.log[5].r,'S');
  assert.equal(reload.d.save.skin,'exam_5');
  reload.click('exams');
  assert.deepEqual(reload.ids().filter(x=>x.startsWith('replay_')),['replay_30','replay_25','replay_20','replay_15']);
  assert.ok(!reload.ids().includes('examsNext'));
}

async function fromFinish() {
  const {g,d,click,ids,frame,finish}=await session({v:6,worldSeed:42,tower:5});
  click('play'); d.setRunCoins(21); finish(0,51);
  const payout=d.run.runCoins;
  assert.ok(payout>21 && ids().includes('double'));
  click('exams'); click('examsBack');
  assert.equal(d.state,'finish'); assert.ok(ids().includes('double'));
  click('exams'); click('replay_5'); assert.equal(d.run.replay,true);
  finish(d.run.foodTotal,50); click('exitExam');
  assert.equal(d.state,'finish'); assert.equal(d.save.tower,6);
  assert.equal(d.save.log[5].r,'S'); assert.equal(d.coins(),payout);
  assert.equal(d.run.runCoins,payout); assert.ok(!ids().includes('exams'));
  click('double'); await g.flush(); frame();
  assert.equal(d.coins(),2*payout); assert.ok(!ids().includes('double'));
  click('next'); assert.equal(d.tower.tp.N,6); assert.ok(!d.run.replay);
}

async function finishedExamShop() {
  const {d,click,ids,finish}=await session({v:6,worldSeed:42,tower:30});
  click('play');d.setRunCoins(42);finish(0,91);
  const payout=d.coins();
  click('shop');click('shopLooks');click('offer_exam_30');
  assert.ok(ids().includes('shopRetake'));
  click('looksPrizes'); assert.ok(ids().includes('offer_exam_30'));
  click('shopRetake');click('replay_30');finish(d.run.foodTotal,54);click('exitExam');
  assert.ok(ids().includes('equipShop'));click('backFinish');
  assert.equal(d.state,'finish');assert.equal(d.tower.tp.N,30);
  assert.ok(ids().includes('double'));assert.equal(d.coins(),payout);
}

async function fromFittingRoom() {
  const {d,click,menu,ids,finish,frame}=await session({
    v:6,worldSeed:42,tower:31,cp:2,earned:430,spent:80,skins:['bow'],skin:'bow',
    log:{5:{r:'A',t:71},10:{r:'C',t:78},20:{r:'B',t:139},25:{r:'A',t:100},30:{r:'A',t:81}}
  },true);
  click('play'); d.jumpTo(120,d.ball.y-180); frame(4); menu();
  const original=progress(d.save),paused=structuredClone(d.ball);
  click('shop');click('shopLooks');click('looksPrizes');click('prizesPrev');
  click('offer_exam_5');click('tryPose');click('shopRetake');
  assert.deepEqual(ids().filter(id=>id.startsWith('replay_')),['replay_5']);
  click('examsBack'); assert.equal(d.state,'shop');assert.ok(ids().includes('shopRetake'));
  click('shopRetake');click('replay_5'); finish(d.run.foodTotal,30);
  click('exitExam');assert.equal(d.state,'shop');
  assert.ok(ids().includes('equipShop') && !ids().includes('shopRetake'));
  assert.equal(d.save.skin,'bow');click('equipShop');
  assert.equal(d.save.skin,'exam_5');assert.deepEqual(progress(d.save),original);
  click('backTitle'); click('play',false);
  assert.deepEqual(d.ball,paused); assert.equal(d.tower.tp.N,31);
}

async function fullClimb() {
  const {d,click,frame,stored}=await session({
    v:6,worldSeed:42,tower:6,cp:1,earned:716,spent:80,log:{5:{r:'A',t:81}}
  });
  const original=progress(d.save),random=Math.random;
  click('exams'); click('replay_5',false);
  try {
    Math.random=d.mulberry32(47);
    require('./bot').climbLive(d,0);
  } finally { Math.random=random; }
  assert.equal(d.state,'finish');
  assert.equal(d.run.rating.letter,'S');
  assert.equal(d.run.runCoins,0);
  assert.ok(d.run.foodEaten>0 && d.run.cp>0);
  assert.deepEqual(progress(stored()),original);
  frame(42);click('exitExam');
  assert.equal(d.tower.tp.N,6);
  assert.equal(d.run.cp,1);
  assert.equal(d.save.log[5].r,'S');
  const remote=d.migrate({v:6,worldSeed:42,tower:9,cp:2,earned:1470,spent:80,log:{5:{r:'A',t:64}}});
  const merged=d.mergeSaves(remote,d.migrate(stored()));
  assert.deepEqual(progress(merged),progress(remote));
  assert.equal(merged.log[5].r,'S');
  assert.ok(merged.skins.includes('exam_5'));
}
(async()=>{
  await fullClimb();
  await journal();
  await fromFinish();
  await fromFittingRoom();
  await finishedExamShop();
  console.log('test_exam_replay ok');
})().catch(err=>{console.error(err);process.exitCode=1;});
