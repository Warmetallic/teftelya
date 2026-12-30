'use strict';
// Five independently saved choices, the award goals and their real menu routes.
const assert=require('node:assert/strict');
const makeEnv=require('./_env');
const noop=()=>{};
const ctx=new Proxy({},{get:(_,key)=>/Gradient$/.test(key)?()=>({addColorStop:noop}):noop});
const blank={head:'none',eyes:'none',mouth:'none',trail:'none',landing:'none'};
const complete={head:'berryCrown',eyes:'starSpecs',mouth:'royalWhiskers',trail:'trailStars',landing:'landSugar'};
const sample={v:6,tower:16,worldSeed:42,earned:3200,spent:795,up:{meat:1,crust:2},
  skins:['sprout','glasses','mustache'],skin:'glasses',bestFood:60,
  log:{5:{r:'S',t:71},10:{r:'S',t:91},15:{r:'S',t:81}}};
async function session(initial={},lang='ru'){
  const g=makeEnv(ctx,{width:390,height:548,touch:true,
    instrument:src=>src+'\nexpose({eat,get portrait(){return previewOutfit(fittingActive?(awardTab?awardPick:wardrobePick):null);}});'});
  g.store.set('teft_save',JSON.stringify({v:6,worldSeed:42,...initial}));
  await g.boot();
  const d=g.dbg();d.setLang(lang);
  const step=(n=1)=>{while(n-->0)g.step();};
  const button=id=>d.buttons.find(b=>b.id===id);
  function tap(id){
    const b=button(id);
    assert.ok(b,'missing '+id+' on '+d.state+': '+d.buttons.map(b=>b.id).join(','));
    const x=d.view.offX+b.x*d.view.scale,y=d.view.offY+b.y*d.view.scale;
    g.touch('pointerdown',x,y);g.touch('pointerup',x,y);step();
  }
  function regions(){
    for(const [i,b] of d.buttons.entries()){
      assert.equal(d.hitButton(b.x,b.y).id,b.id);
      for(const a of d.buttons.slice(0,i))
        assert.ok(Math.abs(a.x-b.x)*2>=a.w+b.w || Math.abs(a.y-b.y)*2>=a.h+b.h,a.id+' overlaps '+b.id);
    }
  }
  step();
  return {d,button,tap,step,regions,stored:()=>JSON.parse(g.store.get('teft_save'))};
}
async function locked(lang) {
  const {d,button,tap,regions}=await session({},lang);
  const original=d.snapshot();
  assert.deepEqual(d.awardItems(d.save),[]);
  tap('wardrobe');regions();
  for(const slot of d.SLOTS){
    tap('slot_'+slot);regions();
    assert.ok(button('whyLocked'));assert.ok(!button('wear'));
  }
  tap('whyLocked');regions();
  assert.equal(d.buttons.filter(b=>b.id.startsWith('award_')).length,12);
  for(const {id,key,slot} of d.AWARDS){
    tap('award_'+id);
    assert.equal(d.portrait[slot],id);
    for(const entry of ['award.'+key,'goal.'+key,'skin.'+id,'slot.'+slot,'category.'+slot])
      assert.notEqual(d.T(entry),entry);
    assert.ok(!button('wear')&&!button('removeItem'));
    assert.equal(d.equipSkin(id),false);
  }
  tap('backTitle');assert.equal(d.state,'title');
  assert.deepEqual(d.snapshot(),original,'looking at a locked item must not grant or equip it');
}
async function mix() {
  const {d,tap,regions,stored,button}=await session(sample);
  const wallet=()=>[d.coins(),d.tefaStrength(),d.save.skins.slice(),d.save.cp,d.save.tower];
  const before=wallet();
  assert.deepEqual(d.save.outfit,{...blank,eyes:'glasses'});
  assert.equal(d.awardItems(d.save).length,9);
  tap('awards');regions();
  for(const [slot,id] of Object.entries(complete)){
    tap('award_'+id);tap('wear');
    assert.equal(d.save.outfit[slot],id);
    assert.ok(button('removeItem'));
  }
  assert.deepEqual(stored().outfit,complete);
  assert.equal(stored().seenAwards.length,9);
  tap('outfitTab');tap('slot_eyes');tap('wearItem_glasses');
  const changed={...complete,eyes:'glasses'};
  assert.deepEqual(d.portrait,changed);
  assert.deepEqual(d.save.outfit,complete);
  tap('wear');assert.deepEqual(d.save.outfit,changed);
  tap('removeItem');assert.deepEqual(d.portrait,{...changed,eyes:'none'});
  tap('wearItem_starSpecs');tap('wear');tap('slot_trail');
  const grid=()=>d.buttons.filter(b=>b.id.startsWith('wearItem_')).map(b=>b.id);
  const old=grid();
  tap('wearItem_trailFrost');tap('wear');assert.deepEqual(grid(),old,'tiles stay put when selected');
  tap('clearOutfit');assert.deepEqual(d.portrait,blank);
  assert.deepEqual(stored().outfit,blank);
  assert.deepEqual(wallet(),before,'dressing up never grants money, power or tower progress');
}
async function goals(){
  const {d,tap,button,stored}=await session({earned:4000});
  tap('shop');
  for(let i=1;i<=3;i++){
    tap('buy');
    assert.equal(d.awardItems(d.save).includes('trailHoney'),i===3);
  }
  tap('awards');tap('wear');tap('backShop');assert.equal(d.save.outfit.trail,'trailHoney');
  tap('shopLooks');
  for(const id of ['sprout','bow','cherry']){
    tap('offer_'+id);tap('buy');
    assert.equal(d.awardItems(d.save).includes('royalWhiskers'),id==='cherry');
    assert.ok(!button('buy'));
  }
  tap('awards');tap('wear');tap('backShop');
  assert.equal(stored().outfit.mouth,'royalWhiskers');
  assert.deepEqual(stored().skins,['sprout','bow','cherry']);
  const old=d.migrate({...sample,bestFood:undefined});
  assert.deepEqual(d.awardItems(old),d.AWARDS.slice(0,9).map(a=>a.id).filter(id=>id!=='landSugar'));
  assert.equal(d.awardProgress(old).master,3);
  old.log[15].r='A';
  assert.equal(d.awardProgress(old).grades,3);
  assert.equal(d.awardItems(old).includes('berryCrown'),false);
  old.log[10].r='B';assert.equal(d.awardItems(old).includes('starSpecs'),false);
}
async function dailyAwards(){
  const ids=['trailHearts','landCitrus','pancakeHat'];
  const daily={};
  for(let n=1;n<=7;n++){
    daily[20500+n*2]=4000+n;
    const {d,tap,button,regions,stored}=await session({daily});
    const unlocked=ids.slice(0,n===7?3:n>=3?2:1);
    assert.deepEqual(d.awardItems(d.save),unlocked);
    tap('awards');regions();
    for(const id of ids){
      tap('award_'+id);regions();
      assert.equal(!!button('wear'),unlocked.includes(id));
      if(button('wear'))tap('wear');
    }
    assert.deepEqual(stored().daily,daily);
    assert.equal(d.coins(),0);assert.equal(d.save.tower,1);
    assert.deepEqual(stored().seenAwards,unlocked);
    assert.deepEqual(stored().outfit,{...blank,trail:ids[0],landing:unlocked[1]||'none',head:unlocked[2]||'none'});
  }
}
async function finish(){
  const {d,tap,button,step,stored}=await session({tower:2,log:{1:{r:'B',t:71}}});
  tap('play');d.finishTower();step(42);
  assert.deepEqual(d.run.awards,['trailFrost']);
  const coins=d.coins();
  tap('awards');tap('wear');tap('backFinish');
  assert.equal(d.save.outfit.trail,'trailFrost','new award has priority over earlier unread ones');
  assert.ok(!button('awards')&&button('double'));
  d.finishTower();assert.equal(d.coins(),coins);
  for(const n of [59,60,61,42]){
    d.startTower(5,0,true);d.state='play';d.run.foodEaten=n;
    assert.ok(d.run.foodTotal>=n);
    d.finishTower();step(42);
    assert.equal(d.run.awards.includes('landSugar'),n===60,'only the first finish reaching 60');
    assert.equal(d.coins(),coins,'retakes pay no coins');
  }
  assert.equal(stored().bestFood,61);
}
async function pickupClearance(){
  const {d}=await session({...sample,outfit:complete});
  d.state='play';
  for(const [x,vx] of [[38,180],[240,180],[240,-180],[442,-180]]){
    d.resetFx();
    Object.assign(d.ball,{x,vx});
    d.eat({x,y:d.ball.y,kind:'meat'});
    const t=d.texts.find(t=>t.str.startsWith('+'));
    assert.ok(t && t.behind && Math.abs(t.x-x)-t.half>=d.ball.r,'amount clears the face at '+x);
    assert.ok(t.x-t.half>=8 && t.x+t.half<=472,'amount stays inside the playfield');
    assert.ok(d.particles.length && d.particles.every(p=>p.behind),'food stays behind the outfit');
  }
}
async function motion(wear){
  const {d}=await session({...sample,tower:3,outfit:wear?complete:blank});
  d.startTower(1);d.state='play';
  assert.ok(d.jumpTo(240,d.ball.y-180));
  const trace=[];let trail=false,landing=false;
  for(let i=0;i<110;i++){
    d.update(1/60);
    const {x,y,vx,vy,onPlatform,mass,charges}=d.ball;
    trace.push([x,y,vx,vy,onPlatform,mass,charges]);
    if(d.run.outfitFx?.marks.length)trail=true;
    if(d.run.outfitFx?.landing)landing=true;
  }
  assert.equal(trail,wear);assert.equal(landing,wear);
  assert.ok(!d.run.outfitFx,'idle Tefa leaves no marks');
  return trace;
}
(async()=>{
  for(const lang of ['ru','en','tr'])await locked(lang);
  await mix();await goals();await dailyAwards();await finish();await pickupClearance();
  assert.deepEqual(await motion(true),await motion(false),'the outfit cannot change a jump');
  console.log('test_outfits ok');
})().catch(err=>{console.error(err);process.exitCode=1;});
