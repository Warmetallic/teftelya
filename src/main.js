'use strict';
// ---------- точка входа: загрузка, ввод, пауза, реклама между забегами, цикл ----------
const AD_INTERVAL = 180; // секунд между межстраничными показами — свой лимит поверх лимитов Яндекса
const BZ_TAP = 12;        // кнопка берсерка ловит тап чуть шире своего круга
let booted = false, paused = false, awaitTap = false, adBusy = false;
let runInMenu = false;
let tabHiddenDuringAd = false;
let plays = 0, lastAdAt = 0, sessionT = 0; // lastAdAt = 0: первые AD_INTERVAL секунд сессии без межстраничной — осознанная отсрочка
// башня из адреса для плейтеста без консоли: http://127.0.0.1:8765/?tower=3. Только localhost/127.0.0.1 — на площадке не действует
function devTower() {
  if (typeof location === 'undefined' || !/^(localhost|127\.0\.0\.1)$/.test(location.hostname || '')) return 0;
  const m = /[?&]tower=(\d{1,3})(&|$)/.exec(location.search || ''); return m ? Math.max(1, +m[1]) : 0;
}
function biomePreview() {
  if (typeof location === 'undefined' ||
      !(location.protocol === 'file:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) return 0;
  const match = /[?&]biome=([1-9]|1\d|2\d|30)(?:&|$)/.exec(location.search || '');
  return match ? Number(match[1]) : 0;
}
if (biomePreview() === 7) setMousetrapDesign(new URLSearchParams(location.search).get('trap'));
async function boot() {
  await YG.init();
  let preferredLang;
  try {
    preferredLang=YG.storage?.getItem('teft_language');
    setSound(YG.storage?.getItem('teft_sound') !== 'off');
  } catch {}
  setLang(['ru','en','tr'].includes(preferredLang) ? preferredLang : YG.lang);
  const preview = biomePreview();
  if (preview) Object.assign(save, migrate(null), { worldSeed: preview === 21 ? 40 : 42, tower: preview });
  else await loadSave();
  const dev = preview || devTower(); // плейтест: ?tower=N на локальном адресе открывает башню N, сохранение не трогает
  startTower(dev || save.tower, dev ? 0 : save.cp); state = 'title';
  YG.onPause(() => pauseGame('sdk')); YG.onResume(() => resumeGame('sdk'));
  await artPrepare(tower.tp.theme); // экран загрузки ждёт картинки первой темы (не дольше ART_WAIT_MS) и печёт её слои
  booted = true; artWarmLoop();
  draw();       // титул на экране — игра готова к взаимодействию
  YG.ready();
}
// Вкладка, окно и площадка снимают только собственную причину паузы.
const pauseReasons = new Set();
function pauseGame(reason = 'sdk') {
  clearMovement();
  if (adBusy && reason === 'hidden') tabHiddenDuringAd = true;
  pauseReasons.add(reason);
  if (paused) return;
  paused = true; muteAudio();
  if (state === 'play') YG.gameplayStop();
}
function resumeGame(reason = 'sdk') {
  if (!pauseReasons.delete(reason) || pauseReasons.size) return;
  paused = false;
  if (adBusy) return;
  if (state === 'play' && ball.alive) awaitTap = true;
  if (!awaitTap) unmuteAudio();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseGame('hidden'); else resumeGame('hidden');
});
// Рекламный iframe сам забирает фокус у игры. Скрытие вкладки отслеживаем отдельно.
window.addEventListener('blur', () => { if (!adBusy) pauseGame('blur'); });
window.addEventListener('focus', () => resumeGame('blur'));
window.addEventListener('message', event => {
  if (event.source === window.parent && window.parent !== window && biomePreview() === 7 &&
      event.data?.type === 'mousetrap-design') setMousetrapDesign(event.data.design);
});
// общий каркас показа рекламы: блокируем ввод и цикл, глушим звук; если вкладку скрыли во время рекламы — после неё пауза
async function showAd(fn, applyResult) {
  adBusy = true; tabHiddenDuringAd = document.hidden; muteAudio();
  try { applyResult(await fn()); }
  finally {
    if (document.hidden) pauseGame('hidden');
    adBusy = false;
    if (tabHiddenDuringAd && state === 'play' && ball.alive) awaitTap = true;
    if (!paused && !awaitTap) unmuteAudio();
  }
}
// The menu can hide a live run or a finish that still offers a double reward.
// Retakes temporarily take over the world without changing either one.
let examOrigin = null;
function openExams(target=0) {
  if (run.replay || !missedExams.length || !['title','finish','shop'].includes(state)) return;
  if(target && !canRetakeExam(target))return;
  examOrigin = { screen:state, inMenu:runInMenu, offset:journalOffset, target };
  examPage = 0;
  state = 'exams';
}
function playExam(n) {
  if (state !== 'exams' || !canRetakeExam(n) || !examOrigin) return;
  examOrigin.restore = suspendTower();
  runInMenu = false;
  startTower(n,0,true);
  enterRun('start');
  YG.gameplayStart();
}
function exitExam() {
  if (!examOrigin) return;
  if (examOrigin.restore) {
    examOrigin.restore();
    artPrepare(tower.tp.theme,0).then(artWarmLoop);
  }
  state = examOrigin.screen;
  runInMenu = examOrigin.inMenu;
  journalOffset = examOrigin.offset;
  examOrigin = null;
}
function enterRun(kind) {
  if (kind === 'cp') restartFromCp(); else if (kind === 'restart') restartTower(); else if (kind === 'next') nextTower(); else state = 'play';
  artPrepare(tower.tp.theme, 0).then(artWarmLoop); // тема башни печётся до первого кадра (обычно уже испечена прогревом), дальше греем следующую
}
// 'start' с титула, 'cp' с чекпоинта, 'restart' заново, 'next' следующая башня.
async function goPlay(kind) {
  plays++;
  if (plays > 1 && sessionT - lastAdAt >= AD_INTERVAL) {
    await showAd(() => YG.showInterstitial(), result => {
      if (result.shown) lastAdAt = sessionT;
      enterRun(kind);
    });
  } else enterRun(kind);
  if (!paused && !awaitTap) YG.gameplayStart();
}
// Даже досрочно закрытый ролик уже был на экране. Не ставим за ним
// межстраничную рекламу. Награду по-прежнему даёт только onRewarded.
function requestRewardedAd() {
  return YG.showRewarded(() => { lastAdAt = sessionT; });
}
async function tryContinue() {
  if (run.replay || run.usedContinue) return;
  await showAd(requestRewardedAd, result => {
    if (result.rewarded) { lastAdAt = sessionT; continueRun(); }
  });
  if (state === 'play' && !paused && !awaitTap) YG.gameplayStart();
}
async function tryDouble() {
  if (run.replay || run.usedDouble || run.runCoins < DOUBLE_MIN_COINS) return;
  await showAd(requestRewardedAd, result => {
    if (result.rewarded) { lastAdAt = sessionT; doubleCoins(); }
  });
}
// --- ввод ---
function isPauseTap(x,y) {
  return Math.abs(x-PAUSE_BTN.x)<=PAUSE_BTN.radius && Math.abs(y-PAUSE_BTN.y)<=PAUSE_BTN.radius;
}
function isBoltTap(x,y) {
  return powerReady() && Math.hypot(x-BZ_BTN.x,y-BZ_BTN.y)<=BZ_BTN.r+BZ_TAP;
}
function onTap(x, y) {
  if (!booted || adBusy || paused) return;
  audio();
  if (awaitTap) {
    awaitTap = false;
    const openMenu = hitButton(x, y)?.id === 'pauseMenu';
    if (openMenu) updateMusic(null);
    unmuteAudio();
    clearButtons();
    if (openMenu) {
      if (run.daily) returnToDaily();
      else if (run.replay) exitExam();
      else { runInMenu = true; state = 'title'; }
    } else {
      if (run.daily) run.dailyTick=performance.now();
      YG.gameplayStart();
    }
    return;
  }
  if (state === 'play') { // тап по кнопке берсерка (видна при полной шкале) — суперсила, иначе прыжок в точку (тап по боковой зоне = у края поля)
    if (!ball.alive) return;
    if (isPauseTap(x,y)) {
      clearMovement(); awaitTap=true; muteAudio(); YG.gameplayStop(); return;
    }
    if (isBoltTap(x,y)) { tryActivatePower(); return; }
    jumpTo(clamp(x, 0, W), y + camY); return;
  }
  if ((state === 'dead' || state === 'finish') && tGame < 0.6) return;
  const b = hitButton(x, y); if (!b) return;
  const previousRev=save.equipRev;
  if (b.id === 'play' && runInMenu) {
    runInMenu = false;
    state = 'play';
    YG.gameplayStart();
  }
  else if (b.id === 'play') goPlay('start');
  else if (b.id.startsWith('daily')) dailyTap(b.id);
  else if (b.id === 'exams') openExams();
  else if (b.id === 'examsPrev') examPage--;
  else if (b.id === 'examsNext') examPage++;
  else if (b.id === 'examsBack' || b.id === 'exitExam') exitExam();
  else if (b.id.startsWith('replay_')) playExam(Number(b.id.slice(7)));
  else if (b.id === 'continue') tryContinue();
  else if (b.id === 'cp') goPlay('cp');
  else if (b.id === 'restart') goPlay('restart');
  else if (b.id === 'double') tryDouble();
  else if (b.id === 'next') goPlay('next');
  else if (b.id === 'home') {
    startTower(save.tower,save.cp); state='title';
    artPrepare(tower.tp.theme).then(artWarmLoop);
  } else if (b.id === 'wearReward') equipSkin(examSkin(tower.tp.N));
  else if (state==='wardrobe') collectionTap(b.id);
  else if (b.id==='wardrobe' || b.id==='awards')openWardrobe(b.id==='awards');
  else if (b.id === 'sound') {
    setSound(!soundEnabled);
    if (!biomePreview()) {try { YG.storage?.setItem('teft_sound',soundEnabled?'on':'off'); } catch {}}
    if (soundEnabled) tone(660,760,.07,'sine',.1);
  }
  else if (b.id === 'language') {
    const languages=['ru','en','tr'];setLang(languages[(languages.indexOf(LANG)+1)%languages.length]);
    if (!biomePreview()) {try {YG.storage?.setItem('teft_language',LANG);} catch {}}
  }
  else if (b.id === 'shop') openShop();
  else if (b.id === 'shopUp') openShop('upgrades');
  else if (b.id === 'shopLooks') openShop('looks');
  else if (b.id === 'looksBasic') selectShelf(0);
  else if (b.id === 'looksSpecial') selectShelf(1);
  else if (b.id === 'looksPrizes') {
    const n=examNumber(shopSelected) || shopExam();
    selectShelf(2,Math.floor((n/5-1)/LOOKS_PER_PAGE));
    shopSelected=examSkin(n);
  }
  else if (b.id === 'prizesNext' || b.id === 'prizesPrev') selectShelf(2,prizePage+(b.id==='prizesNext'?1:-1));
  else if (b.id === 'tryPose') fittingPose=(fittingPose+1)%FIT_POSES.length;
  else if (b.id === 'shopRetake') openExams(examNumber(shopSelected));
  else if (b.id.startsWith('offer_')) shopSelected=b.id.slice(6);
  else if (b.id === 'buy') buyOffer(shopSelected);
  else if (b.id === 'equipShop') equipSkin(shopSelected);
  else if (b.id === 'unequipShop') { removeLook(shopSelected); shopSelected='none'; }
  else if (b.id === 'backTitle') state='title';
  else if (b.id === 'backFinish') state='finish';
  else if (b.id === 'journalUp' || b.id === 'journalDown') scrollJournal(b.id==='journalUp'?-1:1);
  if (save.equipRev!==previousRev) sfx.dress();
  else if ((state==='shop' || state==='wardrobe') && b.id!=='buy') sfx.select();
  clearButtons();
}
let journalTouch=null;
function inJournal(x,y) {
  return state==='title' && journalRows.length>JOURNAL_ROWS && x>=48 && x<=W-48 && y>=JOURNAL_TOP-10 && y<=JOURNAL_TOP+130;
}
cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  touchHints = e.pointerType === 'touch';
  const playing=state==='play' && !paused && !awaitTap && !adBusy;
  const [x,y]=toGame(e,playing ? worldView : view);
  if (e.pointerType === 'touch' && state === 'play' && booted && !paused && !awaitTap && !adBusy && ball.alive) {
    if (isPauseTap(x,y) || isBoltTap(x,y)) { onTap(x,y); return; }
    if (steeringTouch || e.isPrimary === false) return;
    steeringTouch = { id:e.pointerId, origin:e.clientX };
    touchAxis = 0;
    cv.setPointerCapture?.(e.pointerId);
    startControlledJump(e.pointerId);
    return;
  }
  if(inJournal(x,y) && !hitButton(x,y)) {journalTouch={id:e.pointerId,y};cv.setPointerCapture?.(e.pointerId);return;}
  onTap(x,y);
});
cv.addEventListener('pointermove',e=>{
  if (steeringTouch && steeringTouch.id===e.pointerId) { moveFinger(e.clientX); return; }
  if(!journalTouch || journalTouch.id!==e.pointerId) return;
  const [,y]=toGame(e), rows=Math.trunc((journalTouch.y-y)/29);
  if(rows) {scrollJournal(rows);journalTouch.y-=rows*29;}
});
for(const end of ['pointerup','pointercancel','lostpointercapture']) cv.addEventListener(end,e=>{
  // Some touch browsers first allow audio at release. Don't replay the action.
  if (end==='pointerup' && e.pointerType==='touch' && AC && AC.state!=='running') audio();
  if (steeringTouch && steeringTouch.id === e.pointerId) {
    releaseJump(e.pointerId);
    steeringTouch = null; touchAxis = 0;
  }
  if (journalTouch?.id===e.pointerId) journalTouch=null;
});
cv.addEventListener('wheel',e=>{
  if(!inJournal(...toGame(e)) || !e.deltaY) return;
  e.preventDefault();scrollJournal(Math.sign(e.deltaY));
},{passive:false});
cv.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('keydown', e => {
  const direction=MOVE_KEYS[e.code], jump=JUMP_KEYS.has(e.code), act=POWER_KEYS.has(e.code);
  const pauseKey=e.code==='Escape' || e.code==='KeyP';
  if (!direction && !jump && !act && !pauseKey) return;
  if (act && (e.altKey || e.ctrlKey || e.metaKey || state!=='play' || awaitTap)) return;
  e.preventDefault();
  if (e.repeat) return;
  if (!booted || adBusy || paused) return;
  touchHints = false;
  if (awaitTap) { onTap(W / 2, H / 2); return; }
  if (pauseKey) {
    if (state==='wardrobe') { closeWardrobe(); clearButtons(); }
    else if (state==='daily') { state='title';clearButtons(); }
    else if (run.daily && (state==='finish'||state==='dead')) { returnToDaily(); clearButtons(); }
    else if (state==='exams') { exitExam(); clearButtons(); }
    else if (state==='play') onTap(PAUSE_BTN.x,PAUSE_BTN.y);
    return;
  }
  if (state === 'play') {
    if (!ball.alive) return;
    if (act) tryActivatePower();
    else if (direction) { directMovement = true; heldMoveKeys.add(e.code); }
    else if (jump) startControlledJump(e.code);
    return;
  }
  if (jump) {
    const id = state === 'title' ? 'play' : state==='daily' || run.daily ? 'dailyPlay' : run.replay ? (run.rating?.letter==='S' ? 'exitExam' : 'restart')
      : state === 'dead' ? (run.cp > 0 ? 'cp' : 'restart') : 'next';
    const b = buttons.find(b => b.id === id);
    if (b) onTap(b.x, b.y);
  }
});
window.addEventListener('keyup', e=>{
  heldMoveKeys.delete(e.code);
  if (JUMP_KEYS.has(e.code)) releaseJump(e.code);
});
// --- кадр ---
function draw() {
  // The shop and fitting room cover the entire canvas.
  if (state!=='shop' && state!=='wardrobe' && state!=='daily') {
    beginField(worldView);
    drawBg();
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, worldView.height); ctx.clip(); ctx.translate(shakeX, shakeY);
    drawWorld();
    ctx.restore();
    if (state === 'play') drawHUD();
  }
  beginField();
  if (state === 'title') titleScreen();
  if (state === 'daily') dailyScreen();
  if (state === 'exams') examsScreen();
  if (state === 'wardrobe') wardrobeScreen();
  if (state === 'shop') shopScreen();
  if (state === 'dead') deadScreen(tGame > 0.6);
  if (state === 'finish') finishScreen(tGame > 0.6);
  if (paused || awaitTap) pausedScreen(awaitTap && !paused);
  adStubScreen();
}
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, Math.max(0, (now - last) / 1000)); last = now;
  if (booted) {
    if (!paused && !awaitTap && !adBusy && !runInMenu) {
      if (state==='play' && run.daily) advanceDaily(now);
      else if (state!=='daily') update(dt);
      sessionT += dt;
    }
    if (state==='shop' || state==='wardrobe') updateMusic('kitchen',.46);
    else updateMusic(state === 'play' ? tower.tp.theme : null);
    draw();
  } else loadingScreen();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// отладка из консоли: прыгнуть на башню N с артом её темы (прямой startTower обходит запекание — фон был бы старый)
function jumpTower(N) { startTower(N, 0); state = 'play'; return artPrepare(tower.tp.theme, 0).then(artWarmLoop); }
expose({ get paused() { return paused; }, get awaitTap() { return awaitTap; }, get adBusy() { return adBusy; }, forceAdReady() { lastAdAt = -1e9; }, pauseGame, resumeGame, goPlay, jumpTower });
let warmTimer = null; // прогрев темы следующей башни между кадрами (спека v2.2c §6): один таймер, перезапускается при переходе
function artWarmLoop() { clearInterval(warmTimer); warmTimer = setInterval(() => { if (artWarm()) clearInterval(warmTimer); }, 700); }
// старт загрузки: в продакшене сразу при загрузке скрипта; тесты ставят CFG.manualBoot и зовут startBoot() сами
function startBoot() { if (!DBG.boot) DBG.boot = boot().catch(e => { console.error('boot failed', e); booted = true; if (!tower) startTower(1, 0); state = 'title'; YG.ready(); }); return DBG.boot; }
expose({ startBoot });
if (!CFG.manualBoot) startBoot();
// ?camdbg — ползунки камеры для подбора ощущения на плейтесте; найденные числа потом переносятся в CAM (game.js)
function camDebugPanel() {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:9;background:rgba(0,0,0,.75);color:#fff;font:13px system-ui;padding:8px 10px;border-radius:8px';
  for (const [k, min, max, step, label] of [['smooth', 0.05, 1, 0.01, 'плавность, с'], ['anchor', 0.4, 0.8, 0.01, 'где стоит Тефа (доля экрана сверху)'], ['win', 0, 0.4, 0.01, 'окно сверху (доля экрана)']]) {
    const row = document.createElement('label'), inp = document.createElement('input'), val = document.createElement('span');
    row.style.cssText = 'display:block;margin:2px 0'; inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step; inp.value = CAM[k]; inp.style.verticalAlign = 'middle';
    const show = () => { val.textContent = ' ' + label + ': ' + CAM[k]; }; inp.oninput = () => { CAM[k] = +inp.value; show(); }; show();
    row.append(inp, val); box.append(row);
  }
  document.body.append(box);
}
if (typeof location !== 'undefined' && /camdbg/.test(location.search)) camDebugPanel();
