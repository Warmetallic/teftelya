'use strict';
// node tools/shot_daily.js — one completed local race, plus a separate SDK fixture.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {createCanvas}=require('canvas');
const makeEnv=require('./_env');
const {loadArt}=require('./_art');
const {climbByTouch}=require('./playtest_first_five');
const out=path.resolve(__dirname,'../shots/daily');
fs.mkdirSync(out,{recursive:true});
const date=Date.UTC(2026,11,30,13,16,42),day=Math.floor(date/86400000);
const snapshot=(name,c)=>fs.writeFileSync(path.join(out,name+'.png'),c.toBuffer());
function sheet(frames) {
  const width=frames.reduce((n,f)=>n+f.width,0)+12*(frames.length-1);
  const c=createCanvas(width,Math.max(...frames.map(f=>f.height))),ctx=c.getContext('2d');
  ctx.fillStyle='#13201e';ctx.fillRect(0,0,width,c.height);
  let x=0;
  for (const f of frames) {ctx.drawImage(f,x,0);x+=f.width+12;}
  return c;
}
function testSdk(lang) {
  const ceiling=(day-Date.UTC(2026,0,1)/86400000+2)*100000;
  const entry=(rank,cs,publicName)=>({rank,score:ceiling-cs,player:{publicName}});
  const profile={v:6,tower:2,worldSeed:42,daily:{[day-2]:3029,[day-1]:3110,[day]:2858}};
  const player={isAuthorized:()=>true,getData:async()=>profile,setData:async()=>{}};
  return {init:async()=>({
    environment:{i18n:{lang}},getStorage:async()=>global.localStorage,getPlayer:async()=>player,
    serverTime:()=>date+performance.now(),on:()=>{},
    leaderboards:{getEntries:async()=>({userRank:42,entries:[
      entry(1,1827,'Лимон'),entry(2,1891,'Mina'),entry(3,1940,''),
      entry(4,2086,'ÇikolatalıPankekSevenOyuncu'),entry(5,2102,'Ириска'),
      entry(42,2858,'Тестовый профиль'),
    ]})},
  })};
}
async function lobby(lang,width,height,withBoard=false) {
  const canvas=createCanvas(width,height);
  const game=makeEnv(canvas.getContext('2d'),{width,height,lang,touch:true,
    YaGames:withBoard?testSdk(lang):undefined,
    // Preserve the actual frame loop, controls and simulation. Skip painting only
    // the frames between snapshots, since baking all intermediate frames is slow.
    instrument:src=>`const Date=class extends globalThis.Date {
      static now(){return ${date}+performance.now();}
    };\n`+src+`
      const paintFrame=draw;
      let skipPaint=false;
      draw=()=>{if(!skipPaint)paintFrame();};
      expose({paintFrame,skipPaint(v){skipPaint=v;}});
    `});
  global.document.createElement=()=>createCanvas(1,1);
  global.setInterval=()=>0;global.clearInterval=()=>{};
  const d=game.dbg();
  function frame() {
    const c=createCanvas(width,height);
    c.getContext('2d').drawImage(canvas,0,0);
    return c;
  }
  function tap(id) {
    const b=d.buttons.find(b=>b.id===id);
    assert.ok(b,id+' missing on '+d.state);
    const {offX,offY,scale}=d.view,x=offX+b.x*scale,y=offY+b.y*scale;
    game.touch('pointerdown',x,y);game.touch('pointerup',x,y);game.step();
  }
  function checkButtons() {
    const {offX,offY,scale}=d.view;
    for(const [i,b] of d.buttons.entries()) {
      assert.equal(d.hitButton(b.x,b.y).id,b.id);
      assert.ok(offX+(b.x-b.w/2)*scale>=0 && offX+(b.x+b.w/2)*scale<=width,b.id+' outside width');
      assert.ok(offY+(b.y-b.h/2)*scale>=0 && offY+(b.y+b.h/2)*scale<=height,b.id+' outside height');
      for(const a of d.buttons.slice(0,i))
        assert.ok(Math.abs(a.x-b.x)*2>=a.w+b.w || Math.abs(a.y-b.y)*2>=a.h+b.h,a.id+' overlaps '+b.id);
    }
  }
  await loadArt(d);await game.boot();game.step();checkButtons();
  assert.equal(d.dailyClock().day,day);
  assert.equal(d.T('daily.title'),{ru:'Башня дня',en:'Daily Tower',tr:'Günün Kulesi'}[lang]);
  snapshot((withBoard?'test-title-':'title-')+lang,canvas);
  tap('daily');await game.flush();game.step();checkButtons();
  const data=d.dailyView.board;
  if(withBoard) {
    assert.equal(data.status,'ok');assert.equal(data.rows.length,5);assert.equal(data.mine?.rank,42);
    assert.equal(data.mine.cs,d.save.daily[day]);
  } else {
    assert.equal(data.status,'offline');assert.equal(data.rows.length,0);assert.equal(data.mine,null);
  }
  return {game,d,frame,tap,checkButtons};
}
async function preview() {
  const {game,d,frame,tap,checkButtons}=await lobby('ru',480,854);
  const start=frame();snapshot('lobby',start);
  tap('dailyPlay');await game.flush();game.step();
  assert.equal(d.run.time,0);snapshot('start',frame());
  const live=Object.create(d);
  let playing;
  d.skipPaint(true);
  live.update=()=>{
    game.step();
    assert.notEqual(d.state,'dead','The touch route did not reach the roof');
    // At 12.4 s this jump shows the route, food, an icicle and the charged power.
    if(!playing && d.run.time>=12.4) {
      d.paintFrame();playing=frame();
    }
  };
  const result=climbByTouch(game,live,{skipMenus:true});
  assert.equal(result.state,'finish');assert.equal(result.retries,0);
  assert.ok(playing);assert.deepEqual(d.run.awards,['trailHearts']);
  assert.equal(d.save.daily[day],d.run.dailyCs);
  for(let i=0;i<45;i++)game.step();
  await game.flush();d.skipPaint(false);game.step();checkButtons();
  assert.ok(d.buttons.some(b=>b.id==='dailyWear'));
  const finish=frame();
  snapshot('play',playing);snapshot('finish',finish);
  snapshot('preview',sheet([start,playing,finish]));
  console.log('Local touch route, '+d.run.daily.theme+', '+d.dailyTime(d.run.dailyCs)+', '+d.run.awards[0]);
}
(async()=>{
  await preview();
  const rows=[];
  for(const lang of ['ru','en','tr']) {
    const game=await lobby(lang,320,568,true);
    const frame=game.frame();rows.push(frame);snapshot('test-board-'+lang,frame);
  }
  snapshot('test-boards',sheet(rows));
  console.log('shots/daily/preview.png · test-boards.png (mock SDK only, rank 42, RU EN TR)');
})().catch(err=>{console.error(err);process.exitCode=1;});
