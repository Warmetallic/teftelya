// node tools/smoke.js [--dist] — полный поток: титул → башня 1 до крыши по пути генератора → финиш → ×2 → башня 2; смерть, продолжить, заново; пауза; клавиатура.
// На заглушке SDK и на фальшивом YaGames; --dist прогоняет собранный dist/index.html.
const assert = require('assert');
const { fakeYaGames } = require('./test_sdk');
const noop = () => {};
const ctx = new Proxy({}, { get: (t, k) => /Gradient$/.test(k) ? () => ({ addColorStop: noop }) : noop, set: () => true });
const dist = process.argv.includes('--dist');
const bot = require('./bot');
const btn = (d, id) => d.buttons.find(b => b.id === id);
const steps = (g, n) => { for (let i = 0; i < n; i++) g.step(); };
// подъём до крыши по безопасному пути генератора; god-режим: урон и падение не мешают проверить поток экранов
function climb(g, d) { d.setGod(true); bot.climb(g, d); d.setGod(false); }
async function runFlow(opts) {
  const g = require('./_env')(ctx, Object.assign({ dist }, opts)); const d = g.dbg();
  g.step(); // кадр до загрузки — экран «Загрузка…» не падает
  await g.boot();
  assert.strictEqual(d.state, 'title'); assert.deepStrictEqual(d.YG.log, ['ready'], 'ready ровно один раз, когда виден титул');
  g.tap(240, 100); assert.strictEqual(d.state, 'title', 'тап мимо кнопки не стартует');
  const play = btn(d, 'play'); g.tap(play.x, play.y); await g.flush(); assert.strictEqual(d.state, 'play'); assert.strictEqual(d.YG.log.at(-1), 'start');
  const c0 = d.ball.charges; g.tap(300, 300); assert.strictEqual(d.ball.charges, c0 - 1, 'тап в игре — прыжок');
  const runSnapshot = () => [d.ball.x, d.ball.y, d.ball.vx, d.ball.vy, d.ball.onPlatform, d.ball.charges, d.run.time, d.run.runCoins, d.run.cp];
  g.step();
  const frozen = runSnapshot();
  const press = id => { const b=btn(d,id); assert.ok(b,id); g.tap(b.x,b.y); };
  g.key('Escape'); g.step(); press('pauseMenu'); g.step();
  assert.equal(d.state,'title');
  press('shop'); steps(g,90); assert.equal(d.state,'shop');
  press('backTitle'); g.step();
  assert.deepStrictEqual(runSnapshot(),frozen);
  assert.equal(d.YG.gameplayActive,false);
  d.forceAdReady(); press('play');
  assert.equal(d.state,'play'); assert.equal(d.YG.gameplayActive,true);
  assert.deepStrictEqual(runSnapshot(),frozen);
  assert.ok(!d.YG.log.includes('inter'));
  // кнопка берсерка (плейтест владельца v2.2a, вместо тапа по Тефе): при полной шкале внизу справа — тап по ней включает
  // суперсилу без траты заряда, и в воздухе тоже; без полной шкалы, во время берсерка и после лимита кнопки нет — там
  // обычный прыжок; тап по самой Тефе — всегда прыжок
  const bzTap = () => g.tap(d.BZ_BTN.x, d.BZ_BTN.y), tapTefa = () => g.tap(d.ball.x, d.ball.y - d.camY);
  d.ball.charges = 3; bzTap(); assert.ok(!d.isBerserk() && d.ball.charges === 2, 'неполная шкала — кнопки нет, тап там — прыжок');
  d.powerAdd(d.POWER_FULL); assert.strictEqual(d.ball.onPlatform, null, 'Тефа в воздухе');
  { const c1 = d.ball.charges; tapTefa(); assert.ok(!d.isBerserk(), 'тап по Тефе суперсилу больше не включает'); assert.strictEqual(d.ball.charges, c1 - 1, 'это прыжок'); }
  { const c1 = d.ball.charges; bzTap(); assert.ok(d.isBerserk(), 'кнопка при полной шкале — суперсила'); assert.strictEqual(d.ball.charges, c1, 'и не прыжок'); }
  { const c2 = d.ball.charges; bzTap(); assert.strictEqual(d.ball.charges, c2 - 1, 'во время берсерка кнопки нет — прыжок'); } d.endBerserk();
  d.ball.charges = 3; d.powerAdd(d.POWER_FULL); bzTap(); assert.ok(!d.isBerserk() && d.ball.charges === 2, 'лимит исчерпан — кнопки нет, прыжок');
  climb(g, d); assert.strictEqual(d.state, 'finish', 'дошли до крыши башни 1'); assert.strictEqual(d.YG.log.at(-1), 'stop');
  assert.ok(d.run.rating && 'SABCD'.includes(d.run.rating.letter)); assert.strictEqual(d.save.tower, 2); assert.ok(d.save.log[1]);
  assert.strictEqual(JSON.parse(g.store.get('teft_save')).tower, 2, 'прогресс сохранён');
  steps(g, 60);
  // «Монеты ×2» за рекламу: ввод во время рекламы заблокирован, вторая реклама не запускается
  const dbl = btn(d, 'double'); assert.ok(dbl, 'кнопка ×2');
  g.tap(dbl.x, dbl.y); assert.ok(d.adBusy, 'во время рекламы ввод заблокирован'); g.fire('blur'); assert.ok(!d.paused, 'пауза во время рекламы игнорируется');
  const rewardsBefore = d.YG.log.filter(x => x === 'reward').length; g.tap(dbl.x, dbl.y);
  g.hide(); g.show();
  await g.flush(); g.step(); assert.strictEqual(d.YG.log.filter(x => x === 'reward').length, rewardsBefore, 'второй тап во время рекламы не запускает вторую');
  assert.ok(d.run.usedDouble);
  assert.ok(!d.awaitTap && !d.audioMuted && !d.YG.gameplayActive, 'после удвоения финиш остаётся доступен');
  // следующая башня → башня 2, межстраничная по интервалу
  d.forceAdReady(); const next = btn(d, 'next'); g.tap(next.x, next.y); await g.flush(); g.step();
  assert.strictEqual(d.state, 'play'); assert.strictEqual(d.tower.tp.N, 2); assert.ok(d.YG.log.includes('inter'), 'межстраничная перед следующей башней'); assert.strictEqual(d.YG.log.at(-1), 'start');
  // смерть от лопастей → экран смерти → продолжить за rewarded → на последней платформе
  d.die('blades'); steps(g, 60); assert.strictEqual(d.state, 'dead');
  const cont = btn(d, 'continue'); assert.ok(cont); g.tap(cont.x, cont.y);
  g.hide();
  if (opts.YaGames) g.show(); // Площадка ещё держит ролик, а вкладка уже вернулась.
  await g.flush(); g.step();
  assert.strictEqual(d.state, 'play'); assert.ok(d.ball.alive);
  assert.strictEqual(d.paused, !opts.YaGames);
  assert.ok(d.audioMuted && !d.YG.gameplayActive, 'возврат после награды ждёт касания при обоих порядках событий');
  g.show(); assert.ok(d.awaitTap); g.tap(220, 360);
  assert.strictEqual(d.YG.log.at(-1), 'start');
  // вторая смерть: «Продолжить» больше нет; «Заново» строит башню с нуля
  d.die('fall'); steps(g, 60); assert.ok(!btn(d, 'continue')); const rs = btn(d, 'restart'); g.tap(rs.x, rs.y); await g.flush(); g.step();
  assert.strictEqual(d.state, 'play'); assert.strictEqual(d.run.deaths, 0); assert.strictEqual(d.ball.onPlatform, 0);
  // межстраничная по интервалу: сразу после рекламы её нет, после forceAdReady есть, следом снова нет
  const inters = () => d.YG.log.filter(x => x === 'inter').length; const n0 = inters();
  d.die('fall'); steps(g, 60); { const b = btn(d, 'restart'); g.tap(b.x, b.y); } await g.flush(); g.step();
  assert.strictEqual(d.state, 'play'); assert.strictEqual(inters(), n0, 'интервал 180 с не истёк после рекламы перед башней 2');
  d.die('fall'); steps(g, 60); d.forceAdReady(); { const b = btn(d, 'restart'); g.tap(b.x, b.y); }
  assert.ok(d.adBusy, 'во время межстраничной ввод заблокирован'); g.tap(240, 300);
  g.hide(); g.show(); await g.flush(); g.step();
  assert.strictEqual(inters(), n0 + 1); assert.strictEqual(d.state, 'play');
  assert.ok(d.awaitTap && d.audioMuted && !d.YG.gameplayActive, 'возврат во вкладку до закрытия рекламы сохраняет паузу в новой башне');
  const afterAdTime = d.run.time, afterAdCharges = d.ball.charges;
  steps(g, 10); assert.strictEqual(d.run.time, afterAdTime);
  g.tap(240, 300); assert.strictEqual(d.ball.charges, afterAdCharges);
  assert.ok(!d.awaitTap && !d.audioMuted && d.YG.gameplayActive);
  d.die('fall'); steps(g, 60); { const b = btn(d, 'restart'); g.tap(b.x, b.y); } await g.flush(); g.step();
  assert.strictEqual(inters(), n0 + 1, 'интервал 180 с соблюдён');
  // пауза по скрытию вкладки: возврат по тапу без прыжка; клавиатура прыгает
  const time=d.run.time, before=d.ball.charges;
  g.key('Escape');assert.ok(d.awaitTap);g.step();assert.equal(d.run.time,time);
  g.tap(240,33);assert.ok(!d.awaitTap);assert.equal(d.ball.charges,before);
  const ch = d.ball.charges; d.powerAdd(d.POWER_FULL);
  d.pauseGame(); g.hide(); g.fire('blur'); g.show(); g.fire('focus');
  assert.ok(d.paused && !d.YG.gameplayActive, 'возврат во вкладку не снимает паузу, запрошенную площадкой');
  d.resumeGame(); assert.ok(d.awaitTap);
  g.key('ShiftLeft'); g.keyUp('ShiftLeft');
  assert.ok(d.awaitTap && d.powerReady(), 'Shift на паузе не продолжает игру и не тратит берсерк');
  g.tap(d.BZ_BTN.x, d.BZ_BTN.y); assert.ok(!d.awaitTap); assert.strictEqual(d.ball.charges, ch, 'тап после паузы — не прыжок');
  assert.ok(!d.isBerserk(), 'и не суперсила, даже по кнопке с полной шкалой');
  for (const key of ['ShiftLeft', 'ShiftRight']) {
    d.resetPower();
    const standing = runSnapshot();
    g.key(key); g.keyUp(key);
    assert.ok(!d.isBerserk() && d.power.used === 0, key + ' при пустой шкале не тратит берсерк');
    assert.deepStrictEqual(runSnapshot(), standing, key + ' при пустой шкале не запускает прыжок');
    d.powerAdd(d.POWER_FULL);
    g.key(key); g.keyUp(key);
    assert.ok(d.isBerserk() && d.power.used === 1, key + ' включает берсерк');
    assert.deepStrictEqual(runSnapshot(), standing, key + ' не меняет движение и не тратит заряд прыжка');
  }
  d.resetPower();
  const startX = d.ball.x;
  g.key('ArrowLeft'); g.step();
  assert.deepStrictEqual([d.ball.x, d.ball.vx, d.ball.charges], [startX, 0, ch], 'на опоре нет ходьбы и разгона');
  g.key('Space'); assert.strictEqual(d.ball.charges, ch - 1);
  g.step(); assert.ok(d.ball.vx < 0 && d.ball.x < startX, 'зажатая стрелка действует в полёте');
  g.keyUp('ArrowLeft'); g.keyUp('Space');
  d.powerAdd(d.POWER_FULL);
  const flight = runSnapshot();
  g.key('KeyE'); g.keyUp('KeyE'); assert.ok(d.isBerserk(), 'клавиша E включает суперсилу');
  assert.deepStrictEqual(runSnapshot(), flight, 'E сохраняет траекторию и заряды в воздухе');
  d.endBerserk();
  { // клавиатура в миске (спека v2.2a §6.3): первая клавиша прыжка только отлепляет и тратит заряд, вторая прыгает
    const b = d.ball, gum = { id: 9300, type: 'gum', x: b.x, y: b.y + b.r, w: 120, row: 0 }; d.platforms.push(gum);
    b.onPlatform = null; d.landOn(gum); b.charges = 3;
    g.key('Space'); g.keyUp('Space'); assert.ok(b.onPlatform === 9300 && b.charges === 2, 'клавиша в миске отлепляет, не прыгая');
    g.key('Space'); assert.ok(b.onPlatform === null && b.charges === 1, 'вторая клавиша прыгает'); d.platforms.pop(); }
  const ss = d.YG.log.filter(x => x === 'start' || x === 'stop'); // GameplayAPI: ни двух start подряд, ни двух stop
  for (let i = 1; i < ss.length; i++) assert.notStrictEqual(ss[i], ss[i - 1], 'start/stop чередуются');
  return d;
}
// башня 1 проходима без god: путь генератора без урона, смертей и случайностей
async function runClimbNoGod() {
  const g = require('./_env')(ctx, { dist }); const d = g.dbg();
  await g.boot();
  const play = btn(d, 'play'); g.tap(play.x, play.y); await g.flush();
  d.hazards.length = 0; d.resetPours(1e9);         // опасности и масло сняты: проверяем путь генератора, а не уклонение
  const rnd0 = Math.random; Math.random = () => 1;  // муха по серии не влетает; тап каждый кадр — лени тоже нет
  bot.climb(g, d, { noHazards: true });
  Math.random = rnd0;
  assert.strictEqual(d.state, 'finish', 'башня 1 проходима без god');
  assert.strictEqual(d.run.deaths, 0);
}
// награды не дали: «Продолжить» не воскрешает
async function runNoReward(opts) {
  const g = require('./_env')(ctx, Object.assign({ dist }, opts)); const d = g.dbg();
  await g.boot();
  const play = btn(d, 'play'); g.tap(play.x, play.y); await g.flush();
  d.die('blades'); steps(g, 60);
  const cont = btn(d, 'continue'); assert.ok(cont); g.tap(cont.x, cont.y);
  g.hide(); g.show(); await g.flush(); g.step();
  assert.strictEqual(d.state, 'dead', 'награды нет → остаёмся на экране смерти'); assert.ok(!d.ball.alive);
  assert.ok(btn(d, 'continue') && !d.awaitTap && !d.audioMuted && !d.YG.gameplayActive);
  return d;
}
(async () => {
  await runFlow({});
  await runClimbNoGod();
  const log = []; const d2 = await runFlow({ YaGames: fakeYaGames(log), lang: 'en-US' });
  assert.strictEqual(d2.lang, 'en');
  for (const k of ['ready', 'start', 'stop', 'inter', 'reward', 'setData']) assert.ok(log.includes(k), 'реальный API вызван: ' + k);
  const log3 = []; const d3 = await runNoReward({ YaGames: fakeYaGames(log3, { noReward: true }) });
  assert.ok(log3.includes('reward'), 'rewarded показан'); assert.strictEqual(d3.run.usedContinue, 0, 'без награды продолжение не потрачено');
  // выбор башни ссылкой для плейтеста (?tower=N): только на локальном адресе — на площадке башню так не перепрыгнуть
  for (const [host, search, want, msg] of [['127.0.0.1', '?tower=3', 3, 'локально ?tower=3 открывает башню 3'], ['localhost', '?x=1&tower=5', 5, 'параметр не первый'],
      ['yandex.ru', '?tower=3', 1, 'на площадке параметр не действует'], ['127.0.0.1', '?tower=abc', 1, 'мусор в параметре — башня из сохранения'], ['127.0.0.1', '', 1, 'без параметра — башня из сохранения']]) {
    global.location = { hostname: host, search, protocol: 'http:' };
    const g = require('./_env')(ctx, { dist }); await g.boot(); const d = g.dbg();
    if (host === 'yandex.ru') assert.equal(window.__dbg, undefined, 'на площадке отладка недоступна');
    assert.strictEqual(d.tower.tp.N, want, msg); assert.strictEqual(d.state, 'title'); assert.strictEqual(d.save.tower, 1, 'сохранение параметром не меняется');
  }
  delete global.location;
  console.log('smoke ok' + (dist ? ' (dist)' : ''));
})().catch(e => { console.error(e); process.exit(1); });
