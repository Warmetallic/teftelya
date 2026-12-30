// Изолированный тест собранной игры: общий тестовый игрок, разный localStorage и движок на каждом шаге.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const vm = require('node:vm');
const {profiles,root} = require('./mobile');

async function serveBuild() {
  const dist = path.join(root,'dist');
  await fs.access(path.join(dist,'index.html'));
  const server = http.createServer(async (req,res)=>{
    const file = new URL(req.url,'http://localhost').pathname;
    if (file==='/sdk.js') { res.writeHead(200,{'Content-Type':'text/javascript'});res.end();return; }
    if (file!=='/' && file!=='/shop-preview.html' && file!=='/outfit-preview.html' && file!=='/exam-preview.html' && !/^\/assets\/[\w./-]+$/.test(file)) {res.writeHead(404).end();return;}
    const target = path.resolve(dist,'.'+(file==='/'?'/index.html':file));
    if (!target.startsWith(dist+path.sep)) {res.writeHead(404).end();return;}
    try {
      const data=await fs.readFile(target);
      const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg'};
      res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});
      res.end(data);
    } catch {res.writeHead(404).end();}
  });
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
  return server;
}

const labels = {
  ru:['Играть','В меню','Продолжить башню','Магазин','Следующая башня'],
  en:['Play','Main menu','Resume tower','Shop','Next tower'],
  tr:['Oyna','Ana menü','Kuleye devam et','Mağaza','Sonraki kule'],
};
let cloud;
async function testPhone(name,url,bot,language) {
  const incoming=structuredClone(cloud);
  const [play,menu,resume,shop,next]=labels[language];
  const {engine,device}=profiles[name], browser=await engine.launch();
  try {
    const context=await browser.newContext({...device,locale:'ru-RU'});
    await context.exposeFunction('readTestProfile',()=>structuredClone(cloud));
    await context.exposeFunction('writeTestProfile',data=>{ cloud=data; });
    await context.addInitScript(()=>{
      window.YaGames={init:async()=>({
        getStorage:async()=>localStorage,
        getPlayer:async()=>({isAuthorized:()=>true,getData:readTestProfile,setData:writeTestProfile}),
        features:{LoadingAPI:{ready:()=>{window.readyMs=Math.round(performance.now());}}},
        adv:{showRewardedVideo:({callbacks})=>{
          callbacks.onOpen();
          if(window.testRewardEnabled) { callbacks.onRewarded(); callbacks.onRewarded(); }
          callbacks.onClose();
          callbacks.onClose();
        }},
      })};
      addEventListener('pointerdown',e=>{window.touchVerified=e.isTrusted && e.pointerType==='touch';},true);
    });
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    async function ready() {
      await page.waitForFunction(()=>window.readyMs!==undefined && __dbg.state==='title');
      return page.evaluate(()=>window.readyMs);
    }
    async function tapButton(id) {
      await page.waitForFunction(id=>__dbg.buttons.some(b=>b.id===id),id);
      const [x,y]=await page.evaluate(id=>{
        const {buttons,view}=__dbg,b=buttons.find(b=>b.id===id);
        return [view.offX+b.x*view.scale,view.offY+b.y*view.scale];
      },id);
      await page.touchscreen.tap(x,y);
    }
    const wallet=()=>page.evaluate(()=>__dbg.coins());
    const screenshot=type=>page.screenshot({path:path.join(root,'shots',name+'_'+type+(language==='ru'?'':'_'+language)+'.png'),scale:'css'});
    const label=(id,expected)=>page.waitForFunction(([id,expected])=>__dbg.buttons.some(b=>b.id===id && b.label===expected),[id,expected]);
    await page.goto(url);
    const first=await ready();
    assert.deepEqual(await page.evaluate(()=>[innerWidth,innerHeight]),[device.viewport.width,device.viewport.height]);
    const startTower=await page.evaluate(()=>__dbg.tower.tp.N);
    if(name==='iphone') {
      assert.equal(startTower,2);
      assert.equal(Object.keys(incoming.daily).length,1);
      assert.deepEqual(await page.evaluate(()=>__dbg.save.daily),incoming.daily);
      assert.equal(await page.evaluate(()=>__dbg.save.outfit.trail),'trailHearts');
      assert.equal(await wallet(),incoming.earned-incoming.spent);
      assert.ok(Object.values(incoming.up).some(level=>level>0));
      assert.deepEqual(await page.evaluate(()=>__dbg.save.up),incoming.up);
      assert.equal(await page.evaluate(()=>__dbg.run.cp),1);
      assert.equal(await page.evaluate(()=>__dbg.save.outfit.landing),'landFlour');
      assert.deepEqual(await page.evaluate(()=>__dbg.save.log),incoming.log);
      assert.deepEqual(await page.evaluate(()=>__dbg.save.seenAwards),incoming.seenAwards);
    }
    for(let i=0;i<2 && await page.evaluate(()=>__dbg.lang)!==language;i++) await tapButton('language');
    await label('play',play);
    if (language==='ru') {
      // Foley and jumps share 44100 Hz. Compare the actual PCM of both approved jumps.
      const source=await fs.readFile(path.join(root,'src','jump-samples.js'),'utf8');
      const jumps=Object.entries(vm.runInNewContext(source+'\nDOUGH_JUMPS'));
      await page.evaluate(encoded=>{
        const jumps=encoded.map(([name,data])=>[name,new DataView(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer)]);
        function identify(buffer) {
          const samples=buffer.getChannelData(0);
          for (const [name,bytes] of jumps) {
            if (bytes.byteLength!==2*samples.length) continue;
            if (samples.every((v,i)=>v===bytes.getInt16(2*i,true)/32768)) return name;
          }
          return 'foley';
        }
        window.scoreNotes=0; window.loopCount=0; window.effectSamples=[]; window.unexpectedSamples=[]; window.toneCount=0;
        const oscillatorStart=OscillatorNode.prototype.start;
        OscillatorNode.prototype.start=function(...args) {
          window.toneCount++;
          return oscillatorStart.apply(this,args);
        };
        const start=AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start=function(...args) {
          if (this.loop) window.loopCount++;
          else if (this.buffer?.sampleRate===22050) {
            window.scoreNotes++; window.scoreContext=this.context;
          } else if (this.buffer?.sampleRate===44100 && this.buffer.numberOfChannels===1) {
            window.effectSamples.push(identify(this.buffer));
          } else window.unexpectedSamples.push(this.buffer?.sampleRate);
          return start.apply(this,args);
        };
      },jumps);
      await tapButton('shop');
      await page.waitForFunction(()=>window.scoreNotes>0 && scoreContext.state==='running');
      await tapButton('shopLooks');
      const taps=await page.evaluate(()=>toneCount);
      await tapButton('offer_cherry');
      assert.ok(await page.evaluate(before=>toneCount>before,taps),'Accessory selection should sound before purchase');
      await tapButton('backTitle');
      const shopNotes=await page.evaluate(()=>scoreNotes);
      await tapButton('play');
      await page.waitForFunction(n=>window.scoreNotes>=n+5 && scoreContext.state==='running',shopNotes);
      const jumpAudio=await page.evaluate(()=>{
        const w=__dbg.worldView;
        return {x:w.offX+150*w.scale,y:w.offY+(w.height-65)*w.scale};
      });
      // Count only sounds started during each press, excluding trap and pickup cues between frames.
      for (const kind of ['ground','air']) {
        await page.evaluate(()=>{
          window.addEventListener('pointerdown',()=>{
            const {charges}=__dbg.ball, tones=toneCount, noise=loopCount, count=effectSamples.length;
            window.addEventListener('pointerdown',()=>{
              window.lastJump={used:charges-__dbg.ball.charges, tones:toneCount-tones,
                noise:loopCount-noise, samples:effectSamples.slice(count)};
            },{once:true});
          },{capture:true,once:true});
        });
        await page.touchscreen.tap(jumpAudio.x,jumpAudio.y);
        assert.deepEqual(await page.evaluate(()=>window.lastJump),{used:1,tones:0,noise:0,samples:[kind]},
          'Each jump plays only its own dough recording');
      }
      assert.deepEqual(await page.evaluate(()=>unexpectedSamples),[], 'Unexpected audio on jump');
      await page.touchscreen.tap(device.viewport.width/2,await page.evaluate(()=>__dbg.worldView.offY+33*__dbg.worldView.scale));
      await page.waitForFunction(()=>__dbg.awaitTap && scoreContext.state==='suspended');
      await tapButton('pauseMenu');
      await label('play',resume);
      const pausedNotes=await page.evaluate(()=>window.scoreNotes);
      await tapButton('play');
      await page.waitForFunction(n=>window.scoreNotes>n && scoreContext.state==='running',pausedNotes);
      await page.reload(); await ready(); await label('play',play);
    }
    await tapButton('sound');
    assert.equal(await page.evaluate(()=>__dbg.soundEnabled),false);
    await page.reload();
    const repeat=await ready();
    await label('play',play);
    assert.equal(await page.evaluate(()=>__dbg.soundEnabled),false);
    await tapButton('play');
    const compact={width:device.viewport.width,height:Math.round(device.viewport.width*1.41)};
    await page.setViewportSize(compact);
    await page.waitForFunction(()=>__dbg.worldView.offX===0 && __dbg.worldView.scale*480===innerWidth && __dbg.view.winH===innerHeight);
    const pad=await page.evaluate(()=>{
      const w=__dbg.worldView;
      return {x:w.offX+190*w.scale,y:w.offY+(w.height-70)*w.scale};
    });
    if (name==='android') {
      const finger=await context.newCDPSession(page);
      const point={x:pad.x,y:pad.y};
      const plate=await page.evaluate(()=>{
        const {tower,platforms,ball}=__dbg;
        const p=platforms.find(p=>p.id===tower.path[1]);
        return {id:p.id,x:p.x,dir:Math.sign(p.x-ball.x)};
      });
      const move=x=>finger.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:pad.y}]});
      await finger.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
      assert.ok(await page.evaluate(()=>__dbg.ball.onPlatform===null && __dbg.ball.charges===__dbg.chargesMax()-1));
      await move(pad.x+plate.dir*30);
      await page.waitForFunction(p=>p.dir*(p.x-__dbg.ball.x)<23,plate,{timeout:3500,polling:'raf'});
      await move(pad.x);
      if (language==='ru') await screenshot('touch_jump');
      await page.waitForFunction(id=>__dbg.ball.onPlatform===id,plate.id,{timeout:3500});
      assert.ok(await page.evaluate(()=>__dbg.ball.charges===__dbg.chargesMax()));
      const landedX=await page.evaluate(()=>__dbg.ball.x);
      await move(pad.x-plate.dir*30);
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      assert.deepEqual(await page.evaluate(()=>[__dbg.ball.onPlatform,__dbg.ball.x,__dbg.ball.vx]),
        [plate.id,landedX,0], 'Dragging after landing must not move Tefa');
      await finger.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await finger.detach();
      await page.touchscreen.tap(pad.x,pad.y);
    } else {
      await page.touchscreen.tap(pad.x,pad.y);
      assert.equal(await page.evaluate(()=>__dbg.ball.vx),0);
    }
    assert.ok(await page.evaluate(()=>touchVerified && __dbg.ball.onPlatform===null && __dbg.ball.charges<__dbg.chargesMax()));
    const chargesBeforeResume = await page.evaluate(async () => {
      window.dispatchEvent(new Event('blur'));
      const {time} = __dbg.run, {charges} = __dbg.ball;
      window.dispatchEvent(new Event('focus'));
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      if (!__dbg.awaitTap || !__dbg.audioMuted || __dbg.YG.gameplayActive || __dbg.run.time !== time)
        throw new Error('Игра должна ждать касания после возврата в окно');
      return charges;
    });
    await label('pauseMenu',menu);
    if (name==='iphone' && language==='ru') await screenshot('pause_menu');
    await tapButton('pauseMenu');
    await label('shop',shop);
    await tapButton('shop');
    const beforePreview = await wallet();
    await tapButton('shopLooks');
    await tapButton('looksSpecial');
    await tapButton('offer_beanie');
    await page.waitForFunction(()=>__dbg.buttons.some(b=>b.id==='offer_teacup'));
    assert.equal(await wallet(),beforePreview);
    if(name==='iphone' && language==='ru') await screenshot('hat_preview');
    await tapButton('offer_dragon');
    await tapButton('tryPose');
    await tapButton('offer_exam_5');
    await page.waitForFunction(()=>__dbg.buttons.some(b=>b.id==='offer_pilot'));
    assert.equal(await page.evaluate(()=>__dbg.buttons.some(b=>b.id==='buy' || b.id==='equipShop')),false);
    assert.equal(await wallet(),beforePreview);
    if (name==='iphone' && language==='ru') await screenshot('cosmetics_shelf');
    await tapButton('backTitle');
    await label('play',resume);
    const resumeY = await page.evaluate(() => {
      const {buttons, view} = __dbg;
      return view.offY + buttons.find(b => b.id === 'play').y * view.scale;
    });
    assert.ok(Math.abs(resumeY - compact.height / 2) < 0.5, 'кнопка продолжения по центру окна');
    await tapButton('play');
    assert.deepEqual(await page.evaluate(()=>[__dbg.ball.charges,__dbg.YG.gameplayActive,__dbg.soundEnabled]),[chargesBeforeResume,true,false]);
    await page.addScriptTag({content:'{const module={exports:{}};'+bot+'\nwindow.mobileBot=module.exports;}'});
    for(let n=startTower;n<=(name==='android'?1:5);n++) {
      if(n===5) {
        const pause=await page.evaluate(()=>{const w=__dbg.worldView;return [innerWidth/2,w.offY+33*w.scale];});
        await page.touchscreen.tap(...pause);
        await page.waitForFunction(()=>__dbg.awaitTap);
        await screenshot('exam_pause');
        await page.touchscreen.tap(...pause);
      }
      const outcome=await page.evaluate(()=>mobileBot.climbLive(__dbg));
      assert.equal(outcome.state,'finish');
      await label('next',next);
      if(n===1) {
        await screenshot('first_finish');
        const prize=await page.evaluate(()=>__dbg.run.runCoins);
        await tapButton('awards');await tapButton('wear');await tapButton('outfitTab');
        await tapButton('slot_landing');await tapButton('backFinish');
        await page.waitForFunction(()=>__dbg.buttons.some(b=>b.id==='double'));
        assert.equal(await page.evaluate(()=>__dbg.run.runCoins),prize);
        assert.equal(await page.evaluate(()=>__dbg.save.outfit.landing),'landFlour');
        await context.setOffline(true);
        await page.waitForFunction(()=>!navigator.onLine && !__dbg.buttons.some(b=>b.id==='double'));
        await context.setOffline(false);
        await page.waitForFunction(()=>__dbg.buttons.some(b=>b.id==='double'));
        await tapButton('shop');await tapButton('buy');await tapButton('backFinish');
        const bought=await wallet();
        await tapButton('double');
        await page.waitForFunction(()=>!__dbg.adBusy && __dbg.buttons.some(b=>b.id==='double'));
        assert.equal(await wallet(),bought);
        await page.evaluate(()=>{window.testRewardEnabled=true;});
        await tapButton('double');
        await page.waitForFunction(()=>__dbg.run.usedDouble);
        assert.equal(await wallet(),bought+prize);
        await page.waitForFunction(()=>!__dbg.buttons.some(b=>b.id==='double'));
        if(language==='ru')await screenshot('after_double');
        console.log('reward',language, {prize,bought,after:await wallet()});
      }
      if(n===5) {
        const beforePurchase=await wallet();
        await tapButton('shop'); await tapButton('shopLooks'); await tapButton('offer_glasses');
        await tapButton('buy'); await tapButton('equipShop');
        assert.equal(await wallet(),beforePurchase-220);
        await tapButton('offer_sprout');await tapButton('buy');await tapButton('equipShop');
        assert.equal(await wallet(),beforePurchase-270);
        await tapButton('wardrobe');
        await page.waitForFunction(()=>__dbg.state==='wardrobe' && __dbg.save.skin==='sprout');
        if(language==='ru')await screenshot('wardrobe');
        await tapButton('slot_trail');await tapButton('wearItem_trailFrost');await tapButton('wear');
        assert.equal(await page.evaluate(()=>__dbg.save.outfit.trail),'trailFrost');
        await tapButton('backShop');await tapButton('offer_glasses');
        await tapButton('unequipShop');
        assert.equal(await page.evaluate(()=>__dbg.save.outfit.head),'sprout');
        await tapButton('offer_glasses');await tapButton('equipShop');
        assert.equal(await wallet(),beforePurchase-270);
        await tapButton('backFinish');
      }
      if(n<5) await tapButton('next');
    }
    if(name==='android') {
      const cp=await page.evaluate(()=>{
        const d=__dbg, st={};
        for(let i=0;i<12000 && d.state==='play' && !d.run.cp;i++) {mobileBot.botAct(d,st);d.update(1/60);}
        return d.run.cp;
      });
      assert.equal(cp,1);
    }
    await page.waitForFunction(async()=>{const data=await readTestProfile();return data.tower===__dbg.save.tower && data.cp===__dbg.save.cp && data.earned===__dbg.save.earned && data.spent===__dbg.save.spent;});
    const balance=await wallet();
    await page.reload();
    await ready();
    assert.equal(await wallet(),balance);
    assert.equal(await page.evaluate(()=>__dbg.save.outfit.landing),'landFlour');
    assert.equal(await page.evaluate(()=>__dbg.tower.tp.N),name==='android'?2:6);
    if (name==='iphone') {
      assert.equal(await page.evaluate(()=>__dbg.save.skin),'glasses');
      assert.ok(await page.evaluate(()=>__dbg.save.skins.includes('sprout')));
      assert.equal(await page.evaluate(()=>__dbg.save.outfit.head),'sprout');
      assert.equal(await page.evaluate(()=>__dbg.save.outfit.eyes),'glasses');
      assert.equal(await page.evaluate(()=>__dbg.save.outfit.trail),'trailFrost');
    }
    // Finish a different day in each engine using only the isolated test SDK.
    // The following browser must receive both the day and the equipped reward.
    const today=Date.UTC(2026,11,name==='android'?30:31)/86400000;
    await page.evaluate(day=>{
      const sdk=__dbg.YG.ysdk;
      sdk.serverTime=()=>day*86400000+3600000;
      sdk.isAvailableMethod=async()=>true;
      let own;
      sdk.leaderboards={
        getPlayerEntry:async()=>{if(!own)throw {code:'LEADERBOARD_PLAYER_NOT_PRESENT'};return own;},
        setScore:async(name,score)=>{own={rank:1,score,player:{publicName:'Test'}};},
        getEntries:async()=>({entries:own?[own]:[],userRank:own?1:0}),
      };
    },today);
    await page.addScriptTag({content:'{const module={exports:{}};'+bot+'\nwindow.mobileBot=module.exports;}'});
    await tapButton('daily');
    await page.waitForFunction(()=>__dbg.dailyView?.board.status==='ok');
    await tapButton('dailyPlay');
    await page.waitForFunction(()=>__dbg.run.daily && __dbg.state==='play');
    assert.equal(await page.evaluate(()=>__dbg.run.time),0);
    const race=await page.evaluate(()=>mobileBot.climbLive(__dbg));
    assert.equal(race.state,'finish');
    await page.waitForFunction(()=>__dbg.dailyView.board.mine?.cs===__dbg.run.dailyCs);
    if(name==='android')await tapButton('dailyWear');
    await tapButton('dailyHome');
    await tapButton('dailyBack');
    await page.waitForFunction(()=>__dbg.state==='title');
    assert.equal(await wallet(),balance);
    assert.deepEqual(await page.evaluate(()=>[__dbg.save.tower,__dbg.save.cp]),name==='android'?[2,1]:[6,0]);
    await page.waitForFunction(async day=>{
      const data=await readTestProfile();
      return data.daily?.[day] && data.outfit.trail===__dbg.save.outfit.trail;
    },today);
    assert.equal(Object.keys(cloud.daily).length,name==='android'?1:2);
    console.log('Daily',name,language,cloud.daily[today],cloud.outfit.trail);
    if (language==='ru') {
      // The local example has its own missed exam, isolated from this campaign.
      const saved=await page.evaluate(()=>localStorage.getItem('teft_save'));
      const cloudBefore=structuredClone(cloud);
      await page.goto(url+'/shop-preview.html');
      await page.waitForFunction(()=>window.__dbg?.state==='shop' && __dbg.buttons.some(b=>b.id==='offer_dragon'));
      assert.equal(await wallet(),16620);
      await tapButton('tryPose'); await tapButton('buy'); await tapButton('equipShop');
      await page.waitForFunction(()=>__dbg.save.skin==='dragon');
      assert.equal(await wallet(),11820);
      await tapButton('wardrobe');await tapButton('pose_2');await tapButton('backShop');
      await tapButton('looksPrizes');await tapButton('offer_exam_30');
      assert.equal(await wallet(),11820);
      await page.reload();
      await page.waitForFunction(()=>window.__dbg?.state==='shop');
      assert.equal(await wallet(),16620);
      assert.equal(await page.evaluate(()=>__dbg.save.skin),'none');
      assert.equal(await page.evaluate(()=>localStorage.getItem('teft_save')),saved);
      assert.deepEqual(cloud,cloudBefore);
      await page.goto(url+'/outfit-preview.html');
      await page.waitForFunction(()=>window.__dbg?.state==='wardrobe' && __dbg.buttons.some(b=>b.id==='slot_head'));
      assert.equal(await page.evaluate(()=>__dbg.awardItems(__dbg.save).length),12);
      await tapButton('slot_eyes');await tapButton('removeItem');
      assert.equal(await page.evaluate(()=>__dbg.save.outfit.eyes),'none');
      assert.equal(await page.evaluate(()=>__dbg.save.outfit.head),'berryCrown');
      await tapButton('wearItem_glasses');await tapButton('wear');
      await tapButton('slot_trail');await tapButton('wearItem_trailFrost');await tapButton('wear');
      await screenshot('five_slots');
      await tapButton('awardTab');await tapButton('award_landLeaf');await tapButton('wear');
      await screenshot('achievements');
      assert.deepEqual(await page.evaluate(()=>__dbg.save.outfit),{
        head:'berryCrown',eyes:'glasses',mouth:'royalWhiskers',trail:'trailFrost',landing:'landLeaf'
      });
      await tapButton('outfitTab');await tapButton('clearOutfit');
      assert.ok(await page.evaluate(()=>Object.values(__dbg.save.outfit).every(id=>id==='none')));
      await tapButton('backTitle');await tapButton('play');
      await page.waitForFunction(()=>__dbg.state==='play');
      assert.equal(await page.evaluate(()=>localStorage.getItem('teft_save')),saved);
      assert.deepEqual(cloud,cloudBefore);
      await page.goto(url+'/exam-preview.html');
      await page.waitForFunction(()=>window.__dbg?.state==='exams');
      await page.setViewportSize(compact);
      await page.waitForFunction(()=>__dbg.view.winH===innerHeight);
      await tapButton('replay_5');
      await page.waitForFunction(()=>__dbg.state==='play' && __dbg.run.replay);
      await page.touchscreen.tap(compact.width/2,compact.height-55);
      await page.waitForFunction(()=>__dbg.ball.onPlatform===null);
      await page.touchscreen.tap(compact.width/2,33*compact.width/480);
      await tapButton('pauseMenu');
      await page.waitForFunction(()=>__dbg.state==='title' && __dbg.tower.tp.N===6 && __dbg.run.cp===1);
      await tapButton('exams');
      await page.waitForFunction(()=>__dbg.buttons.some(b=>b.id==='replay_5'));
      await screenshot('retake');
      await tapButton('replay_5');
      const result=await page.evaluate(()=>{
        const d=__dbg;
        d.run.foodEaten=Math.ceil(d.run.foodTotal*.8);
        d.finishTower();
        return [d.run.rating.letter,d.coins(),d.save.tower,d.save.cp];
      });
      assert.deepEqual(result,['S',0,6,1]);
      await tapButton('wearReward'); await tapButton('exitExam');
      assert.deepEqual(await page.evaluate(()=>[__dbg.save.skin,__dbg.run.cp,__dbg.state]),['exam_5',1,'title']);
      assert.equal(await page.evaluate(()=>localStorage.getItem('teft_save')),saved);
      assert.deepEqual(cloud,cloudBefore);
    }
    assert.deepEqual(errors,[]);
    const campaign=await page.evaluate(()=>localStorage.getItem('teft_save'));
    assert.deepEqual(JSON.parse(campaign),cloud);
    console.log(name,language,engine.name(),browser.version(),device.viewport,
      'first/reload '+first+'/'+repeat+' ms, tower '+cloud.tower+', checkpoint '+cloud.cp+', coins '+(cloud.earned-cloud.spent));
    return campaign;
  } finally {await browser.close();}
}

// Return to a desktop with the stale local checkpoint from the first browser.
// Only the test SDK can supply the intervening WebKit purchases and record.
async function backToDesktop(url,previous,language){
  const browser=await profiles.android.engine.launch();
  try{
    const context=await browser.newContext({locale:language,viewport:{width:1280,height:720}});
    await context.exposeFunction('readTestProfile',()=>structuredClone(cloud));
    await context.exposeFunction('writeTestProfile',data=>{cloud=data;});
    await context.addInitScript(saved=>{
      if(!localStorage.getItem('teft_save'))localStorage.setItem('teft_save',saved);
      window.YaGames={init:async()=>({getStorage:async()=>localStorage,
        getPlayer:async()=>({isAuthorized:()=>true,getData:readTestProfile,setData:writeTestProfile})})};
    },previous);
    const expected=structuredClone(cloud), page=await context.newPage();
    assert.equal(JSON.parse(previous).tower,2);
    assert.equal(expected.tower,6);
    await page.goto(url);
    await page.waitForFunction(()=>window.__dbg?.state==='title' && __dbg.buttons.length);
    assert.deepEqual(await page.evaluate(()=>__dbg.snapshot()),expected);
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('teft_save'))),expected);
    const position=await page.evaluate(()=>{
      const {view,buttons}=__dbg, b=buttons.find(b=>b.id==='wardrobe');
      return [view.offX+b.x*view.scale,view.offY+b.y*view.scale];
    });
    await page.mouse.click(...position);
    await page.waitForFunction(()=>__dbg.state==='wardrobe' && __dbg.buttons.some(b=>b.id==='slot_eyes'));
    if(language==='ru')await page.screenshot({path:path.join(root,'shots','pc_synced_wardrobe.png')});
    assert.deepEqual(cloud,expected);
    console.log('desktop return',language,expected.tower,expected.earned-expected.spent,Object.values(expected.outfit).join(','));
  }finally{await browser.close();}
}

(async()=>{
  await fs.mkdir(path.join(root,'shots'),{recursive:true});
  const bot=await fs.readFile(path.join(__dirname,'bot.js'),'utf8');
  const server=await serveBuild();
  try {
    const url='http://127.0.0.1:'+server.address().port;
    for (const language of Object.keys(labels)) {
      cloud={v:6,tower:1,worldSeed:42};
      const previous=await testPhone('android',url,bot,language);
      await testPhone('iphone',url,bot,language);
      await backToDesktop(url,previous,language);
    }
  } finally {server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
