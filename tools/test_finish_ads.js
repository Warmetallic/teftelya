'use strict';
// Exercise the real finish/wardrobe UI against controllable SDK callbacks.
// No browser, ad network, real player or real storage is involved.
const assert=require('node:assert/strict');
const makeEnv=require('./_env');
const noop=()=>{};
const ctx=new Proxy({}, {get:(_,k)=>/Gradient$/.test(k)?()=>({addColorStop:noop}):noop});

async function session(cloud={}) {
  const events={},rewarded=[],interstitials=[];
  const player={isAuthorized:()=>true,getData:async()=>structuredClone(cloud),
    setData:async data=>Object.assign(cloud,structuredClone(data))};
  const sdk={
    on:(key,handler)=>{events[key]=handler;},
    getStorage:async()=>global.localStorage,getPlayer:async()=>player,
    adv:{showRewardedVideo:({callbacks})=>rewarded.push(callbacks),
      showFullscreenAdv:({callbacks})=>interstitials.push(callbacks)}
  };
  const g=makeEnv(ctx,{width:390,height:548,touch:true,YaGames:{init:async()=>sdk},
    instrument:s=>s+'\nexpose({setSessionTime(value){sessionT=value;},get lastAd(){return lastAdAt;}});'});
  await g.boot();
  const d=g.dbg();
  const frame=(count=1)=>{while(count-->0)g.step();};
  const button=id=>d.buttons.find(b=>b.id===id);
  function tap(id){
    const b=button(id);assert.ok(b,id+' missing on '+d.state);
    const x=d.view.offX+b.x*d.view.scale,y=d.view.offY+b.y*d.view.scale;
    g.touch('pointerdown',x,y);g.touch('pointerup',x,y);frame();
  }
  async function settle(){await g.flush(2);frame();}
  function result(){d.setRunCoins(23);d.finishTower();frame(43);}
  frame();
  return {d,g,sdk,events,rewarded,interstitials,tap,button,settle,result,frame};
}

async function finishReward(){
  const cloud={};
  const {d,g,events,rewarded,tap,button,settle,result,frame,interstitials}=await session(cloud);
  tap('play');result();
  const original=d.run.runCoins;
  assert.equal(original,53);
  tap('awards');tap('wear');tap('outfitTab');tap('slot_landing');tap('backFinish');
  assert.equal(d.save.outfit.landing,'landFlour');
  assert.ok(button('double')&&!button('awards'));
  tap('shop');tap('buy');tap('shopLooks');tap('wardrobe');tap('backShop');tap('backFinish');
  const balance=d.coins();
  assert.equal(balance,8);
  assert.equal(d.run.runCoins,original);
  tap('double');tap('double');tap('next');g.key('Space');
  assert.equal(rewarded.length,1);assert.equal(d.state,'finish');
  assert.ok(d.adBusy&&d.audioMuted&&!d.YG.gameplayActive);
  const closed=rewarded[0];
  closed.onClose();closed.onRewarded();closed.onClose();await settle();
  assert.equal(d.coins(),balance);assert.ok(button('double'));
  tap('double');rewarded[1].onError();await settle();
  assert.equal(d.coins(),balance);assert.ok(button('double'));
  d.setSessionTime(200);
  tap('double');
  const paid=rewarded[2];
  g.fire('blur');events.game_api_pause();g.hide();frame(4);
  paid.onRewarded();paid.onRewarded();closed.onRewarded();
  assert.equal(d.coins(),balance,'defer credit until the ad closes');
  paid.onClose();paid.onClose();paid.onError();await settle();
  assert.ok(d.paused&&d.audioMuted&&!d.adBusy);
  g.show();g.fire('focus');assert.ok(d.paused,'SDK still owns the pause');
  events.game_api_resume();frame();
  assert.equal(d.state,'finish');assert.ok(!d.audioMuted&&!d.YG.gameplayActive);
  assert.equal(d.coins(),balance+original);assert.equal(d.run.runCoins,original*2);
  assert.ok(d.run.usedDouble&&!button('double'));
  const stored=JSON.parse(g.store.get('teft_save'));
  assert.equal(stored.earned-stored.spent,balance+original);
  assert.equal(cloud.earned-cloud.spent,balance+original);
  tap('next');assert.equal(interstitials.length,0);
  assert.equal(d.state,'play');assert.equal(d.tower.tp.N,2);
  paid.onRewarded();paid.onClose();await settle();
  assert.equal(d.coins(),balance+original);assert.equal(d.run.runCoins,0);
  const reload=await session(cloud);
  assert.equal(reload.d.coins(),balance+original);
  assert.equal(reload.d.save.outfit.landing,'landFlour');
  assert.equal(reload.d.save.up.crust,1);assert.equal(reload.d.tower.tp.N,2);
}

async function interstitialInterval(){
  const {d,g,tap,result,settle,interstitials}=await session();
  tap('play');result();
  d.setSessionTime(179.99);tap('next');
  assert.equal(interstitials.length,0);
  result();d.setSessionTime(180);tap('next');
  assert.equal(interstitials.length,1);assert.ok(d.adBusy);
  g.hide();g.show();interstitials[0].onClose(true);await settle();
  assert.ok(d.awaitTap&&d.audioMuted&&!d.YG.gameplayActive);
  const charges=d.ball.charges;g.tap(180,300);assert.equal(d.ball.charges,charges);
  assert.ok(!d.awaitTap&&!d.audioMuted&&d.YG.gameplayActive);
  result();d.setSessionTime(359.99);tap('next');
  assert.equal(interstitials.length,1);
  result();d.setSessionTime(360);tap('next');
  assert.equal(interstitials.length,2);
  interstitials[1].onError();interstitials[1].onClose(true);await settle();
  assert.equal(d.lastAd,180,'an unsuccessful attempt is not a display');
  assert.equal(d.state,'play');assert.equal(d.tower.tp.N,5);
}

async function cancelledVideo(){
  const {d,rewarded,tap,result,button,settle,interstitials}=await session();
  tap('play');result();d.setSessionTime(185);
  const balance=d.coins();
  tap('double');rewarded[0].onOpen?.();rewarded[0].onClose();await settle();
  assert.equal(d.coins(),balance);assert.ok(button('double'));
  tap('next');
  assert.equal(interstitials.length,0,'avoid two ads back to back after watching part of a video');
  assert.equal(d.state,'play');
}

async function retryContinue(){
  const {d,g,sdk,tap,button,events,rewarded,settle,frame}=await session();
  tap('sound');tap('play');d.die('fall');frame(45);
  const request=sdk.adv.showRewardedVideo;
  sdk.adv.showRewardedVideo=()=>{throw new Error('SDK unavailable');};
  tap('continue');await settle();
  assert.ok(button('continue')&&!d.adBusy);
  assert.equal(d.lastAd,0,'no cooldown for a request that never opened');
  sdk.adv.showRewardedVideo=request;
  tap('continue');rewarded[0].onClose();await settle();
  assert.ok(button('continue'));assert.equal(d.run.usedContinue,0);
  rewarded[0].onOpen();assert.equal(d.lastAd,0,'ignore stale callbacks');
  tap('continue');rewarded[1].onOpen();events.game_api_pause();
  g.hide();g.show();events.game_api_resume();
  rewarded[1].onRewarded();rewarded[1].onClose();await settle();
  assert.equal(d.run.usedContinue,1);
  assert.ok(d.awaitTap&&d.audioMuted&&!d.YG.gameplayActive);
  const pos=d.ball.y,charges=d.ball.charges;
  frame(10);assert.equal(d.ball.y,pos);
  g.tap(180,300);assert.equal(d.ball.charges,charges);
  assert.ok(d.YG.gameplayActive&&!d.soundEnabled,'manual mute survives the ad');
  d.die('fall');frame(45);assert.ok(!button('continue'));
}

async function offlineTransition(){
  const {d,g,tap,result,interstitials,settle}=await session();
  tap('play');result();d.setSessionTime(185);tap('next');
  g.fire('offline');await settle();
  assert.equal(d.adBusy,false,'loss of connection before opening must release the transition');
  assert.ok(!d.audioMuted&&d.YG.gameplayActive);
  assert.equal(d.state,'play');assert.equal(d.lastAd,0);
  interstitials[0].onClose(true);await settle();
  assert.equal(d.tower.tp.N,2,'stale close must not advance twice');
}

async function connectionBeforeVideo(){
  const {d,g,tap,result,rewarded,settle,button,frame}=await session();
  tap('play');result();const before=d.coins();
  tap('double');g.fire('offline');await settle();
  assert.equal(d.adBusy,false);
  rewarded[0].onRewarded();rewarded[0].onClose();await settle();
  assert.equal(d.coins(),before);
  navigator.onLine=false;frame();
  assert.ok(!button('double'));
  assert.deepEqual(await d.YG.showRewarded(),{rewarded:false});
  assert.equal(rewarded.length,1);
  navigator.onLine=true;frame();
  tap('double');rewarded[1].onOpen();g.fire('offline');await settle();
  assert.ok(d.adBusy,'an already visible video keeps ownership of the pause until close or error');
  rewarded[1].onError();await settle();
  assert.ok(!d.adBusy && button('double'));
  assert.equal(d.coins(),before);
}

async function missingSdk(){
  // A hosted build must not give free rewards when the SDK fails at boot.
  const g=makeEnv(ctx);
  global.location={protocol:'https:',hostname:'example.invalid',search:''};
  try {
    await g.boot();const d=g.dbg();
    assert.ok(d.YG.isMock);
    assert.deepEqual(await d.YG.showRewarded(),{rewarded:false});
    assert.deepEqual(await d.YG.showInterstitial(),{shown:false});
    d.state='play';d.finishTower();d.finishScreen(true);
    assert.ok(!d.buttons.some(b=>b.id==='double'));
    d.startTower(1);d.state='play';d.die('fall');d.deadScreen(true);
    assert.ok(!d.buttons.some(b=>b.id==='continue'));
  } finally {delete global.location;}
}

(async()=>{
  for(const test of [finishReward,interstitialInterval,offlineTransition,connectionBeforeVideo,missingSdk,cancelledVideo,retryContinue]){
    try{await test();console.log(test.name+' ok');}
    catch(e){console.error(e);process.exitCode=1;}
  }
})();
