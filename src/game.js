'use strict';
// ---------- забег по башне: прыжок в точку, урон, смерть, чекпоинты, финиш и рейтинг ----------
const MASS_BASE = 4;            // максимум массы без прокачки; башня начинается с полной массой (спека v2.1.1 §5)
const INVULN_HIT = 1;           // с неуязвимости после удара
// нижняя граница (спека v2.2a §4): внизу экрана видимая смертельная полоса высотой BAND_H; смерть, как только низ Тефы ушёл
// в неё глубже BAND_SINK — под экраном больше нет невидимых платформ, на которые можно встать
const BAND_H = 36, BAND_SINK = 12;
const BANNER_T = 1.5;           // с — плашка «Башня N · Тема» при старте башни (спека v2.2a §5)
const INVULN_CONT = 1.5;        // с неуязвимости после «Продолжить»
const DOUBLE_MIN_COINS = 10;    // «Монеты ×2» предлагаем от этой суммы
const BONUS_MULT = { S: 2, A: 1.5, B: 1.2, C: 1, D: 0.8 };
const FOOD_SHARE = 0.8;         // доля еды башни для галочки рейтинга
let state = 'title';            // title | play | dead | finish
let tower = null;               // { tp, platforms, hazards, items } текущей башни
let roofP = null;               // крыша текущей башни: её линия — финиш
// камера (плейтест владельца v2.2a; приёмы из доклада «Scroll Back», GDC 2015): только вверх. Привязка к платформе, как в
// Super Mario World: стоящую Тефу держит на anchor высоты экрана, в полёте стоит — отлететь обратно на свою платформу не смерть.
// Окно сверху по проекции: если вершина прыжка уйдёт выше win экрана, камера заранее поднимается к ней. Всё движение — через
// демпфер (SmoothDamp, smooth — время, с): разгон и торможение плавные, скорость без скачков. Ползунки: ?camdbg (main.js)
const CAM = { anchor: 0.6, win: 0.12, smooth: 0.3 };
let camV = 0, camGoal = 0; // скорость камеры и цель, к которой она едет (цель только поднимается)
function standingLookAhead(height=worldView.height) {
  return Math.min(H*CAM.anchor,height*.76);
}
function camReset() { camGoal = camY; camV = 0; }
function camDamp(dt) { // критически задемпфированная пружина (как Mathf.SmoothDamp), без перелёта цели
  const w = 2 / Math.max(0.01, CAM.smooth), x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const ch = camY - camGoal, tmp = (camV + w * ch) * dt;
  camV = (camV - w * tmp) * e; let out = camGoal + (ch + tmp) * e;
  if ((camGoal - camY > 0) === (out > camGoal)) { out = camGoal; camV = 0; }
  camY = out;
}
let camY = 0, tGame = 0, camShake = 0, shakeX = 0, shakeY = 0;
let run = null;                 // состояние забега, см. newRun()
let god = false;                // тесты (smoke): без урона и смерти от падения
// Never swap the saved upgrades, even briefly: a cloud write can finish during a race.
function runUpgrade(key) { return run?.daily ? 0 : (save.up?.[key] || 0); }
function massMax() { return MASS_BASE + runUpgrade('meat'); }
function chargesMax() { return 3 + runUpgrade('charge') + (run?.parsleyTime > 0 ? 1 : 0); }
// При смене высоты iframe сохраняем место Тефы в кадре и запас до опасной полосы.
onWorldResize = (before,after) => {
  if (!tower) return;
  const feet = ball.y+ball.r-camY;
  const clearance = Math.min(before-feet,BAND_H+12);
  const shift = Math.min(ball.y-ball.r-camY,
    Math.max(standingLookAhead(before)-standingLookAhead(after),feet+clearance-after));
  camY += shift;
  camGoal += shift;
};
// лечение (спека v2.1.1 §5): чекпоинт, «Продолжить» и съеденная в берсерке муха или капля масла; еда не лечит
function heal(n) {
  const m0 = ball.mass; ball.mass = Math.min(massMax(), ball.mass + n);
  if (ball.mass > m0) { ball.healT = HEAL_T; burst(ball.x, ball.y - ball.r * 0.5, '#ffe08a', 10, 160, 0.5, 3); } // укус зарастает на Тефе
  return ball.mass - m0;
}
// visited — id платформ, на которые Тефа уже садилась в этом забеге: шкала растёт только за первую посадку (спека v2.1.1 §4.1)
function newRun() { return { shield: false, parsleyTime: 0, time: 0, runCoins: 0, bankedCoins: 0, spiceUnits: save.spiceUnits, deaths: 0, usedContinue: 0, usedDouble: false, foodEaten: 0, foodTotal: 0, cp: 0, lastLandId: 0, visited: new Set(), campT: 0, flyCd: 0, lastFlyMeal: 0, invuln: 0, reason: '', rating: null, bonus: 0, progress: 0, finished: false, bannerT: 0 }; }
function cpPlatform(k) { return tower.platforms.find(p => k ? p.cp === k : p.start) || tower.platforms[0]; }
function placeAt(p) { // появление — не посадка: миска не липнет, полка не тащит (спека v2.2a §6.1, §6.3)
  clearMovement();clearOutfitFx();
  ball.tape = null;
  ball.x = p.x; ball.y = p.y - ball.r; ball.vx = 0; ball.vy = 0; ball.onPlatform = p.id; ball.charges = chargesMax(); ball.stuck = false; ball.slide = 0;
  ball.sq = 0; ball.sqv = 0; ball.tilt = 0; ball.tiltv = 0; ball.mouth = 0; ball.face = 0; ball.hot = 0; ball.alive = true;
  run.lastLandId = p.id; run.visited.add(p.id); run.campT = 0; run.invuln = 0;
}
// появление после смерти или спасения god-режима: камера к Тефе — платформа, ушедшая под полосу, иначе убьёт снова (финальное ревью v2.2a)
function respawnAt(p) { placeAt(p); camY = ball.y - standingLookAhead(); camReset(); }
// башня N с нуля; fromCp > 0 — старт с чекпоинта сохранения (новая сессия: считается одной смертью)
function startTower(N, fromCp = 0, replay = false, daily = null) {
  tower = daily ? buildDailyTower(daily) : buildTower(N, N <= save.legacyThrough ? 0 : save.worldSeed);
  refreshJournal();refreshAwards();
  roofP = tower.platforms.find(p => p.roof); run = newRun(); run.replay = replay; run.foodTotal = tower.items.length; run.bannerT = BANNER_T;
  if (daily) {
    run.daily = daily;
    run.spiceUnits = 0;
    run.hazardRng = towerRng(N, daily.seed, 72931);
  }
  if (fromCp && !tower.platforms.some(p => p.cp === fromCp)) fromCp = 0; // битый чекпоинт из сохранения
  resetPower(); resetFlies(); resetFx(); resetPours(5); // первый налив масла не раньше 5 с
  ball.mass = massMax(); ball.r = radiusFor(ball.mass);
  run.cp = fromCp; if (fromCp) run.deaths = 1;
  placeAt(cpPlatform(fromCp));
  camY = ball.y - standingLookAhead(); camReset(); tGame = 0; camShake = 0;
}
// startTower заменяет массивы и объекты забега. Мяч и шкала сохраняют
// идентичность, поэтому для них нужны отдельные копии значений.
function suspendTower() {
  const saved = {tower, roofP, run, flies, pours, drops, splats, pourT, particles, texts,
    camV, camGoal, camY, tGame, camShake, shakeX, shakeY, powerHintShown,
    ball:{...ball}, power:{...power}, height:worldView.height};
  return () => {
    clearMovement();
    ({tower, roofP, run, flies, pours, drops, splats, pourT, particles, texts,
      camV, camGoal, camY, tGame, camShake, shakeX, shakeY, powerHintShown} = saved);
    Object.assign(ball,saved.ball); Object.assign(power,saved.power);
    if (saved.height!==worldView.height) onWorldResize(saved.height,worldView.height);
  };
}
// прыжок к точке мира (tx, ty); false — нет зарядов или не в игре
function jumpTo(tx, ty) {
  clearMovement();
  const velocity = aimJump(ball.x, ball.y, ball.r, clamp(tx,0,W), ty);
  return launchJump(velocity.vx,velocity.vy);
}
function launchJump(vx,vy) {
  if (!ball.alive || state !== 'play') return false;
  if (ball.tape) {
    ball.tape.gone = true; ball.tape = null;
    ball.charges = Math.max(1, ball.charges); // вырваться можно и последним тапом
  }
  if (ball.charges <= 0) { pulse(-60); tone(160, 90, 0.12, 'sine', 0.12); return false; }
  if (ball.stuck && ball.onPlatform !== null) { // миска: первый тап отлепляет и тратит заряд, прыжка нет (спека v2.2a §6.3)
    ball.stuck = false; ball.charges--; squash(-120); jolt(ball.x+vx, ball.y, 120); tone(220, 330, 0.1, 'triangle', 0.12); return true;
  }
  if (run.daily && !run.dailyStarted) {
    if (!dailyReady()) return false;
    run.dailyStarted = true;
    run.dailyTick = performance.now();
  }
  const jumpKind=ball.onPlatform===null ? 'air' : 'ground';
  ball.charges--; ball.vx = vx; ball.vy = vy; ball.onPlatform = null; run.campT = 0;
  squash(-220); crumbs(ball.x, ball.y + ball.r * 0.8); sfx.jump(ball.mass,jumpKind); ball.blink = 0.08;
  return true;
}
// подброс тостером или лопаткой (спека v2.2a §6.2, §6.4): вертикально на LAUNCH_H, заряды полные — дальше игрок подруливает
function launchUp() {
  jumpOwner = null;
  ball.onPlatform = null; ball.vy = -Math.sqrt(2 * GRAV * LAUNCH_H); ball.vx = 0; ball.slide = 0; ball.charges = chargesMax();
  squash(-260); sfx.jump(ball.mass,'spring'); run.campT = 0;
}
function awardFoodCoins(kind) {
  if (run.replay) return 0;
  const base = coinsFor(kind);
  // Один уровень специй даёт одну двадцатую монеты за каждую базовую монету еды.
  const units = base * save.up.spice;
  const bonus = Math.floor((run.spiceUnits % 20 + units) / 20);
  run.spiceUnits += units;
  run.runCoins += base + bonus;
  return base + bonus;
}
function coinsFor(kind) { return Math.round(FOOD_KINDS[kind].coins * tower.tp.coinMul * (isBerserk() ? 2 : 1)); }
let powerHintShown = false;
function onPower(ev) { // события суперсилы: шкала полна, берсерк кончился
  if (ev === 'ready') {
    tone(520, 880, 0.18, 'triangle', 0.16);
    if (!powerHintShown) {
      powerHintShown = true;
      popText(ball.x, ball.y - ball.r - 50, T(touchHints ? 'tapBolt' : 'pressShift'), '#ffe08a', true);
    }
  }
  else if (ev === 'berserkEnd') pulse(-80);
}
// Молния, Shift и E включают берсерк при полной шкале и неисчерпанном лимите.
function tryActivatePower() {
  if (!ball.alive || state !== 'play' || !activatePower()) return false;
  camShake = 10; sfx.big(); popText(ball.x, ball.y - ball.r - 30, T('berserk'), '#ffe08a', true);
  return true;
}
function eat(it) {
  it.dead = true; run.foodEaten++;
  const gain = awardFoodCoins(it.kind);
  ball.mouth = 1; pulse(140);
  burst(it.x, it.y, FOOD_COLOR[it.kind], 12, 260, 0.5, 5, true);
  if (gain) popText(it.x, it.y - 20, '+' + gain, '#ffe08a', isBerserk(), true);
  sfx.eat(it.kind); onPower(powerAdd(ball.onPlatform === null ? 2 : 1)); flyStreakAdd(1); // еда, пойманная в полёте, заряжает вдвое
}
// урон n кусков с точки (fx, fy); false — урон не прошёл (неуязвимость, берсерк, god)
function damage(n, reason, fx, fy) {
  if (god || run.invuln > 0 || isBerserk() || !ball.alive) return false;
  if (reason==='fork') trapSound.fork();
  if (run.shield) {
    run.shield = false; run.invuln = INVULN_HIT;
    burst(ball.x,ball.y,PICKUP_COLORS.sauce,16,220,.4,4);
    popText(ball.x,ball.y-ball.r-12,T('shieldBreak'),PICKUP_COLORS.sauce,true);
    tone(860,340,.14,'triangle',.12);
    return false;
  }
  ball.tape = null;
  jumpOwner = null;
  ball.mass -= n; powerHit(); run.invuln = INVULN_HIT;
  loseMeat(fx, fy, n * 2); jolt(fx, fy, 260); camShake = 10; sfx.hit();
  if (ball.mass > 0) duckMusic(.51,.21);
  ball.vy = Math.min(ball.vy, -260); ball.vx = (ball.x < fx ? -1 : 1) * 200; ball.onPlatform = null;
  if (ball.mass <= 0) { ball.mass = 0; die(reason); } else popText(ball.x, ball.y - ball.r - 10, T('die.' + reason), '#ff7a6b', true);
  return true;
}
function bank() {
  save.earned += run.runCoins - run.bankedCoins;
  run.bankedCoins = run.runCoins;
  save.spiceUnits = run.spiceUnits;
}
function die(reason) {
  if (!ball.alive || god) return;
  clearMovement();
  ball.alive = false; state = 'dead'; run.reason = reason; run.deaths++; tGame = 0; endBerserk();
  sfx.die(); camShake = 16; burst(ball.x, ball.y, '#b9542f', 40, 380, 0.9, 6);
  if (!run.replay) { bank(); persist(); }
  YG.gameplayStop();
}
// «Продолжить» за rewarded: на последней платформе с полной массой (еда больше не лечит); рейтинг башни станет D
function continueRun() {
  if (run.replay) return;
  ball.mass = massMax(); ball.r = radiusFor(ball.mass); // масса и радиус до посадки: placeAt сажает Тефу по ball.r
  respawnAt(platformById(tower.platforms, run.lastLandId) || cpPlatform(run.cp));
  endBerserk(); resetFlies(); resetPours(3); run.invuln = INVULN_CONT; run.usedContinue++; camShake = 0; tGame = 0; state = 'play'; // шкала и потраченный берсерк смерть переживают, серия для мух — нет
}
// «С чекпоинта» бесплатно: смерти уже посчитаны в die(); масло и мухи сброшены
function restartFromCp() {
  if (run.replay) return;
  ball.mass = massMax(); ball.r = radiusFor(ball.mass); respawnAt(cpPlatform(run.cp));
  endBerserk(); resetFlies(); resetFx(); resetPours(4);
  tGame = 0; state = 'play';
}
function restartTower() {
  startTower(tower.tp.N, 0, run.replay, run.daily);
  if (!run.replay) save.cp = 0;
  state = 'play';
}
function nextTower() { startTower(save.tower, 0); state = 'play'; }
function doubleCoins() { if (run.replay || !run.finished || run.usedDouble) return; save.earned += run.runCoins; run.runCoins *= 2; run.bankedCoins = run.runCoins; run.usedDouble = true; persist(); }
// три проверки → буква; «Продолжить» → D
const foodTarget = r => Math.ceil(r.foodTotal * FOOD_SHARE);
function ratingFor(r, tp) {
  const checks = { noDeath: r.deaths === 0, time: r.time <= tp.par, food: r.foodTotal === 0 || r.foodEaten >= foodTarget(r) };
  const n = (checks.noDeath ? 1 : 0) + (checks.time ? 1 : 0) + (checks.food ? 1 : 0);
  return { letter: r.usedContinue ? 'D' : ['C', 'B', 'A', 'S'][n], checks };
}
function bonusCoins(N, letter, bonusPct = 0) { return Math.round(20 * N * BONUS_MULT[letter] * (1 + bonusPct / 100)) * (isExamTower(N) ? 3 : 1); }
function finishTower() {
  if (run.finished) return;
  clearMovement();
  run.finished = true;
  ball.x = clamp(ball.x, roofP.x - roofP.w / 2 + ball.r, roofP.x + roofP.w / 2 - ball.r); ball.y = roofP.y - ball.r; ball.vx = 0; ball.vy = 0; ball.onPlatform = roofP.id; // под экраном финиша Тефа стоит на крыше
  if (run.daily) return completeDailyRun();
  const N = tower.tp.N, rt = ratingFor(run, tower.tp);
  const before=awardItems(save);
  run.rating = rt;
  if (!run.replay) {
    run.bonus = bonusCoins(N, rt.letter, tower.tp.bonusPct);
    run.runCoins += run.bonus;
    bank();
    save.tower = Math.max(save.tower, N + 1);
    save.cp = 0;
  }
  const prev = save.log[N], t = Math.round(run.time * 10) / 10;
  if (!prev || RANK.indexOf(rt.letter) > RANK.indexOf(prev.r) || (rt.letter === prev.r && t < prev.t)) save.log[N] = { r: rt.letter, t };
  if (isExamTower(N) && rt.letter==='S') {
    const skin = examSkin(N);
    if (!save.skins.includes(skin)) save.skins.push(skin);
  }
  save.bestFood=Math.max(save.bestFood||0,run.foodEaten);
  refreshJournal();refreshAwards();
  run.awards=earnedAwards.filter(id=>!before.includes(id));
  persist();
  state = 'finish'; tGame = 0;
  if (isExamTower(N) && rt.letter==='S') sfx.examSkin(); else sfx.finish(); camShake = 8; YG.gameplayStop();
}
function reachCheckpoint(p) {
  run.cp = p.cp;
  if (!run.replay) { save.cp = p.cp; persist(); }
  heal(massMax()); delayPours(4);
  popText(p.x, p.y - 40, T('checkpoint', p.cp), '#8ff0a4', true); sfx.checkpoint();
}
function onLand(p, vy) {
  jumpOwner = null;
  ball.charges = chargesMax();
  if (vy > 80) { squash(Math.min(vy, 900) * 0.5); crumbs(ball.x, ball.y + ball.r); landingSound(p.type, vy); triggerLandingFx(); }
  run.lastLandId = p.id;
  if (!run.visited.has(p.id)) { run.visited.add(p.id); onPower(powerAdd(1)); flyStreakAdd(1); } // только первая посадка: прыжками туда-обратно шкалу не накрутить
  if (p.cp > run.cp) reachCheckpoint(p);
  if (p.roof) finishTower();
}
function updateRun(dt) {
  const tp = tower.tp; run.time += dt; run.bannerT = Math.max(0, run.bannerT - dt);
  if (run.parsleyTime > 0) {
    run.parsleyTime = Math.max(0,run.parsleyTime-dt);
    if (!run.parsleyTime) ball.charges = Math.min(ball.charges, chargesMax());
  }
  const prevBottom = ball.y + ball.r, wasOn = ball.onPlatform;
  if (wasOn !== tower.platforms[0].id) run.leftStart = true;
  const readingIntro = run.bannerT > 0 && !run.leftStart;
  movePlayer(dt);
  if (ball.onPlatform === null && !ball.tape) { ball.vy += GRAV * dt; ball.x += ball.vx * dt; ball.y += ball.vy * dt; }
  if (ball.x < ball.r || ball.x > W-ball.r) {
    const side=ball.x<ball.r ? 1 : -1;
    ball.x=side===1 ? ball.r : W-ball.r;
    const rough=!isBerserk() && graterAtWall(tower.hazards,side,ball.y,ball.r);
    if (rough && Math.abs(ball.vx)>80 && run.time >= (rough.nextScrape || 0)) {
      trapSound.grater(); rough.nextScrape=run.time+.4;
    }
    ball.vx=rough ? 0 : side*Math.abs(ball.vx)*.6;
  }
  for (const e of updatePlatforms(dt, tower.platforms, tp, readingIntro)) {
    if (e.type === 'crumble') { burst(e.p.x, e.p.y, '#f6c343', 16, 200, 0.6, 4); if (Math.abs(e.p.y-ball.y)<worldView.height/2) sfx.crumble(); continue; }
    if (e.type === 'launch') { launchUp(); continue; } // тостер или лопатка подбрасывают — и в берсерке тоже
    if (isBerserk()) continue; // спека §4.4: в берсерке Тефа не горит — ни урона, ни подброса; таймер сковородки уже сброшен в platforms.js
    damage(1, e.p.type === 'pan' ? 'pan' : 'heat', e.p.x, e.p.y + 40);
    if (!ball.alive) return;
    ball.onPlatform = null; ball.vy = -700; ball.vx = 0; // спека §3.2: автопрыжок строго вверх — боковой отброс урона сдувал с узкой сковородки в пропасть
  }
  if (ball.onPlatform === null && !ball.tape) {
    const vy = ball.vy, p = tryLand(tower.platforms, prevBottom);
    if (p) { onLand(p, vy); if (state !== 'play') return; }
  }
  if (ball.y + ball.r < roofP.y) { finishTower(); return; } // финиш — линия крыши: Тефа выше неё — башня пройдена, садиться не нужно, опасности уже не бьют (плейтест владельца v2.2a)
  run.campT = ball.onPlatform !== null && ball.onPlatform === wasOn ? run.campT + dt : 0;
  const st = platformById(tower.platforms, ball.onPlatform);
  ball.hot = st ? panHeat(st, tp) : Math.max(0, ball.hot - dt * 2);
  run.flyCd = Math.max(0, run.flyCd - dt);
  const grounded = ball.onPlatform !== null; // новые угрозы ждут посадки: в полёте среагировать нечем (плейтест владельца v2.2a)
  const swarm = tp.effects.swarm || tp.effects.feast;
  const allowAmbient = grounded && !st?.teachingSurface;
  if (allowAmbient && run.flyCd <= 0 && flyWanted(dt, power.flyStreak, run.campT, isBerserk(), powerReady(), swarm, run.foodEaten - run.lastFlyMeal)) {
    spawnFly(); run.flyCd = swarm ? FLY_CD * 0.65 : FLY_CD;
    run.lastFlyMeal = run.foodEaten; run.campT = 0;
  }
  for (const p of tower.pickups) {
    if (!p.dead && Math.hypot(p.x-ball.x,p.y-ball.y) < ball.r*.92+15) collectPickup(p);
  }
  const hev = updateHazards(dt, tower.hazards, { tp, readingIntro, berserk: isBerserk(), invuln: run.invuln, camY }).concat(updatePours(dt, { tp, berserk: isBerserk(), camY, platforms: tower.platforms, grounded: allowAmbient }));
  for (const e of hev) {
    if (e.type === 'hit') {
      const tookDamage = damage(1, e.reason, e.x, e.y);
      if (tookDamage && e.reason === 'rat') { trapSound.rat(); fleeAfterBite(e.h); }
    }
    else if (e.type === 'flyGaveUp') { onPower(powerAdd(3)); flyStreakAdd(3); popText(e.h.x, e.h.y, T('flyGone'), 'rgba(255,255,255,0.7)'); }
    else if (e.type === 'eaten') { const gain = awardFoodCoins('meat'); heal(1); burst(e.x, e.y, e.what === 'fly' ? '#2b2b2b' : '#ff9a2a', 10, 200, 0.4, 3); if (gain) popText(e.x, e.y, '+' + gain, '#ffe08a', true); sfx.eat(e.what); }
    else if (e.type === 'smash') { if (ball.tape === e.h) ball.tape = null; if (!run.replay) run.runCoins += 2; burst(e.x, e.y, '#ddd', 14, 300, 0.5, 4); sfx.smash(); }
    if (!ball.alive) return;
  }
  for (const it of tower.items) {
    if (it.dead || Math.abs(it.y - ball.y) > 200) continue;
    if (isBerserk()) { const dx0 = ball.x - it.x, dy0 = ball.y - it.y, d = Math.hypot(dx0, dy0); if (d > 0 && d < ball.r + 140) { const s = Math.min(d, 300 * dt); it.x += dx0 / d * s; it.y += dy0 / d * s; } } // магнит только в берсерке
    const dx = it.x - ball.x, dy = it.y - ball.y;
    if (dx * dx + dy * dy < (it.r + ball.r * 0.92) ** 2) eat(it);
  }
  const pe = updatePower(dt); if (pe) onPower(pe);
  const apex = ball.onPlatform === null && ball.vy < 0 ? ball.y - ball.vy * ball.vy / (2 * GRAV) : ball.y; // вершина текущего полёта
  if (ball.onPlatform !== null) camGoal = Math.min(camGoal, ball.y - standingLookAhead());
  camGoal = Math.min(camGoal, apex - ball.r - worldView.height * CAM.win); camDamp(dt);
  if (ball.y - ball.r < camY) { camY = ball.y - ball.r; camV = Math.min(camV, ball.vy); } // страховка: Тефа не уходит за верх
  run.progress = Math.max(run.progress, clamp(-ball.y / tp.height, 0, 1));
  if (ball.y + ball.r > camY + worldView.height - BAND_H + BAND_SINK) { if (god) respawnAt(platformById(tower.platforms, run.lastLandId) || cpPlatform(run.cp)); else { die('fall'); return; } }
  run.invuln = Math.max(0, run.invuln - dt);
  ball.mouth = Math.max(0, ball.mouth - dt * 3);
  ball.face = lerp(ball.face, clamp(ball.vx / 300, -1, 1), 1 - Math.pow(0.02, dt));
}
function update(dt) {
  tGame += dt;
  if(state==='play' && ball.alive) {
    updateRun(dt);
    if(state==='play')tickOutfitFx(dt);
    else clearOutfitFx();
  }
  // Даже после последнего укуса крыса успевает скрыться за экраном результатов.
  if (tower?.tp.theme === 'cellar') {
    for (const h of tower.hazards) if (h.phase === 'flee' && !h.gone) advanceFleeingRat(h, dt);
  }
  ball.blink -= dt; if (ball.blink < -rnd(2, 5)) ball.blink = 0.1;
  updateBody(dt); updateFx(dt);
  camShake = Math.max(0, camShake - dt * 40); shakeX = rnd(-camShake, camShake); shakeY = rnd(-camShake, camShake);
}
expose({
  get state() { return state; }, set state(v) { state = v; }, get tower() { return tower; }, get run() { return run; }, get camY() { return camY; },
  get platforms() { return tower ? tower.platforms : []; }, get hazards() { return tower ? tower.hazards : []; }, get items() { return tower ? tower.items : []; },
  BAND_H, BAND_SINK, setRunCoins(n) { run.runCoins = n; }, setGod(v) { god = !!v; }, setCamY(v) { camY = v; camReset(); }, CAM, massMax, chargesMax, coinsFor, heal,
  startTower, jumpTo, tryActivatePower, damage, die, continueRun, restartFromCp, restartTower, nextTower, finishTower, doubleCoins, ratingFor, bonusCoins, update,
});
