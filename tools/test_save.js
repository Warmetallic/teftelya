// node tools/test_save.js — миграции, слияние прогресса, восстановление мира из локальной и облачной копий.
const assert = require('assert');
const noop = () => {};
const ctx = new Proxy({}, { get: (t, k) => /Gradient$/.test(k) ? () => ({ addColorStop: noop }) : noop, set: () => true });
(async () => {
  const g = require('./_env')(ctx); const d = g.dbg();
  const up0 = { meat: 0, crust: 0, appetite: 0, spice: 0, nerve: 0, grit: 0, repel: 0, charge: 0, fury: 0 };
  // мусор и старые версии
  const plain = {head:'none',eyes:'none',mouth:'none',trail:'none',landing:'none'};
  assert.deepStrictEqual(d.migrate(null), { v: 6, worldSeed: null, legacyThrough: 0, oldBiomesThrough: 0, earned: 0, spent: 0, spiceUnits: 0, up: up0, skins: [], skin: 'none', tower: 1, log: {}, cp: 0, outfit: plain, slotRev:{}, seenAwards:[], bestFood:0, daily:{} });
  for(const daily of [undefined,null,1,true,'123',[75,80],{'0':60,'-1':2,xyz:3,'1.2':10,'020510':99,
    20510:0,20511:-1,20512:1.5,20513:'109',20514:Infinity,20515:2**53,100000001:123}]){
    const report=d.migrate({v:6,daily,outfit:{head:'pancakeHat',trail:'trailHearts',landing:'landCitrus'}});
    assert.deepStrictEqual(report.daily,{});
    assert.deepStrictEqual(report.outfit,plain);
  }
  assert.equal(d.mergeSaves(d.migrate({v:6,spiceUnits:22}),d.migrate({v:6,spiceUnits:19})).spiceUnits,22);
  assert.deepStrictEqual(d.migrate({ v: 1, best: 300, coins: 77 }).earned, 77);
  const m3 = d.migrate({ v: 3, best: 5, earned: 500, spent: 360, up: { jumps: 2, magnet: 1 }, floor: 4, startFloor: 5, skin: 'crown' });
  assert.strictEqual(m3.earned, 500); assert.strictEqual(m3.spent, 0, 'потраченное на старые апгрейды возвращается'); assert.deepStrictEqual(m3.up, up0);
  assert.strictEqual(m3.skin, 'crown'); assert.strictEqual(m3.tower, 1); assert.deepStrictEqual(m3.log, {}); assert.strictEqual(m3.best, undefined);
  assert.deepStrictEqual(m3.outfit,{...plain,head:'crown'});
  assert.deepStrictEqual(d.migrate(m3),m3);
  // v4: потолки, мусор в log и skins, cp
  const m4 = d.migrate({ v: 4, earned: 900, spent: 1000, up: { meat: 30, nerve: 9, grit: -1, repel: 99, charge: 7, fury: 5, bogus: 3 }, skins: ['chef', 'nope', 'none'], skin: 'bow', tower: 3, log: { 1: { r: 'S', t: 90 }, 2: { r: 'X', t: 1 }, zz: { r: 'A', t: 5 } }, cp: 2 });
  assert.strictEqual(m4.spent, 900, 'spent не больше earned'); assert.deepStrictEqual(m4.up, { meat: 30, crust: 0, appetite: 0, spice: 0, nerve: 2, grit: 0, repel: 15, charge: 3, fury: 2 });
  assert.deepStrictEqual(m4.skins, ['chef','bow']); assert.strictEqual(m4.skin, 'bow'); assert.strictEqual(m4.tower, 3); assert.deepStrictEqual(m4.log, { 1: { r: 'S', t: 90 } }); assert.strictEqual(m4.cp, 2);
  // слияние
  const a = d.migrate({ v: 4, earned: 100, spent: 40, up: { meat: 2 }, skins: ['chef'], skin: 'chef', tower: 4, log: { 1: { r: 'A', t: 100 }, 2: { r: 'S', t: 80 } }, cp: 1 });
  const b = d.migrate({ v: 4, earned: 90, spent: 60, up: { meat: 1, spice: 3 }, skins: ['crown'], skin: 'crown', tower: 3, log: { 1: { r: 'A', t: 90 }, 3: { r: 'C', t: 200 } }, cp: 2 });
  const m = d.mergeSaves(a, b);
  assert.strictEqual(m.earned, 100); assert.strictEqual(m.spent, 60); assert.deepStrictEqual(m.up, Object.assign({}, up0, { meat: 2, spice: 3 }));
  assert.deepStrictEqual(m.skins.sort(), ['chef', 'crown']); assert.strictEqual(m.skin, 'crown', 'скин — больший индекс в SKIN_ORDER');
  assert.strictEqual(m.tower, 4); assert.deepStrictEqual(m.log, { 1: { r: 'A', t: 90 }, 2: { r: 'S', t: 80 }, 3: { r: 'C', t: 200 } }, 'по башне лучший рейтинг, при равном — меньшее время');
  assert.strictEqual(m.cp, 1, 'чекпоинт из сохранения с большей башней');
  assert.strictEqual(d.mergeSaves(a, Object.assign({}, b, { tower: 4 })).cp, 2, 'при равной башне — максимум');
  // Two single-item profiles never manufacture a combined outfit.
  const oldFace = d.migrate({v:6,skin:'glasses'}), oldHat = d.migrate({v:6,skin:'sprout'});
  for (const merged of [d.mergeSaves(oldFace,oldHat),d.mergeSaves(oldHat,oldFace)]) {
    assert.deepStrictEqual(merged.outfit,{...plain,head:'sprout'});
    assert.ok(merged.skins.includes('glasses'));
  }
  const invalid = d.migrate({v:6,tower:1,skin:'berryCrown',skins:['trailFrost','trailFrost','starSpecs','glasses','glasses'],
    outfit:{head:'berryCrown',eyes:'shades',mouth:'glasses',trail:'trailFrost',landing:'landFlour',invalid:'glasses'},
    slotRev:{eyes:-1,mouth:1.5,landing:'7',invalid:99},bestFood:Infinity,seenAwards:['landFlour','bogus',null]});
  assert.deepStrictEqual(invalid.outfit,plain);
  assert.deepStrictEqual(invalid.slotRev,{});
  assert.equal(invalid.skin,'none');
  assert.equal(invalid.bestFood,0);
  assert.deepStrictEqual(invalid.seenAwards,[]);
  assert.deepStrictEqual(invalid.skins,['glasses']);
  const missing=d.migrate({v:6,skin:'dragon',outfit:{...plain,head:'dragon'},slotRev:{head:3},skins:[]});
  assert.equal(missing.skin,'none');
  assert.deepStrictEqual(missing.outfit,plain);
  assert.deepStrictEqual(missing.skins,[]);
  assert.equal(d.migrate({v:6,skin:'exam_5',log:{5:{r:'A',t:30}}}).skin,'none');
  // снимок не делит ссылки с save; coins()
  await d.YG.init(); await d.loadSave(); d.save.earned = 50; d.save.spent = 20; assert.strictEqual(d.coins(), 30);
  d.save.log[1] = { r: 'B', t: 10 }; d.persist(); const snap = JSON.parse(g.store.get('teft_save'));
  assert.strictEqual(snap.v, 6); assert.deepStrictEqual(snap.log, { 1: { r: 'B', t: 10 } }); assert.strictEqual(snap.earned, 50);
  assert.deepStrictEqual(d.RANK, ['D', 'C', 'B', 'A', 'S']);
  async function openWorld(seed, local, cloud) {
    const env = require('./_env')(ctx, { worldSeed: seed });
    if (local) env.store.set('teft_save', JSON.stringify(local));
    if (cloud) env.store.set('teft_cloud_mock', JSON.stringify(cloud));
    const game = env.dbg();
    await game.YG.init();
    await game.loadSave();
    game.startTower(game.save.tower, game.save.cp);
    assert.deepStrictEqual(JSON.parse(env.store.get('teft_save')), await game.YG.getData());
    return game;
  }
  const first = await openWorld(0xffffffff);
  const firstSave = first.snapshot(), layout = first.tower;
  // Distinct UTC days combine across devices. A retry only improves that day's time.
  const firstDays={...firstSave,daily:{20501:123456,20503:3505,20505:4027,20507:4329}};
  const moreDays={...firstSave,daily:{20501:129001,20507:4128,20509:5621,20511:5533,20513:6010}};
  const best={20501:123456,20503:3505,20505:4027,20507:4128,20509:5621,20511:5533,20513:6010};
  for(const [local,cloud] of [[firstDays,moreDays],[moreDays,firstDays]]){
    const joined=await openWorld(0,local,cloud);
    assert.deepStrictEqual(joined.save.daily,best);
    assert.deepStrictEqual(joined.awardItems(joined.save),['trailHearts','landCitrus','pancakeHat']);
    for (const id of joined.awardItems(joined.save))assert.ok(joined.equipSkin(id));
    const restored=await openWorld(0,null,joined.snapshot());
    assert.deepStrictEqual(restored.save.outfit,{...plain,head:'pancakeHat',trail:'trailHearts',landing:'landCitrus'});
    assert.deepStrictEqual(restored.save.daily,best);
    const copy=restored.snapshot();copy.daily[20501]=1;
    assert.deepStrictEqual(restored.save.daily,best);
    const stale={...restored.snapshot(),tower:3,skin:'none',outfit:plain,seenAwards:[]};
    delete stale.daily;
    const repaired=d.mergeSaves(stale,restored.snapshot());
    assert.deepStrictEqual(repaired.outfit,restored.save.outfit);
    assert.deepStrictEqual(repaired.daily,best);
    assert.equal(repaired.tower,3);
    const removed=d.mergeSaves({...stale,slotRev:{...stale.slotRev,head:5},equipRev:5},restored.snapshot());
    assert.deepStrictEqual(removed.outfit,{...restored.save.outfit,head:'none'});
  }
  // Старая копия может хранить надетую вещь только в skin. При смене образа на другом
  // устройстве она должна остаться в коллекции вместе с покупками и наградами за S.
  const accessories = ['sprout', 'cherry', 'shades', 'beanie', 'pretzel', 'teacup', 'cowboy', 'pilot', 'dragon'];
  assert.deepStrictEqual(d.SKIN_ORDER.slice(0, 12), ['none', 'chef', 'glasses', 'crown', 'bow', 'mustache',
    'sprout', 'cherry', 'shades', 'beanie', 'pretzel', 'teacup']);
  const oldV6={v:6,worldSeed:firstSave.worldSeed};
  const thirdPurchase={...oldV6,skins:['sprout','bow'],skin:'glasses',equipRev:1,earned:670,spent:370};
  const collector=await openWorld(0,thirdPurchase);
  assert.deepStrictEqual(collector.save.skins,['sprout','bow','glasses']);
  assert.deepStrictEqual(collector.save.outfit,{...plain,eyes:'glasses'});
  assert.ok(collector.awardItems(collector.save).includes('royalWhiskers'));
  assert.ok(collector.equipSkin('royalWhiskers'));
  const collectorSaved=collector.snapshot();
  assert.deepStrictEqual(collectorSaved.outfit,{...plain,eyes:'glasses',mouth:'royalWhiskers'});
  assert.equal(collector.coins(),300);
  assert.deepStrictEqual(collectorSaved.seenAwards,['royalWhiskers']);
  for(const [a,b] of [[thirdPurchase,collectorSaved],[collectorSaved,thirdPurchase]]) {
    const restored=await openWorld(0,a,b);
    assert.deepStrictEqual(restored.snapshot(),collectorSaved);
  }
  for (const id of d.SKIN_ORDER.slice(1)) {
    const oldChoice=d.migrate({...oldV6,skin:id});
    assert.deepStrictEqual(oldChoice.skins,[id]);
    assert.deepStrictEqual(oldChoice.outfit,{...plain,[d.lookSlot(id)]:id});
    assert.deepStrictEqual(d.migrate(oldChoice),oldChoice);
  }
  const beforePrices={...oldV6,earned:3200,spent:2970,skin:'teacup',equipRev:1,
    skins:['sprout','bow','cherry','glasses','shades','mustache','beanie','pretzel','teacup']};
  const grandfathered=await openWorld(42,beforePrices);
  assert.deepStrictEqual(grandfathered.save.skins,beforePrices.skins);
  assert.equal(grandfathered.save.skin,'teacup');assert.equal(grandfathered.coins(),230);
  assert.deepStrictEqual(grandfathered.save.outfit,{...plain,head:'teacup'});
  const legacy = { v: 4, skin: 'crown', skins: ['glasses'], log: { 5: { r: 'S', t: 60 } } };
  for (const skin of accessories) {
    const purchase = { ...oldV6, skin, skins: [skin], equipRev: 2, log: { 10: { r: 'S', t: 77 } } };
    const loaded = await openWorld(42, purchase, legacy);
    const collection = [skin, 'crown', 'glasses', 'exam_5', 'exam_10'].sort();
    assert.strictEqual(loaded.save.skin, skin);
    assert.deepStrictEqual(loaded.save.outfit,{...plain,[d.lookSlot(skin)]:skin});
    assert.deepStrictEqual(loaded.snapshot().skins.sort(), collection);
    const restored = await openWorld(42, null, loaded.snapshot());
    assert.strictEqual(restored.save.skin, skin);
    assert.deepStrictEqual(restored.save.skins.slice().sort(), collection);
    for (const choice of ['glasses', 'exam_5', 'none']) {
      const recent = d.migrate({ ...legacy, skin: choice, equipRev: 3 });
      assert.strictEqual(d.mergeSaves(recent, loaded.snapshot()).skin, choice);
      assert.strictEqual(d.mergeSaves(loaded.snapshot(), recent).skin, choice);
      assert.deepStrictEqual(d.mergeSaves(recent,loaded.snapshot()).outfit,recent.outfit);
    }
  }
  // Both devices started on the same tower, changed different slots and
  // marked different awards seen. A local removal must beat a stale cloud hat.
  const collection=['pilot','glasses','shades','mustache'];
  const shared={...oldV6,tower:4,skins:collection,earned:6700,spent:5200};
  const desktop=d.migrate({...shared,skin:'trailFrost',equipRev:4,bestFood:46,
    seenAwards:['trailFrost','trailFrost','landSugar','bogus'],
    outfit:{...plain,head:'pilot',eyes:'glasses',trail:'trailFrost'},
    slotRev:{head:1,eyes:2,trail:4}});
  const phone=d.migrate({...shared,skin:'landSugar',equipRev:5,bestFood:60,
    seenAwards:['landFlour','landSugar'],
    outfit:{...plain,eyes:'shades',mouth:'royalWhiskers',landing:'landSugar'},
    slotRev:{head:3,eyes:2,mouth:4,landing:5}});
  assert.deepStrictEqual(desktop.seenAwards,['trailFrost']);
  assert.deepStrictEqual(phone.seenAwards.slice().sort(),['landFlour','landSugar']);
  const combined=await openWorld(0,phone,desktop);
  assert.deepStrictEqual(combined.save.outfit,{...plain,eyes:'glasses',mouth:'royalWhiskers',trail:'trailFrost',landing:'landSugar'});
  assert.deepStrictEqual(combined.save.slotRev,{head:3,eyes:2,mouth:4,trail:4,landing:5});
  assert.equal(combined.save.bestFood,60);
  assert.equal(combined.save.skin,'landSugar');
  assert.equal(combined.coins(),1500);
  assert.deepStrictEqual(combined.save.seenAwards.slice().sort(),['landFlour','landSugar','trailFrost']);
  assert.deepStrictEqual(combined.save.skins,collection);
  const savedOutfit=combined.snapshot();
  // A tab on 0.0.0.14 cannot represent the active effect in skin. Passing a
  // new tower there keeps equipRev but omits outfit, bestFood and seenAwards.
  const staleTab={...shared,skin:'none',equipRev:5,tower:5,cp:1};
  for (const [local,cloud] of [[savedOutfit,staleTab],[staleTab,savedOutfit]]) {
    const reopened=await openWorld(0,local,cloud);
    for (const state of [reopened.snapshot(),await reopened.YG.getData()]) {
      assert.deepStrictEqual(state.outfit,savedOutfit.outfit);
      assert.deepStrictEqual(state.slotRev,savedOutfit.slotRev);
      assert.deepStrictEqual(state.seenAwards,savedOutfit.seenAwards);
      assert.equal(state.bestFood,60);
      assert.equal(state.skin,'landSugar');
      assert.equal(state.tower,5);assert.equal(state.cp,1);
    }
  }
  // An old client writes the cloud after this device has already loaded.
  const liveEnv=require('./_env')(ctx);
  liveEnv.store.set('teft_save',JSON.stringify(savedOutfit));
  const live=liveEnv.dbg();
  await live.YG.init();await live.loadSave();await liveEnv.flush();
  liveEnv.store.set('teft_cloud_mock',JSON.stringify(staleTab));
  live.save.earned+=50;
  live.persist();
  await liveEnv.flush();
  const repaired=await live.YG.getData();
  assert.deepStrictEqual(repaired.outfit,savedOutfit.outfit);
  assert.deepStrictEqual(repaired.slotRev,savedOutfit.slotRev);
  assert.deepStrictEqual(repaired.seenAwards,savedOutfit.seenAwards);
  assert.equal(repaired.bestFood,60);
  assert.equal(repaired.earned,savedOutfit.earned+50);
  assert.equal(repaired.tower,5);assert.equal(repaired.cp,1);
  // A subsequent change to just one slot must also preserve the other four.
  const withHat={...savedOutfit,outfit:{...savedOutfit.outfit,head:'pilot'},
    slotRev:{...savedOutfit.slotRev,head:6},skin:'pilot',equipRev:6};
  assert.deepStrictEqual(d.mergeSaves(staleTab,withHat).outfit,withHat.outfit);
  const newerRemoval=d.mergeSaves({...staleTab,equipRev:7},withHat);
  assert.deepStrictEqual(newerRemoval.outfit,plain);
  assert.equal(newerRemoval.bestFood,60);
  assert.deepStrictEqual(newerRemoval.seenAwards,savedOutfit.seenAwards);
  // Defaults make the old record logically equal after migration. Check the
  // actual cloud payload, too, including partial v6 records without new fields.
  for(const key of ['outfit','slotRev','bestFood','seenAwards','daily']) {
    const partial={...firstSave};delete partial[key];
    assert.deepStrictEqual(d.migrate(partial),firstSave);
    const upgraded=await openWorld(42,firstSave,partial);
    assert.deepStrictEqual(await upgraded.YG.getData(),firstSave);
  }
  const again=await openWorld(0,null,savedOutfit);
  assert.deepStrictEqual(again.snapshot(),savedOutfit);
  again.save.outfit.eyes='none';again.save.slotRev.eyes=7;again.save.seenAwards.length=0;
  assert.equal(savedOutfit.outfit.eyes,'glasses');assert.equal(savedOutfit.slotRev.eyes,2);
  assert.equal(savedOutfit.seenAwards.length,3);
  assert.strictEqual(firstSave.worldSeed, 0xffffffff);
  first.die('fall'); first.restartTower();
  assert.deepStrictEqual(first.tower, layout, 'после смерти башня прежняя');
  assert.deepStrictEqual((await openWorld(42, firstSave)).tower, layout, 'мир восстановлен локально');
  assert.deepStrictEqual((await openWorld(42, null, firstSave)).tower, layout, 'на новом устройстве мир восстановлен из облака');
  const second = await openWorld(42);
  assert.notDeepStrictEqual(second.tower.platforms, layout.platforms, 'разные игроки получают разные платформы');
  assert.notDeepStrictEqual(second.tower.items, layout.items, 'меняется и раскладка еды');
  const old = await openWorld(42, { v: 4, tower: 7, cp: 2, earned: 90 });
  assert.deepStrictEqual(old.tower, old.buildTower(7), 'открытые башни v4 сохраняют раскладку');
  assert.strictEqual(old.run.cp, 2); assert.strictEqual(old.save.earned, 90);
  old.startTower(8);
  assert.deepStrictEqual(old.tower, old.buildTower(8, 42), 'следующая башня использует личное зерно');
  const cloudAhead = { ...firstSave, tower: 3, cp: 2 };
  const localBehind = { ...second.snapshot(), tower: 3, cp: 1 };
  assert.strictEqual((await openWorld(1, localBehind, cloudAhead)).save.worldSeed, firstSave.worldSeed);
  assert.strictEqual((await openWorld(1, cloudAhead, localBehind)).save.worldSeed, firstSave.worldSeed);
  assert.strictEqual((await openWorld(1, localBehind, { ...cloudAhead, cp: 1 })).save.worldSeed, firstSave.worldSeed);
  assert.strictEqual((await openWorld(1, { ...firstSave, worldSeed: -1 }, snap)).save.worldSeed, 0, 'нулевое зерно действительно');
  const previous = await openWorld(99,{v:5,worldSeed:42,tower:29,cp:2});
  assert.equal(previous.tower.tp.theme,'fridge');
  assert.equal(previous.run.cp,2);
  assert.equal(previous.themeFor(24).id,'oven');
  assert.equal(previous.themeFor(32).id,'tea');
  for(const type of ['tea','smokehouse']) {
    const u=previous.towerMilestones().find(u=>u.type===type);
    assert.ok(u.tower>29 && previous.themeFor(u.tower).id===type);
    for(let n=30;n<u.tower;n++) assert.notEqual(previous.themeFor(n).id,type);
  }
  const reopened = await openWorld(77,null,previous.snapshot());
  assert.deepStrictEqual(reopened.tower,previous.tower);
  assert.equal(reopened.save.oldBiomesThrough,29);

  // Два устройства, разные локальные хранилища, один профиль у поставщика.
  let cloudRecord = {...firstSave, tower:9, cp:2, earned:350};
  let readFails = true, writeFails = false, holdWrite, releaseWrite;
  const attempts = [];
  const player = {
    async getData() {
      if (readFails) throw new Error('offline');
      return cloudRecord;
    },
    async setData(record) {
      attempts.push(record.earned);
      if (holdWrite) await holdWrite;
      if (writeFails) throw new Error('offline');
      cloudRecord = record;
    },
  };
  const YaGames = { init:async () => ({getStorage:async () => global.localStorage, getPlayer:async () => player}) };
  const device = require('./_env')(ctx, {YaGames});
  await device.boot();
  device.dbg().save.earned = 25;
  device.dbg().persist();
  await device.flush();
  assert.deepStrictEqual(attempts, [], 'сбой чтения запрещает запись даже при локальном прогрессе');
  assert.equal(JSON.parse(device.store.get('teft_save')).earned,25);
  assert.equal(cloudRecord.tower,9);
  readFails = false;
  const online = require('./_env')(ctx, {YaGames});
  online.store.set('teft_save',device.store.get('teft_save'));
  await online.boot();
  assert.equal(online.dbg().save.tower,9);
  assert.equal(online.dbg().save.cp,2);
  assert.equal(online.dbg().save.earned,350);
  writeFails = true;
  online.dbg().save.earned = 375;
  online.dbg().persist();
  await online.flush();
  assert.equal(cloudRecord.earned,350);
  writeFails = false;
  online.dbg().persist(); // тот же снимок, сеть уже доступна
  await online.flush();
  assert.equal(cloudRecord.earned,375);

  holdWrite = new Promise(resolve => { releaseWrite=resolve; });
  for (const count of [400,410,440]) {
    online.dbg().save.earned = count;
    online.dbg().persist();
  }
  await online.flush();
  assert.equal(attempts.at(-1),400);
  releaseWrite();
  await online.flush();
  assert.deepStrictEqual(attempts.slice(-2),[400,440]);
  const clean = require('./_env')(ctx, {YaGames});
  await clean.boot();
  assert.equal(clean.dbg().save.earned,440);
  assert.equal(clean.dbg().save.cp,2);
  assert.equal(clean.dbg().save.worldSeed,cloudRecord.worldSeed);
  // Телефон всё ещё открыт на старой башне: покупка не должна стереть чекпоинт с компьютера.
  cloudRecord = { ...cloudRecord, tower:10, cp:1, up:{...cloudRecord.up,repel:3} };
  online.dbg().save.spent=60;
  online.dbg().save.up.meat=1;
  online.dbg().persist();
  await online.flush();
  assert.deepStrictEqual([cloudRecord.tower,cloudRecord.cp,cloudRecord.up.repel,cloudRecord.up.meat,cloudRecord.spent],[10,1,3,1,60]);
  assert.equal(online.dbg().tower.tp.N,9,'текущий забег продолжается на прежней башне');
  let playerCalls=0;
  const transient=require('./_env')(ctx,{YaGames:{init:async()=>({
    getStorage:async()=>global.localStorage,
    getPlayer:async()=>{ if(++playerCalls===1) throw Error('offline'); return player; }
  })}});
  await transient.boot();
  assert.equal(playerCalls,2);
  assert.deepStrictEqual([transient.dbg().save.tower,transient.dbg().save.cp],[10,1]);
  // Both devices were open before the computer passed the phone's tower.
  // An in-flight save must refresh the offline backup without moving the player.
  cloudRecord=d.migrate({...oldV6,tower:2,earned:582,spent:370,log:{1:{r:'A',t:45}},
    skins:['sprout','bow','glasses']});
  const profile=async saved=>{
    const env=require('./_env')(ctx,{YaGames});
    if(saved)env.store.set('teft_save',saved);
    await env.boot();
    return {env,game:env.dbg(),local:()=>JSON.parse(env.store.get('teft_save'))};
  };
  const handset=await profile(),computer=await profile();
  Object.assign(computer.game.save,{tower:3,cp:1,earned:696,spent:430});
  computer.game.save.up.meat=1;
  computer.game.save.log[2]={r:'A',t:66};
  assert.ok(computer.game.equipSkin('trailFrost'));
  assert.ok(computer.game.equipSkin('bow'));
  await computer.env.flush();
  assert.ok(handset.game.equipSkin('glasses'));
  await handset.env.flush();
  assert.deepStrictEqual(cloudRecord.outfit,{...plain,head:'bow',eyes:'glasses',trail:'trailFrost'});
  assert.equal(handset.game.tower.tp.N,2,'a newer cloud record must not interrupt this run');
  assert.deepStrictEqual(handset.local(),cloudRecord,'a successful sync refreshes the local backup as well');
  assert.ok(handset.game.equipSkin('sprout'));
  await handset.env.flush();
  assert.equal(cloudRecord.outfit.head,'sprout','a choice made after sync must beat the older cloud hat');
  assert.equal(cloudRecord.outfit.trail,'trailFrost');
  readFails=true;
  assert.ok(handset.game.removeLook('glasses'));
  await handset.env.flush();
  const offline=await profile(handset.env.store.get('teft_save'));
  assert.deepStrictEqual([offline.game.save.tower,offline.game.save.cp,offline.game.coins()],[3,1,266]);
  assert.deepStrictEqual(offline.game.save.outfit,{...plain,head:'sprout',trail:'trailFrost'});
  assert.deepStrictEqual(offline.game.save.log,cloudRecord.log);
  readFails=false;
  offline.game.persist();
  await offline.env.flush();
  const desktopAgain=await profile(computer.env.store.get('teft_save'));
  assert.deepStrictEqual(desktopAgain.game.snapshot(),offline.game.snapshot());
  assert.deepStrictEqual(desktopAgain.local(),cloudRecord);

  // The next local change is already queued when the first read returns.
  // Simulate losing the connection before the queued save can be uploaded.
  let resumeRead;
  const waitForRead=new Promise(resolve=>{resumeRead=resolve;});
  let pendingRead=true;
  const readNormally=player.getData;
  player.getData=async()=>{
    if(!pendingRead)throw Error('offline');
    pendingRead=false;
    await waitForRead;
    return cloudRecord;
  };
  cloudRecord={...cloudRecord,tower:4,cp:2};
  assert.ok(desktopAgain.game.equipSkin('glasses'));
  assert.ok(desktopAgain.game.equipSkin('bow'));
  resumeRead();
  await desktopAgain.env.flush();
  assert.equal(cloudRecord.outfit.head,'sprout','later choice has not reached the server');
  assert.equal(desktopAgain.local().tower,4);
  assert.deepStrictEqual(desktopAgain.local().outfit,{...plain,head:'bow',eyes:'glasses',trail:'trailFrost'});
  player.getData=readNormally;
  desktopAgain.game.persist();
  await desktopAgain.env.flush();
  assert.deepStrictEqual(desktopAgain.local(),cloudRecord);
  console.log('test_save ok');
})().catch(e => { console.error(e); process.exit(1); });
