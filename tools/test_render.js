// node tools/test_render.js — рендер и экраны не падают на proxy-контексте; тексты HUD, титула, смерти и финиша; локализация
const assert = require('assert');
const noop = () => {};
const texts = [], styles = [], dashes = [], glows = [], rects = []; // styles: цвета заливки и обводки; dashes: setLineDash; glows: shadowBlur > 0; rects: fillRect с текущей заливкой
let fill = '';
const ctx = new Proxy({}, { get: (t, k) => k === 'fillText' ? s => texts.push(String(s)) : k === 'setLineDash' ? a => dashes.push(a)
    : k === 'fillRect' ? (x, y, w, h) => rects.push({ x, y, w, h, fill }) : /Gradient$/.test(k) ? () => ({ addColorStop: noop }) : noop,
  set: (t, k, v) => { if (k === 'fillStyle' || k === 'strokeStyle') styles.push(String(v)); if (k === 'fillStyle') fill = String(v); if (k === 'shadowBlur' && v > 0) glows.push(v); return true; } });
(async () => {
  // На телефоне остаётся молния. На компьютере рядом с ней видна клавиша.
  for (const touch of [false, true]) {
    const game = require('./_env')(ctx, {touch});
    const d = game.dbg();
    await game.boot();
    for (const lang of ['ru', 'en', 'tr']) {
      d.setLang(lang);
      texts.length = 0; d.titleScreen();
      assert.ok(texts.includes(d.T(touch ? 'thumbHint' : 'hint1')));
      assert.equal(texts.some(line => line.includes('Shift')), !touch);
    }
    d.setLang('ru');
    d.state = 'play';
    texts.length = 0; d.drawHUD();
    assert.ok(!texts.includes('Shift'));
    d.power.v = d.POWER_FULL - 1;
    Object.assign(d.items[0], {x:d.ball.x, y:d.ball.y});
    d.update(.016);
    assert.ok(d.texts.some(t => t.str === (touch ? 'Жми на молнию!' : 'Жми Shift!')));
    texts.length = 0; d.drawHUD();
    assert.equal(texts.includes('Shift'), !touch);
    if (touch) {
      game.key('ArrowRight'); game.keyUp('ArrowRight');
      texts.length = 0; d.drawHUD();
      assert.ok(texts.includes('Shift'), 'внешняя клавиатура на сенсорном устройстве');
      game.touch('pointerdown', d.BZ_BTN.x, d.BZ_BTN.y);
    } else game.key('ShiftRight');
    assert.ok(d.isBerserk());
    texts.length = 0; d.drawHUD();
    assert.ok(!texts.includes('Shift'));
  }
  for (const size of [[480, 854], [1280, 720]]) {
    const g = require('./_env')(ctx, { width: size[0], height: size[1] }); const d = g.dbg(); await d.YG.init(); await d.loadSave();
    d.drawTefa(ctx, 100, 100, 40, { sx: 1.1, sy: 0.9, tilt: 0.2, face: 0.5, mouth: 0.5, blink: true, hot: 0.5, berserk: true, alpha: 0.5 });
    for (const cur of [4, 3, 2, 1]) for (const extra of [{}, { heal: 0.5 }, { tint: 1 }, { charged: true }, { berserk: true }, { blink: true, mouth: 0.8, face: -1, hot: 0.7 }])
      d.drawTefa(ctx, 100, 100, 40, Object.assign({ hp: { cur, max: 4 } }, extra)); // все состояния жизней с эффектами
    d.startTower(3); d.state = 'title'; d.drawBg(); d.drawWorld(); d.titleScreen(); d.loadingScreen();
    d.state = 'play'; d.spawnFly(true); d.popText(240, 0, '+5', '#fff', true); d.resetPours(100); d.startPour(200); for (let i = 0; i < 30; i++) d.update(0.016);
    d.drawWorld(); for (let i = 0; i < 30; i++) d.update(0.016); // предупреждение налива, потом капли и пятна
    for (const h of d.hazards) { h.y = d.ball.y; if (h.type === 'knife') h.phase = 'wind'; }
    for (const p of d.platforms) if (p.type === 'pan') p.hotT = 1.5;
    for (const kind of ['ketchup', 'pasta', 'meat']) d.drawItem({ kind, x: 100, y: d.camY + 300, seed: 0 }); // новые формы еды
    d.drawPlatform({ id: 900, type: 'cheese', x: 240, y: d.camY + 400, w: 120, crumbleT: 0.2 }); d.drawPlatform({ id: 901, type: 'cheese', x: 240, y: d.camY + 500, w: 120, gone: true }); // сыр целый, крошится и пропавший
    d.drawBg(); d.drawWorld(); d.drawHUD(); d.pausedScreen(true); d.pausedScreen(false);
    d.YG.adStub = { kind: 'rewarded', until: 0 }; d.adStubScreen(); d.YG.adStub = null; d.adStubScreen();
  }
  const g = require('./_env')(ctx); const d = g.dbg(); await d.YG.init(); await d.loadSave(); d.startTower(1);
  for (const lang of ['ru', 'en', 'tr']) {
    d.setLang(lang);
    d.save.tower = 5; d.startTower(5); texts.length = 0; d.titleScreen();
    assert.ok(texts.includes(d.T('until.pendulum', 1)));
    d.state = 'play'; d.finishTower(); texts.length = 0; d.finishScreen(true);
    assert.ok(texts.includes(d.T('unlock.pendulum')));
    assert.ok(d.buttons.find(b => b.id === 'next').y < 820);
    d.nextTower(); assert.equal(d.tower.tp.N, 6);
    assert.ok(d.hazards.some(h => h.type === 'pendulum'));
    texts.length = 0; d.titleScreen(); assert.ok(texts.includes(d.T('hint.pendulum')));
    assert.ok(texts.includes(d.T('until.mousetrap',1)));
    d.state = 'play'; d.finishTower(); texts.length = 0; d.finishScreen(true);
    assert.ok(texts.includes(d.T('unlock.mousetrap')));
    d.nextTower(); assert.equal(d.tower.tp.N, 7);
    assert.ok(d.hazards.some(h => h.type === 'mousetrap'));
    texts.length = 0; d.titleScreen(); assert.ok(texts.includes(d.T('hint.mousetrap')));
    assert.ok(!texts.includes(d.T('until.mousetrap',0)));
    for (const [n,type] of [[8,'burner'],[9,'tape'],[10,'mallet'],[11,'roller'],[12,'hood'],[13,'fork'],[14,'splash'],[15,'grater']]) {
      assert.ok(texts.includes(d.T('until.'+type,1)));
      d.state = 'play'; d.finishTower(); texts.length = 0; d.finishScreen(true);
      assert.ok(texts.includes(d.T('unlock.'+type)));
      d.nextTower(); assert.equal(d.tower.tp.N,n);
      assert.ok(d.hazards.some(h => h.type === type));
      texts.length = 0; d.titleScreen(); assert.ok(texts.includes(d.T('hint.'+type)));
    }
  }
  d.setLang('ru'); d.save.log={}; d.save.skins=[]; d.startTower(1);
  // уровни жизней по таблице спеки v2.1.1 §3.2: последний кусок — паника при любом максимуме
  const lv = (c, m) => d.tefaHpLevel(c, m);
  assert.deepStrictEqual([lv(4, 4), lv(3, 4), lv(2, 4), lv(1, 4)], [0, 1, 2, 3]);
  assert.deepStrictEqual([lv(6, 6), lv(5, 6), lv(4, 6), lv(3, 6), lv(2, 6), lv(1, 6)], [0, 1, 1, 2, 2, 3]);
  // Тефа рисуется без светлого ободка: ни одного stroke-эллипса вокруг неё в drawWorld нет (проверяется глазами на снимках)
  // титул: башня, тема, кнопка «Играть»; с чекпоинтом — строка чекпоинта
  texts.length = 0; d.state = 'title'; d.titleScreen(); assert.ok(texts.includes('Башня 1') && texts.includes('Кухня')); assert.deepStrictEqual(d.buttons.map(b => b.id), ['play','shop','daily','wardrobe','awards','sound','language']);
  d.save.cp = 1; texts.length = 0; d.titleScreen(); assert.ok(texts.includes('Чекпоинт 1')); d.save.cp = 0;
  // темы (спека v2.2a §5): фон каждой темы рисуется, на титуле её название; при старте башни плашка «Башня N · Тема» на 1.5 с
  for (const n of [1,2,3,4,5,6,21,24,27,29]) { d.startTower(n); d.state = 'title'; d.drawBg(); d.drawWorld(); d.drawBand(); texts.length = 0; d.titleScreen(); assert.ok(texts.includes(d.T('theme.' + d.themeFor(n).id)+(n===5?' · '+d.T('exam'):'')), 'на титуле тема башни ' + n); }
  d.startTower(2); d.state = 'play'; texts.length = 0; d.drawHUD(); assert.ok(texts.includes('Башня 2 · Холодильник'), 'плашка темы при старте');
  for (let i = 0; i < 100; i++) d.update(0.016); texts.length = 0; d.drawHUD(); assert.ok(!texts.some(t => t.includes(' · ')), 'через 1.6 с плашки нет');
  for (const [lang, want] of [['en', 'Tower 2 · Fridge'], ['tr', 'Kule 2 · Buzdolabı']]) { d.setLang(lang); d.startTower(2); d.state = 'play'; texts.length = 0; d.drawHUD(); assert.ok(texts.includes(want), lang + ': плашка ' + want); }
  d.setLang('ru');
  d.startTower(1);
  // HUD: шкала силы, монеты, башня; панели серии и иконок массы нет; при лимите больше одного — остаток берсерков
  d.state = 'play'; d.setRunCoins(12); d.powerAdd(12); texts.length = 0; d.drawHUD(); assert.ok(texts.includes('● 12') && texts.includes('Башня 1'));
  assert.ok(!texts.some(t => /Серия|Streak/.test(t)), 'панели серии нет'); assert.ok(!texts.some(t => t.startsWith('×')), 'при лимите 1 число не пишется');
  d.powerAdd(d.POWER_FULL); d.drawWorld(); d.drawHUD(); d.tryActivatePower(); d.drawWorld(); d.drawHUD(); // полная шкала и берсерк рисуются
  d.startTower(1); d.state = 'play'; d.save.up.fury = 1; texts.length = 0; d.drawHUD(); assert.ok(texts.includes('×2'), 'остаток берсерков'); d.save.up.fury = 0;
  // всплывающие надписи из одной точки не налезают: следующая встаёт на высоту строки выше (крупная 34 px, мелкая 26)
  d.resetFx(); d.popText(200, 500, 'Берсерк!', '#fff', true); d.popText(200, 500, '+6', '#fff', true); d.popText(210, 505, '+1', '#fff');
  assert.deepStrictEqual(d.texts.map(t => t.y), [500, 466, 432]);
  d.resetFx(); d.popText(240, 500, 'Тапни по Тефе!', '#fff', true); d.popText(330, 500, '+2', '#fff');
  assert.ok(d.texts[1].y <= 500 - 34, 'широкая надпись мешает соседке по своей ширине, а не только по центру');
  d.resetFx(); d.popText(200, 500, 'a', '#fff'); d.texts[0].t = 0.5; d.popText(200, 500, 'b', '#fff'); assert.strictEqual(d.texts[1].y, 500, 'старая надпись уже уплыла вверх');
  d.resetFx(); d.popText(200, 500, 'a', '#fff'); d.texts[0].t = 0.25; d.popText(200, 500, 'b', '#fff'); assert.strictEqual(d.texts[1].y, 500 - 0.25 * 70 - 26, 'новая встаёт над текущим положением всплывающей');
  // надпись у края целиком в поле: центр сдвигается внутрь по оценке ширины (крупный шрифт до 9.5 px на половину буквы, мелкий до 6.6)
  d.resetFx(); d.popText(470, 500, 'Тапни по Тефе!', '#fff', true); d.popText(5, 400, '+3', '#fff');
  assert.ok(d.texts[0].x < 470 && d.texts[0].x + 14 * 9.5 <= 480 - 8, 'крупная надпись не вылезает за правый край: ' + d.texts[0].x);
  assert.ok(d.texts[1].x - 2 * 6.6 >= 8, 'мелкая надпись не вылезает за левый край: ' + d.texts[1].x);
  // предупреждения об опасности без пунктира (плейтест 2026-09-25, вариант A листа shots/design_warn_round1.png): столб налива —
  // мягкий свет, нож на замахе вспыхивает, у лопастей красный ореол
  d.startTower(3); d.state = 'play'; dashes.length = 0; glows.length = 0;
  d.drawHazard({ type: 'knife', x: 240, y: d.camY + 300, by: d.camY + 150, t: 0.3, phase: 'rest' }); assert.strictEqual(glows.length, 0, 'нож в покое не светится');
  d.drawHazard({ type: 'knife', x: 240, y: d.camY + 300, by: d.camY + 150, t: 1.5, phase: 'wind' }); assert.ok(glows.length > 0, 'нож на замахе вспыхивает');
  d.drawHazard({ type: 'blades', x: 240, y: d.camY + 300, ang: 0 });
  d.resetPours(1e9); d.startPour(200); d.drawPours(); d.resetPours(1e9);
  assert.ok(!dashes.some(a => a && a.length), 'предупреждения без пунктира');
  // язык цветов (спека v2.1.1 §8): шкала силы золотая и не берёт оранжевый масла и красный опасности ни в одном состоянии;
  // у лопастей оранжево-красная ступица, у ножа на замахе оранжево-красная кромка
  const DANGER = /^#ff(9a2a|5a36|7a2a)$/i;
  d.startTower(1); d.state = 'play';
  for (const [name, setup] of [['копится', () => d.powerAdd(10)], ['готова', () => d.powerAdd(d.POWER_FULL)], ['берсерк', () => d.tryActivatePower()]]) {
    setup(); styles.length = 0; d.drawPowerMeter();
    assert.ok(styles.length && !styles.some(s => DANGER.test(s)), 'шкала «' + name + '» без цветов опасности: ' + styles.join(' '));
  }
  styles.length = 0; d.drawHazard({ type: 'blades', x: 240, y: d.camY + 300, ang: 0 }); assert.ok(styles.includes('#ff5a36'), 'ступица лопастей оранжево-красная');
  styles.length = 0; d.drawHazard({ type: 'knife', x: 240, y: d.camY + 300, by: d.camY + 150, t: 1.5, phase: 'wind' }); assert.ok(styles.includes('#ff5a36'), 'кромка ножа на замахе оранжево-красная');
  // смерть: причина, кнопки по флагам
  d.startTower(1); d.state = 'play'; d.die('blades'); d.deadScreen(false); assert.strictEqual(d.buttons.length, 0, 'до 0.6 с кнопок нет');
  texts.length = 0; d.deadScreen(true); assert.ok(texts.includes('Шлёп!') && texts.includes('Лопасти')); assert.deepStrictEqual(d.buttons.map(b => b.id), ['continue', 'restart', 'home']);
  d.run.cp = 1; d.deadScreen(true); assert.deepStrictEqual(d.buttons.map(b => b.id), ['continue', 'cp', 'restart', 'home']);
  d.continueRun(); d.die('fall'); d.deadScreen(true); assert.deepStrictEqual(d.buttons.map(b => b.id), ['cp', 'restart', 'home'], 'продолжить один раз');
  const b = d.buttons[0]; assert.strictEqual(d.hitButton(b.x, b.y).id, 'cp'); assert.strictEqual(d.hitButton(b.x + b.w, b.y), null);
  // финиш: буква, галочки, награда, кнопки; после удвоения кнопки ×2 нет
  d.save.earned = d.save.spent;
  Object.assign(d.save,{tower:1,log:{},seenAwards:[]});
  d.startTower(1); d.state = 'play'; d.run.foodEaten = d.run.foodTotal; d.setRunCoins(3); d.finishTower(); texts.length = 0; d.finishScreen(true);
  assert.ok(texts.includes('Башня 1 пройдена!') && texts.includes('S') && texts.some(t => t.startsWith('✓ Без смертей')) && texts.some(t => t.includes('Награда +40')));
  assert.deepStrictEqual(d.buttons.map(b => b.id), ['awards','double', 'next','home']);
  d.doubleCoins(); texts.length = 0; d.finishScreen(true); assert.deepStrictEqual(d.buttons.map(b => b.id), ['awards','next','shop','home']); assert.ok(texts.some(t => t.includes('×2')));
  d.startTower(1); d.state = 'play'; d.run.deaths = 1; d.run.foodEaten = d.run.foodTotal; d.finishTower(); texts.length = 0; d.finishScreen(true); assert.ok(texts.includes('A') && texts.some(t => t.startsWith('✗ Без смертей')));
  d.startTower(5); d.state='play'; d.run.time=64; d.run.foodEaten=2; d.run.deaths=1;
  for(const lang of ['ru','en','tr']) {
    d.setLang(lang); texts.length=0; d.pausedScreen(true);
    assert.ok(texts.includes(d.T('exam.prize',d.T('skin.chef'))));
    assert.ok(texts.includes('×') && texts.includes('1:04 / '+d.fmtTime(d.tower.tp.par)));
    assert.ok(texts.includes('2 / '+Math.ceil(d.run.foodTotal*.8)));
    assert.equal(d.fmtTime(d.tower.tp.par),lang==='en'?'2:55.2':'2:55,2');
    assert.notEqual(d.fmtTime(d.tower.tp.par+.01),d.fmtTime(d.tower.tp.par));
  }
  d.setLang('ru'); d.startTower(1); d.state='play'; d.finishTower();
  // названия тем на трёх языках
  for (const lang of ['ru', 'en', 'tr']) { d.setLang(lang); for (const id of ['kitchen', 'fridge', 'oven', 'cellar', 'feast']) assert.ok(d.T('theme.' + id) && d.T('theme.' + id) !== 'theme.' + id, lang + ': название темы ' + id); }
  d.setLang('ru');
  assert.deepStrictEqual(['kitchen', 'fridge', 'oven', 'cellar', 'feast'].map(id => d.T('theme.' + id)), ['Кухня', 'Холодильник', 'Духовка', 'Погреб', 'Пиршественный зал']);
  // локализация и тексты без гендерных форм
  d.setLang('en'); texts.length = 0; d.finishScreen(true); assert.ok(texts.includes('Tower 1 cleared!'));
  d.setLang('tr'); texts.length = 0; d.deadScreen(true); assert.ok(texts.includes('Pat!'));
  d.setLang('ru'); for (const k of ['die.fall', 'die.fly', 'die.blades', 'die.pan', 'die.oil', 'die.knife']) assert.ok(!/упал|сгорел|умер/i.test(d.T(k)), k);
  assert.strictEqual(d.fmtTime(75), '1:15');
  // заживление в браузере берёт тело и сырой фарш из кэша: без кэша кадр — около 28 тысяч операций рисования
  // (зерно заново, ~10 мс в Chrome), из кэша — около 1200 (контуры укуса и две готовые картинки)
  let ops = 0; const cctx = new Proxy({}, { get: (t, k) => /Gradient$/.test(k) ? () => ({ addColorStop: noop })
    : ['save', 'restore', 'translate', 'rotate', 'scale', 'setTransform', 'setLineDash'].includes(k) ? noop : () => { ops++; }, set: () => true });
  document.createElement = () => ({ width: 0, height: 0, getContext: () => cctx }); // canvas-заглушка включает кэш
  const healPose = h => ({ hp: { cur: 3, max: 4 }, heal: h }), cache0 = d.tefaCacheSize;
  d.drawTefa(cctx, 100, 100, 40, healPose(0.3)); // первый кадр печёт тело уровня и сырой фарш
  assert.ok(d.tefaCacheSize - cache0 <= 2, 'заживление добавляет в кэш не больше двух картинок');
  ops = 0; d.drawTefa(cctx, 100, 100, 40, healPose(0.6));
  assert.ok(ops < 3000, 'кадр заживления из кэша, без зерна: ' + ops + ' операций');
  // тело печётся под целевой радиус массы (pose.bake), а не под радиус, который плавно догоняет массу после удара:
  // промежуточные радиусы не пекут новых тел (финальное ревью v2.1.1: каждое перепекание — рывок в 10+ мс)
  d.drawTefa(cctx, 100, 100, 38, { hp: { cur: 3, max: 4 }, bake: 34 }); const baked = d.tefaCacheSize;
  for (const r of [37, 36, 35, 34.2]) { ops = 0; d.drawTefa(cctx, 100, 100, r, { hp: { cur: 3, max: 4 }, bake: 34 }); assert.ok(ops < 300, 'радиус ' + r + ': тело из кэша, ' + ops + ' операций'); }
  assert.strictEqual(d.tefaCacheSize, baked, 'пока радиус догоняет массу, кэш не растёт');
  // вытесняется давно неиспользованная картинка: тело, которое рисуется каждый кадр, не перепекается, сколько бы
  // других размеров ни прошло через кэш
  let rebakes = 0; d.drawTefa(cctx, 100, 100, 38, { hp: { cur: 4, max: 4 }, bake: 38 }); // частое тело испечено заранее
  for (let k = 0; k < 24; k++) {
    d.drawTefa(cctx, 100, 100, 20 + 4 * k, { hp: { cur: 4, max: 4 }, bake: 20 + 4 * k });
    ops = 0; d.drawTefa(cctx, 100, 100, 38, { hp: { cur: 4, max: 4 }, bake: 38 }); if (ops > 3000) rebakes++;
  }
  assert.strictEqual(rebakes, 0, 'частое тело не вытесняется из кэша');
  delete document.createElement;
  // В коротком окне над баннером строка модификаторов отделена от основной кнопки.
  {
    const pen = require('canvas').createCanvas(390, 548).getContext('2d');
    const menu = require('./_env')(pen, {width:390, height:548}).dbg();
    await menu.YG.init(); await menu.loadSave();
    const lines = new Map();
    pen.fillText = (text, x, y) => {
      const ink = pen.measureText(text);
      lines.set(text, {top:y-ink.actualBoundingBoxAscent, bottom:y+ink.actualBoundingBoxDescent});
    };
    for (const lang of ['ru', 'en', 'tr']) for (const n of [6, 11, 16]) {
      menu.setLang(lang); menu.startTower(n); lines.clear(); menu.titleScreen();
      const play = menu.buttons.find(b => b.id === 'play');
      assert.equal(menu.view.offY + play.y * menu.view.scale, menu.view.winH / 2, 'центр кнопки по высоте игрового окна');
      const mods = [...lines].find(([text]) => text.endsWith('+' + menu.tower.tp.bonusPct + '%'));
      assert.ok(mods, 'на титуле показаны модификаторы башни '+n);
      const debut = menu.towerMilestones().find(u => u.tower === n);
      const paragraph = lines.get(menu.T('hint.' + (debut?.type ?? menu.tower.tp.theme)));
      const above = (mods[1].top - paragraph.bottom) * menu.view.scale;
      const below = (play.y - play.h / 2 - mods[1].bottom) * menu.view.scale;
      assert.ok(above > 0 && Math.abs(above - below) <= 1,
        lang+' · башня '+n+' · отступы вокруг модификатора '+above.toFixed(1)+' и '+below.toFixed(1)+' px');
      const next = menu.towerMilestones().find(u => u.tower > n);
      const hint = lines.get(menu.T('until.'+next.type, next.tower-n));
      assert.ok(hint.top > play.y + play.h / 2 && hint.bottom < 551);
    }
  }
  // арт тем (спека v2.2c §6, §8): без картинок artBg → false и рисуется старый фон; с картинками (здесь — холсты) artPrepare
  // печёт слои темы, artBg покрывает поле при любом camY (нет щелей на стыках повторов); ожидание картинок не дольше maxMs
  { const { createCanvas } = require('canvas'); const real = createCanvas(480, 854), rctx = real.getContext('2d');
    const g4 = require('./_env')(rctx); const d4 = g4.dbg(); await d4.YG.init(); await d4.loadSave(); d4.startTower(2);
    document.createElement = () => createCanvas(1, 1);
    const b = d4.fieldBounds(); assert.strictEqual(d4.artBg('fridge', b), false, 'без картинок арта нет');
    const t0 = Date.now(); d4.ART_IMG.oven = null; await d4.artPrepare('oven', 60); assert.ok(Date.now() - t0 < 1000 && !d4.ART.oven, 'картинки не пришли — ждём не дольше maxMs и живём без арта');
    assert.strictEqual(d4.artWarm(), false, 'прогрев: следующая тема ещё не готова'); d4.ART_IMG.oven = undefined; delete d4.ART_IMG.oven;
    const pic = (w, h, c) => { const cv = createCanvas(w, h), g = cv.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, w, h); return cv; };
    const towerOf = { kitchen: 1, fridge: 2, oven: 3, cellar: 4, feast: 5, bakery:21, tea:24, smokehouse:29 };
    for (const theme of Object.keys(d4.ART_SRC)) { // каждая тема на своей башне: картинки-заглушки по списку имён, слои, покрытие поля, бюджет памяти
      d4.startTower(towerOf[theme]); d4.ART_IMG[theme] = Object.fromEntries(d4.ART_SRC[theme].map((n, i) => [n, pic(n === 'back' ? 96 : 30 + i * 7, n === 'back' ? 140 : 72, n === 'back' ? '#889' : '#a75')]));
      const imgs = d4.ART_IMG[theme];
      if (theme === 'fridge') {
        imgs.milk = pic(240, 480, '#101010');
        const label = imgs.milk.getContext('2d');
        label.fillStyle = '#f0f0f0'; label.fillRect(120, 0, 120, 480);
      }
      await d4.artPrepare(theme); const a = d4.ART[theme];
      if (theme === 'fridge') {
        assert.ok(a.back.length >= 2 && typeof a.anim === 'function', 'холодильник со стеклянными полками');
        const shelf = a.back[1].c, scale = shelf.width / 480;
        const cx = Math.round(400 * scale), cy = Math.round(1450 * scale);
        const line = shelf.getContext('2d').getImageData(cx - 8, cy, 17, 1).data;
        const red = dx => line[(8 + dx) * 4];
        const contrast = red(8) - red(-8);
        assert.ok(contrast > 90 && red(2) - red(-2) > .8 * contrast, 'граница этикетки на полке остаётся резкой');
      } else assert.strictEqual(a.scene, imgs.scene, theme + ': цельная сцена рисуется в исходном разрешении');
      assert.ok(!a.front && typeof d4.artFg === 'undefined', theme + ': арт ничего не рисует поверх мира — размытая вещь у края закрывала Тефу и платформы (плейтест владельца 30.09)');
      const mpx = (a.back || []).reduce((s, l) => s + l.c.width * l.c.height, a.scene ? a.scene.width * a.scene.height : 0) / 1e6; assert.ok(mpx <= 6, theme + ': холсты слоёв ' + mpx.toFixed(1) + ' МПкс, не больше 6');
      await d4.artPrepare(theme); assert.strictEqual(d4.ART[theme], a, 'повторный artPrepare (смерть, «Продолжить», «Заново») не печёт заново');
      assert.ok(Object.keys(d4.ART).length <= 2, 'испечены не больше двух тем — текущая и следующая, память телефона');
      for (const cy of [0, -1234, -5000, -12345]) { d4.setCamY(cy); rctx.fillStyle = '#f0f'; rctx.fillRect(0, 0, 480, 854); assert.ok(d4.artBg(theme, b), 'арт рисуется');
        const px = rctx.getImageData(0, 0, 480, 854).data; let holes = 0; for (let y = 0; y < 854; y += 20) for (let x = 0; x < 480; x += 20) { const i = (y * 480 + x) * 4; if (px[i] === 255 && px[i + 1] === 0 && px[i + 2] === 255) holes++; }
        assert.strictEqual(holes, 0, theme + ', camY ' + cy + ': поле покрыто без щелей'); } }
    // финальное ревью v2.2c: прогрев следующей темы не выбрасывает текущую (иначе она перепекается в кадре через 0.7 с после
    // «Дальше»); во время игры ничего не печётся — artBg рисует только готовое, artWarm ждёт экрана вне игры
    d4.startTower(2); d4.state = 'title'; delete d4.ART.fridge; delete d4.ART.oven; await d4.artPrepare('fridge'); const fr = d4.ART.fridge;
    const warm = () => { let r = false; for (let i = 0; i < 5 && !r; i++) r = d4.artWarm(); return r; }; // таймер зовёт, пока не готово
    assert.strictEqual(warm(), true, 'следующая тема (духовка) испечена прогревом'); assert.deepStrictEqual(Object.keys(d4.ART).sort(), ['fridge', 'oven'], 'испечены текущая и следующая');
    d4.setCamY(0); assert.ok(d4.artBg('fridge', b)); assert.strictEqual(d4.ART.fridge, fr, 'текущая тема после прогрева та же, не перепечена');
    d4.startTower(3); d4.state = 'play'; delete d4.ART.oven; assert.strictEqual(d4.artBg('oven', b), false, 'в игре artBg не печёт — рисует старый фон'); assert.ok(!d4.ART.oven);
    assert.strictEqual(d4.artWarm(), false, 'в игре прогрев ждёт'); assert.ok(!d4.ART.cellar);
    await d4.artPrepare('oven', 0); assert.ok(d4.ART.oven && d4.artBg('oven', b), 'artPrepare печёт и arтBg рисует'); d4.state = 'finish'; assert.strictEqual(warm(), true); assert.ok(d4.ART.cellar, 'вне игры прогрев печёт следующую');
    delete document.createElement; }
  // финальное ревью v2.2c: шов между повторами задника при дробном масштабе экрана (390×844 → scale 0.8125) — антиалиас кромок
  // двух соседних drawImage давал строку, где просвечивала подложка; проверяем поверх розовой подложки
  { const { createCanvas } = require('canvas'); const real = createCanvas(390, 844), rctx = real.getContext('2d');
    const g5 = require('./_env')(rctx, { width: 390, height: 844 }); const d5 = g5.dbg(); await d5.YG.init(); await d5.loadSave(); d5.startTower(2); d5.state = 'play';
    // При запуске через file:// браузер может разрешать drawImage и запрещать чтение пикселей изображения.
    document.createElement = () => {
      const canvas = createCanvas(1, 1);
      canvas.getContext('2d').getImageData = () => { throw new DOMException('Local image', 'SecurityError'); };
      return canvas;
    };
    const b = d5.fieldBounds();
    const pic = (w, h, c) => { const cv = createCanvas(w, h), g = cv.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, w, h); return cv; };
    d5.ART_IMG.fridge = Object.fromEntries(d5.ART_SRC.fridge.map((n, i) => [n, pic(n === 'back' ? 96 : 30 + i * 7, n === 'back' ? 140 : 72, n === 'back' ? '#889' : '#a75')]));
    await d5.artPrepare('fridge'); d5.ART.fridge.base = '#f0f';
    for (const cy of [-333.7, -1234.56, -777.25]) { d5.setCamY(cy); rctx.setTransform(1, 0, 0, 1, 0, 0); rctx.fillStyle = '#000'; rctx.fillRect(0, 0, 390, 844); const k = d5.view.scale * d5.view.dpr; rctx.setTransform(k, 0, 0, k, d5.view.offX * d5.view.dpr, d5.view.offY * d5.view.dpr); assert.ok(d5.artBg('fridge', b)); // как beginField
      rctx.setTransform(1, 0, 0, 1, 0, 0); const px = rctx.getImageData(0, 0, 390, 844).data; let pink = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 200 && px[i + 1] < 60 && px[i + 2] > 200) pink++;
      assert.strictEqual(pink, 0, 'camY ' + cy + ': подложка не просвечивает между повторами задника (' + pink + ' px)'); }
    delete document.createElement; }
  // берсерк (плейтест 30.09, лист design_berserk_round2, вариант A «Азарт»): огонь живой — кадры в разные моменты отличаются,
  // языки поднимаются выше макушки; лицо доброе — открытый рот с языком (красный внутри), без клыков; кэш тела не растёт
  { const { createCanvas } = require('canvas'); const cv = createCanvas(300, 380), cx = cv.getContext('2d');
    const g6 = require('./_env')(cx); const d6 = g6.dbg(); document.createElement = () => createCanvas(1, 1);
    const frame = t => { cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#20242c'; cx.fillRect(0, 0, 300, 380); d6.drawTefa(cx, 150, 258, 84, { berserk: true, t, hp: { cur: 4, max: 4 } }); return cx.getImageData(0, 0, 300, 380).data; };
    const a = frame(2), cache = d6.tefaCacheSize, b = frame(2.35);
    let diff = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) > 40) diff++;
    assert.ok(diff > 1500, 'огонь берсерка живой: кадры в t = 2 и t = 2.35 отличаются (' + diff + ' px)');
    assert.strictEqual(d6.tefaCacheSize, cache, 'кадры берсерка не пекут новых тел');
    const px = (x, y) => { const i = (y * 300 + x) * 4; return [a[i], a[i + 1], a[i + 2]]; };
    let hot = 0; for (let x = 100; x < 200; x += 4) { const [r, gC, bC] = px(x, 118); if (r > 200 && gC > 110 && bC < 170) hot++; } // строка на 56 px выше макушки
    assert.ok(hot >= 3, 'языки пламени поднимаются выше макушки: ' + hot);
    let tongue = 0; for (let y = 306; y < 330; y++) for (let x = 130; x < 170; x++) { const [r, gC, bC] = px(x, y); if (r > 190 && gC > 80 && gC < 150 && bC > 60 && bC < 130) tongue++; } // рот: x 120–180, y 290–328
    assert.ok(tongue > 40, 'рот открыт, виден язык: ' + tongue);
    assert.doesNotThrow(() => d6.drawTefa(cx, 150, 258, 84, { berserk: true }), 'без pose.t берсерк рисуется');
    delete document.createElement; }
  // высокий телефон 390×844: поле короче экрана, под ним виден фон — полоса продолжается сплошной заливкой своего
  // нижнего цвета до низа экрана, а не висит над плиткой (финальное ревью v2.2a)
  { const g3 = require('./_env')(ctx, { width: 390, height: 844 }); const d3 = g3.dbg(); await d3.YG.init(); await d3.loadSave();
    const b = d3.fieldBounds(); assert.ok(b.y1 > 854 + 50, 'экран выше поля: ' + b.y1);
    for (let n = 1; n <= 5; n++) { d3.startTower(n); rects.length = 0; d3.drawBg(); const bottom = (d3.BAND_BOTTOM || {})[d3.themeFor(n).id];
      assert.ok(bottom && rects.some(r => r.fill === bottom && r.y <= 854 + 1 && r.y + r.h >= b.y1 - 1 && r.x <= 0 && r.x + r.w >= 480), 'под полем заливка полосы, башня ' + n); } }
  { const { createCanvas } = require('canvas');
    const canvas = createCanvas(120, 84), pen = canvas.getContext('2d');
    const dbg = require('./_env')(pen).dbg();
    const render = phase => {
      pen.clearRect(0, 0, 120, 84); pen.save(); pen.translate(60, 72);
      dbg.drawMousetrap(phase); pen.restore();
      return canvas.toBuffer('image/png').toString('base64');
    };
    const idle = { phase: 'idle' }, original = render(idle), openPoses = new Set();
    for (const name of ['classic', 'enamel', 'cloche']) {
      dbg.setMousetrapDesign(name);
      const before = render(idle); openPoses.add(before);
      const poses = [before, render({ phase: 'warn', time: .2 }), render({ phase: 'snap', time: .05 }), render({ phase: 'spent' })];
      assert.equal(new Set(poses).size, 4, name + ': предупреждение, щелчок и закрытая поза различимы');
    }
    assert.equal(openPoses.size, 3, 'у трёх мышеловок разные силуэты');
    dbg.setMousetrapDesign('unknown'); assert.equal(render(idle), original);
  }
  console.log('test_render ok');
})().catch(e => { console.error(e); process.exit(1); });
