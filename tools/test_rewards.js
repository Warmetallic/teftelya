// Exam invitations, earned looks, purchases and pickups through the usual game entry points.
const assert=require('node:assert/strict');
const noop=()=>{};
const ctx=new Proxy({},{get:(_,key)=>/Gradient$/.test(key)?()=>({addColorStop:noop}):noop});
const makeEnv=require('./_env');
const bot=require('./bot');

async function cosmeticsShelf(lang) {
  const prices={sprout:50,bow:100,cherry:140,glasses:220,shades:360,mustache:600,beanie:900,pretzel:1350,teacup:1900,cowboy:2600,pilot:3600,dragon:4800};
  const g=makeEnv(ctx,{width:390,height:548}),d=g.dbg();
  await g.boot();d.setLang(lang);g.step();
  const button=id=>d.buttons.find(b=>b.id===id);
  function tap(id,times=1) {
    const b=button(id);assert.ok(b,lang+' control: '+id);
    for(let i=0;i<times;i++) g.tap(d.view.offX+b.x*d.view.scale,d.view.offY+b.y*d.view.scale);
    g.step();
  }
  for(const key of ['collection','takeOff','looksOnly','look.jump','look.last',...Object.keys(prices).map(id=>'skin.'+id)])
    assert.notEqual(d.T(key),key);
  assert.equal(d.T('ownedCount',2,9),{ru:'Собрано 2 из 9',en:'2 of 9 collected',tr:'2/9 toplandı'}[lang]);

  tap('shop');tap('shopLooks');
  const fresh=d.snapshot();
  tap('looksPrizes');
  for(let n=5;n<=50;n+=5) {
    if(n===35)tap('prizesNext');
    tap('offer_exam_'+n);
    assert.ok(!button('buy') && !button('equipShop') && !button('shopRetake'));
    tap('tryPose');
  }
  tap('prizesPrev');
  assert.ok(button('offer_exam_30') && !button('prizesPrev'));
  assert.deepEqual(d.snapshot(),fresh,'prize fitting is free and does not unlock anything');
  tap('looksBasic');
  const strength=d.tefaStrength();
  const purchased=[];
  for(const [id,price] of Object.entries(prices)) {
    if(id==='beanie')tap('looksSpecial');
    assert.ok(button('offer_'+id),lang+' offer: '+id);
    const spent=d.save.spent;
    d.save.earned=spent+price-1;g.step();
    if(id!=='sprout') tap('offer_'+id); // Росток выбран при первом открытии.
    const poses=new Set(), before=d.snapshot();
    for(let i=0;i<3;i++){poses.add(button('tryPose').label);tap('tryPose');}
    assert.equal(poses.size,3);assert.deepEqual(d.snapshot(),before);
    assert.ok(!button('buy') && !button('equipShop'),id+' is one coin short');
    assert.equal(d.coins(),price-1);assert.equal(d.save.skin,'none');
    d.save.earned++;g.step();
    assert.equal(d.coins(),price);
    tap('buy',2); // Повторное нажатие до следующего кадра.
    purchased.push(id);
    assert.equal(d.save.spent,spent+price);assert.equal(d.coins(),0);
    assert.deepEqual(d.save.skins,purchased);assert.equal(d.save.skin,'none');
    d.save.earned+=price;g.step();
    tap('offer_'+id);assert.ok(!button('buy'),id+' cannot be bought twice');
    tap('equipShop');assert.equal(d.save.skin,id);assert.equal(d.tefaStrength(),strength);
    const worn=d.snapshot();
    tap('offer_exam_5');
    assert.ok(!button('buy') && !button('equipShop'));
    assert.deepEqual(d.snapshot(),worn,'preview keeps the current outfit and wallet');
    tap('offer_'+id);tap('unequipShop');assert.equal(d.save.skin,'none');
    assert.equal(d.coins(),price);assert.equal(d.tefaStrength(),strength);
  }
  const saved=JSON.parse(g.store.get('teft_save'));
  assert.deepEqual(saved.skins,purchased);assert.equal(saved.skin,'none');
  assert.equal(saved.spent,Object.values(prices).reduce((sum,n)=>sum+n,0));
  assert.equal(saved.spent,16620);
  const balance=d.coins();
  tap('wardrobe');tap('skinNext');tap('wearItem_9');
  assert.equal(d.save.skin,'none','page changes only preview the outfit');
  tap('wear');assert.equal(d.save.skin,'teacup');
  tap('skinPrev');tap('wearItem_0');tap('wear');
  assert.equal(d.save.skin,'none');assert.equal(d.coins(),balance);
  tap('backShop');assert.equal(d.state,'shop');tap('backTitle');
  tap('wardrobe');tap('skinNext');tap('wearItem_8');tap('wear');
  assert.equal(d.save.skin,'pretzel');tap('backTitle');
  assert.equal(d.state,'title');assert.equal(d.tefaStrength(),strength);
  const reopened=makeEnv(ctx);
  reopened.store.set('teft_save',g.store.get('teft_save'));
  await reopened.boot();
  assert.equal(reopened.dbg().save.skin,'pretzel');
  assert.deepEqual(reopened.dbg().save.skins,purchased);
}

async function finishShopAndReward() {
  let cloud={}, grantReward=false, requests=0;
  const sdk={init:async()=>({
    getStorage:async()=>global.localStorage,
    getPlayer:async()=>({getData:async()=>structuredClone(cloud),setData:async record=>{cloud=structuredClone(record);}}),
    adv:{showRewardedVideo:({callbacks})=>{
      requests++;
      if(grantReward) callbacks.onRewarded();
      callbacks.onClose();
    }},
  })};
  const g=makeEnv(ctx,{width:390,height:844,YaGames:sdk}),d=g.dbg();
  await g.boot();g.step();
  function tap(id) {
    const b=d.buttons.find(button=>button.id===id);assert.ok(b,id);
    g.tap(d.view.offX+b.x*d.view.scale,d.view.offY+b.y*d.view.scale);
    g.step();
  }
  tap('play');d.setRunCoins(23);d.finishTower();
  for(let i=0;i<40;i++)g.step();
  const original=d.run.runCoins;
  assert.equal(original,53);
  tap('shop');tap('buy');assert.equal(d.save.up.crust,1);assert.equal(d.coins(),8);
  tap('shopLooks');
  tap('offer_exam_5');
  assert.ok(!d.buttons.some(b=>b.id==='buy' || b.id==='equipShop'));
  assert.equal(d.coins(),8); assert.equal(d.save.skin,'none');
  tap('backFinish');
  assert.equal(d.state,'finish');assert.equal(d.tower.tp.N,1);
  tap('double');await g.flush();g.step();
  assert.equal(d.coins(),8);assert.ok(d.buttons.some(b=>b.id==='double'));
  grantReward=true;
  tap('double');await g.flush();g.step();
  assert.equal(requests,2);assert.equal(d.coins(),8+original);
  assert.ok(!d.buttons.some(b=>b.id==='double'));
  tap('next');assert.equal(d.tower.tp.N,2);assert.equal(d.state,'play');
  const reloaded=makeEnv(ctx,{YaGames:sdk});
  await reloaded.boot();
  assert.equal(reloaded.dbg().coins(),61);assert.equal(reloaded.dbg().save.up.crust,1);
  assert.equal(reloaded.dbg().tower.tp.N,2);
}

(async()=>{
  const g=makeEnv(ctx),d=g.dbg();
  await g.boot();g.step();
  function button(id) {return d.buttons.find(b=>b.id===id);}
  function tap(id) {
    const b=button(id);assert.ok(b,'visible control: '+id);
    g.tap(b.x,b.y);g.step();
  }
  tap('sound');assert.equal(d.soundEnabled,false);assert.equal(g.store.get('teft_sound'),'off');
  d.muteAudio();d.unmuteAudio();assert.equal(d.soundEnabled,false);
  tap('sound');assert.equal(d.soundEnabled,true);
  assert.equal(d.tefaStrength(),0);assert.deepEqual([1,5,30,99,100].map(n=>d.suggestedStrength(n)),[0,6,31,29,31]);
  tap('language');assert.equal(d.lang,'en');tap('language');tap('language');
  assert.equal(d.lang,'ru');assert.equal(g.store.get('teft_language'),'ru');
  // A saved log earns the same prize as a live finish, including later editions.
  const old=d.migrate({v:4,tower:32,log:{4:{r:'S',t:40},5:{r:'A',t:30},10:{r:'S',t:90},30:{r:'S',t:120}}});
  assert.deepEqual(old.skins,['exam_10','exam_30']);
  const merged=d.mergeSaves(old,d.migrate({v:5,log:{5:{r:'S',t:80}},skin:'exam_5',equipRev:2}));
  assert.deepEqual(merged.skins,['exam_10','exam_30','exam_5']);assert.equal(merged.skin,'exam_5');

  d.save.worldSeed=42;
  const random=Math.random;
  try {
    Math.random=d.mulberry32(47);
    d.startTower(5);d.state='play';bot.climbLive(d);
  } finally {Math.random=random;}
  assert.equal(d.run.rating.letter,'S');
  for(let i=0;i<45;i++)g.step();
  assert.ok(d.run.foodEaten>=d.run.foodTotal*.8 && d.run.deaths===0);
  assert.ok(d.save.skins.includes('exam_5'));
  tap('shop');tap('shopLooks');tap('offer_exam_5');
  assert.ok(button('equipShop') && !button('buy'));tap('backFinish');
  tap('wearReward');assert.equal(d.save.skin,'exam_5');
  const wallet=d.coins();d.finishTower();assert.equal(wallet,d.coins());
  d.doubleCoins();const doubled=d.coins();d.doubleCoins();assert.equal(d.coins(),doubled);
  tap('home');assert.equal(d.state,'title');assert.equal(d.tower.tp.N,6);
  tap('wardrobe');tap('skinPrev');tap('wear');assert.equal(d.save.skin,'none');tap('backTitle');
  tap('shop');tap('buy');assert.equal(d.save.up.meat,1);assert.equal(d.ball.mass,5);
  tap('offer_charge');tap('buy');assert.equal(d.save.up.charge,1);assert.equal(d.ball.charges,4);assert.ok(!button('buy'));
  assert.equal(d.tefaStrength(),5);
  tap('shopLooks');tap('offer_bow');tap('buy');tap('equipShop');assert.equal(d.save.skin,'bow');assert.equal(d.tefaStrength(),5);
  const paid=d.save.spent;assert.ok(!button('buy'));tap('offer_exam_10');
  assert.ok(!button('equipShop') && !button('buy'));assert.equal(d.save.skin,'bow');
  tap('backTitle');
  const saved=JSON.parse(g.store.get('teft_save'));assert.equal(saved.spent,paid);assert.equal(saved.skin,'bow');
  d.startTower(10);d.state='play';d.finishTower();assert.equal(d.run.rating.letter,'A');assert.ok(!d.save.skins.includes('exam_10'));
  d.startTower(10);d.state='play';d.run.usedContinue=1;d.run.foodEaten=d.run.foodTotal;d.finishTower();
  assert.equal(d.run.rating.letter,'D');assert.ok(!d.save.skins.includes('exam_10'));
  for(const type of ['sauce','parsley']) {
    d.startTower(1);d.state='play';
    const p=d.tower.pickups.find(p=>p.kind===type);assert.ok(p);
    d.ball.x=p.x;d.ball.y=p.y;d.ball.vy=0;d.ball.onPlatform=null;
    d.resetPours(1e9);d.hazards.length=0;d.resetFlies();for(const it of d.items)it.dead=true;
    d.setCamY(p.y-350);d.ball.charges=0;
    const total=d.run.foodTotal;d.update(1/60);assert.ok(p.dead);assert.equal(total,d.items.length);assert.equal(d.run.foodEaten,0);
    if(type==='sauce') {
      const mass=d.ball.mass;assert.equal(d.run.shield,true);
      d.damage(1,'knife',p.x,p.y);assert.equal(d.ball.mass,mass);assert.equal(d.run.shield,false);
      d.run.invuln=0;d.damage(1,'knife',p.x,p.y);assert.equal(d.ball.mass,mass-1);
    } else {
      assert.equal(d.chargesMax(),5);assert.equal(d.ball.charges,1);assert.ok(d.jumpTo(p.x,p.y-180));
      d.state='title';const remaining=d.run.parsleyTime;d.update(1);assert.equal(d.run.parsleyTime,remaining);
      d.state='play';d.run.parsleyTime=.01;d.ball.charges=5;d.update(1/60);
      assert.equal(d.chargesMax(),4);assert.equal(d.ball.charges,4);
    }
  }
  for(const lang of ['ru','en','tr']) {
    d.setLang(lang);for(const k of ['exam.goal','exam.rule','exam.won','exam.missed','skin.chef','credited','pickup.sauce','pickup.parsley','up.meat'])
      assert.notEqual(d.T(k),k);
    await cosmeticsShelf(lang);
  }
  await finishShopAndReward();
  console.log('test_rewards ok');
})().catch(e=>{console.error(e);process.exitCode=1;});
