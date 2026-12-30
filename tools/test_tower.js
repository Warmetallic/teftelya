// node tools/test_tower.js — башня из фрагментов: детерминизм, параметры роста, структура и путь, края поля, доли платформ,
// лопасти и ножи, еда; бот проходит башни 1–100 без режима бога (спека v2.1.1 §6)
const assert = require('assert');
const bot = require('./bot');
const noop = () => {};
const ctx = new Proxy({}, { get: (t, k) => /Gradient$/.test(k) ? () => ({ addColorStop: noop }) : noop, set: () => true });
(async () => {
  const g = require('./_env')(ctx); const d = g.dbg(); await d.YG.init(); await d.loadSave();
  const t1 = d.buildTower(1), t1b = d.buildTower(1), t2 = d.buildTower(2);
  assert.strictEqual(JSON.stringify(t1), JSON.stringify(t1b), 'одинаковая раскладка при том же N');
  assert.notStrictEqual(JSON.stringify(t1.platforms), JSON.stringify(t2.platforms), 'другая башня — другая раскладка');
  // Темы повторяются каждые пять башен. Доска знакомит игрока с ножом уже в первой кухне.
  assert.deepStrictEqual([1, 2, 3, 4, 5, 6, 7, 11].map(n => d.themeFor(n).id), ['kitchen', 'fridge', 'oven', 'cellar', 'feast', 'kitchen', 'fridge', 'kitchen']);
  assert.deepStrictEqual([1, 5, 6, 10, 11].map(d.loopOf), [1, 1, 2, 2, 3]);
  assert.deepStrictEqual([1, 2, 3, 4, 5, 6, 7].map(n => d.uniquesFor(n)), [['board'], ['shelf'], ['toaster'], ['gum'], ['spatula'], ['board'], ['shelf']]);
  for (const n of [1, 2, 6, 9]) { const tp = d.towerParams(n); assert.strictEqual(tp.theme, d.themeFor(n).id); assert.deepStrictEqual(tp.uniques, d.uniquesFor(n)); }
  // параметры роста
  const p1 = d.towerParams(1), p5 = d.towerParams(5), p9 = d.towerParams(9), p50 = d.towerParams(50);
  assert.strictEqual(p1.rows, 45); assert.strictEqual(d.towerParams(49).rows, 160); assert.strictEqual(p50.rows, 168); assert.strictEqual(p9.dmg, undefined, 'урон не растёт с номером башни');
  assert.ok(p9.pHaz > p1.pHaz && p9.heat > p1.heat && p9.flySpeed > p1.flySpeed); assert.strictEqual(p1.par, 45 * 2.4); assert.strictEqual(p1.height, 45 * d.ROW_H);
  assert.strictEqual(p1.gapMax, 2); assert.strictEqual(p5.gapMax, 3, 'с башни 5 пропасть до 3 пустых рядов');
  assert.deepStrictEqual([p1.wMin, p1.wMax], [100, 140]); assert.deepStrictEqual([p50.wMin, p50.wMax], [80, 110], 'платформы уже, не меньше 80');
  assert.strictEqual(p1.mix.cheese, 0, 'сыр со второй башни'); assert.ok(d.towerParams(2).mix.cheese > 0);
  assert.ok(p50.frag.steps < p1.frag.steps, 'с номером башни ступеней меньше, остальных фрагментов больше');
  assert.ok(d.towerParams(2).pKnife >= 0.4 && d.towerParams(20).pKnife > d.towerParams(2).pKnife && d.towerParams(100).pKnife <= 0.85, 'шанс ножа в пропасти растёт, не выше 0.85');
  // структура: старт, чекпоинты, крыша, ряды через ROW_H, путь от старта до крыши
  const P1 = t1.platforms;
  assert.ok(P1[0].start && P1[0].y === 0 && P1[0].x === 240);
  const roof = P1.find(p => p.roof); assert.ok(roof && roof.row === 45 && roof.w === 360);
  assert.deepStrictEqual(P1.filter(p => p.cp).map(p => p.cp), [1, 2], 'чекпоинты на рядах 20 и 40');
  for (const p of P1) assert.ok(p.y === -p.row * d.ROW_H, 'ряд ' + p.row + ' на своей высоте'); // === , а не strictEqual: для ряда 0 сравниваем 0 и −0
  assert.strictEqual(t1.path[0], P1[0].id); assert.strictEqual(t1.path.at(-1), roof.id);
  // Стык секций подчиняется тому же пределу, что и обычный пролёт. На обе
  // половины добавленной ступени хватает одного прицельного прыжка.
  for (const n of [1,2,3,4]) for (const seed of [0,1,2,5,11,23,42,128,777,1023]) {
    const level = d.buildTower(n, seed), byId = new Map(level.platforms.map(p => [p.id, p]));
    assert.equal(byId.size, level.platforms.length);
    const route = level.path.map(id => byId.get(id));
    for (let i=1; i<route.length; i++) {
      const a = route[i-1], b = route[i];
      assert.ok(b.row > a.row && b.row-a.row <= level.tp.gapMax+1, 'ранний пролёт до трёх рядов');
      if (a.room !== 'landing' && b.room !== 'landing') continue;
      assert.equal(b.row-a.row, 2);
      for (const m of [1,4,8]) {
        const r = d.radiusFor(m);
        assert.ok(!d.jumpPlan(a.x,a.y-r,r,b.x,b.y).double);
      }
    }
    for (const step of level.platforms.filter(p => p.room === 'landing')) {
      assert.ok(step.rest && !level.hazards.some(h => h.host === step.id));
      assert.ok(!level.pickups.some(it => it.host === step.id));
    }
  }
  const rowsNearCheckpoint = t => t.path.map(id => t.platforms.find(p => p.id===id).row).filter(n => n>=16 && n<=20);
  assert.deepEqual(rowsNearCheckpoint(t1), [16,18,20]);
  d.save.oldBiomesThrough = 1;
  assert.deepEqual(rowsNearCheckpoint(d.buildTower(1)), [16,20], 'мир со старой разметкой сохранён');
  d.save.oldBiomesThrough = 0;
  // Выход сразу после ножа, с доски или с крысиной полки оставляем свободным.
  // Финальный разрыв экзамена сохраняет нож независимо от предыдущего пролёта.
  for (const n of [13,14,16,17,20,25,26,27,30]) for (const seed of [0,1,2,42]) {
    const t=d.buildTower(n,seed), byId=new Map(t.platforms.map(p=>[p.id,p]));
    const route=t.path.map(id=>byId.get(id));
    const gaps=new Set(t.hazards.filter(h=>h.type==='knife' && h.board===undefined)
      .map(h=>Math.floor(-h.y/d.ROW_H)));
    if (t.tp.exam) assert.ok(gaps.has(t.tp.baseRows));
    let last;
    for (let i=0; i+1<route.length; i++) {
      const p=route[i];
      if (!gaps.has(p.row) || p.row>=t.tp.baseRows) continue;
      assert.notEqual(p, last, 'два ножа подряд у одной площадки отдыха');
      assert.notEqual(p.type, 'board');
      assert.ok(!t.hazards.some(h=>h.type==='rat' && h.host===p.id));
      last=route[i+1];
    }
  }
  // правила для башен 1–100
  const BASE = ['plate', 'pan', 'tray', 'cheese'], share = { plate: 0, pan: 0, tray: 0, cheese: 0 }, ushare = { plate: 0, uniq: 0, all: 0 }, r8 = d.radiusFor(8); let air = 0, links = 0;
  for (let N = 1; N <= 100; N++) {
    const t = d.buildTower(N), P = t.platforms, byId = new Map(P.map(p => [p.id, p]));
    if (N%5===0) {
      assert.equal(P.find(p=>p.roof).row,t.tp.baseRows+8);
      assert.ok(t.hazards.some(h=>h.type==='knife' && h.y < -t.tp.baseRows*d.ROW_H));
      for(let row=20;row<t.tp.rows;row+=20) assert.ok(P.some(p=>p.row===row && p.cp===row/20));
    }
    for (const p of P) {
      if (!(p.cp || p.roof || p.start)) assert.ok(p.x - p.w / 2 >= 20 && p.x + p.w / 2 <= 460, 'башня ' + N + ': платформа в поле');
      if (p.type === 'tray') assert.ok(p.x0 - p.w / 2 >= 20 - 1e-9 && p.x1 + p.w / 2 <= 460 + 1e-9, 'башня ' + N + ': поднос не выезжает за поле');
      if (p.type === 'pan') assert.ok(p.row >= 3, 'сковородок нет в рядах 1–2');
      if (p.rest) assert.ok(p.type === 'plate' && p.w === 180, 'площадка отдыха — широкая тарелка');
      if (!BASE.includes(p.type)) assert.ok(t.tp.uniques.includes(p.type), 'башня ' + N + ': уникальность ' + p.type + ' только в своей теме');
      if (!(p.cp || p.roof || p.start || p.rest)) { // доли: в башнях без уникальностей — прежние, с уникальностью — пятая часть уникальна за счёт тарелок
        if (N === 1) { if (BASE.includes(p.type)) share[p.type]++; } // доска добавлена сбоку, отдельно от базовой смеси
        else { ushare.all++; if (p.type === 'plate') ushare.plate++; else if (!BASE.includes(p.type)) ushare.uniq++; }
      }
    }
    if (N === 1) assert.ok(P.filter(p => p.type === 'tray').every(p => p.speed >= 40 && p.speed <= 70), 'поднос в башне 1 медленный: 40–70 px/с');
    if (N === 1) { assert.ok(!P.some(p => p.type === 'cheese'), 'сыра нет в башне 1'); assert.strictEqual(t.hazards.length, 1, 'первая кухня знакомит с одной ловушкой'); }
    if (N === 2) assert.ok(!t.hazards.some(h => h.type === 'blades'), 'лопасти не раньше башни 3');
    // нож висит в пустоте пропасти, на линии полёта (плейтест 2026-09-24: нож лежал на площадке отдыха и бил стоящую на ней
    // Тефу, удар сбрасывал её в пропасть): картинка ножа за весь ход — от рукояти в замахе до кончика в ударе — не задевает
    // платформ, а стоящая Тефа любой массы на любой точке платформы не попадает под удар (условие удара — hazards.js)
    for (const h of t.hazards) if (h.type === 'knife') {
      const top = h.by - 14 - 40, tip = h.y - 80 + 84;
      for (const p of P) {
        if (Math.abs(p.y - h.y) > 6 * d.ROW_H || p.id === h.board) continue; // нож доски рубит свою доску нарочно — проверка ниже
        const x0 = (p.type === 'tray' ? p.x0 : p.x) - p.w / 2, x1 = (p.type === 'tray' ? p.x1 : p.x) + p.w / 2;
        assert.ok(h.x + 10 < x0 || h.x - 10 > x1 || p.y + 18 < top || p.y - 8 > tip, 'башня ' + N + ': нож не лежит на платформе');
        for (const m of [1, 4, 8]) {
          const R = d.radiusFor(m), y = p.y - R;
          for (let x = x0; x <= x1; x += 5) for (let ky = h.by; ky <= h.y - 80; ky += 2)
            assert.ok(!(Math.abs(x - h.x) < R + 8 && Math.abs(y - (ky + 40)) < R + 40), 'башня ' + N + ': нож не бьёт стоящую Тефу');
        }
      }
    }
    // со второй башни в каждой башне с пропастью есть нож: первый гарантирован, игрок знакомится с ним сразу
    const hasGap = t.path.some((id, i) => i > 0 && byId.get(id).rest && byId.get(id).row - byId.get(t.path[i - 1]).row >= 3);
    if (N >= 2 && hasGap) assert.ok(t.hazards.some(h => h.type === 'knife'), 'башня ' + N + ': есть нож');
    // путь: растёт вверх, соседние платформы не дальше PATH_MAX_ROWS рядов — два прыжка за полёт
    assert.strictEqual(new Set(t.path).size, t.path.length, 'путь без повторов');
    for (let i = 1; i < t.path.length; i++) {
      const a = byId.get(t.path[i - 1]), b = byId.get(t.path[i]);
      assert.ok(b.row > a.row && b.row - a.row <= d.PATH_MAX_ROWS, 'башня ' + N + ': шаг пути ' + a.row + '→' + b.row);
      links++; if (b.row - a.row >= 3 || Math.abs(b.x - a.x) > 260) air++;
    }
    // лопасти: не чаще раза на 15 рядов (ряд — у ступени пути, к которой они привязаны, h.at); ступень у края; стоящая
    // Тефа массы 8 не достаёт их ни с одной точки платформ в трёх рядах вокруг (прицельные прыжки проверяет бот ниже)
    const bl = t.hazards.filter(h => h.type === 'blades');
    if (N >= 3) assert.ok(bl.length >= 1, 'башня ' + N + ': лопасти есть, даже после поиска свободного места');
    const blRows = bl.map(h => byId.get(h.at).row).sort((a, b) => a - b);
    for (let k = 1; k < blRows.length; k++) assert.ok(blRows[k] - blRows[k - 1] >= 15, 'лопасти не чаще раза на 15 рядов');
    for (const h of bl) {
      const q = byId.get(h.at); assert.ok(t.path.includes(q.id) && (q.x <= 140 || q.x >= 340), 'башня ' + N + ': ступень у лопастей отодвинута к краю');
      for (const p of P) {
        if (Math.abs(p.y - h.y) > 3 * d.ROW_H) continue;
        const x0 = (p.type === 'tray' ? p.x0 : p.x) - p.w / 2, x1 = (p.type === 'tray' ? p.x1 : p.x) + p.w / 2;
        for (let x = x0; x <= x1; x += 5) assert.ok(Math.hypot(x - h.x, (p.y - r8) - h.y) > r8 + d.BLADES_R, 'башня ' + N + ': стоящая Тефа не достаёт лопасти');
      }
    }
    assert.ok(t.items.length > 0 && t.items.every(it => d.FOOD_KINDS[it.kind] && !it.dead));
  }
  const typed = share.plate + share.pan + share.tray + share.cheese;
  assert.ok(Math.abs(share.plate / typed - 0.5) < 0.05, 'без уникальностей простых тарелок около половины: ' + (share.plate / typed).toFixed(2));
  assert.ok(Math.abs(ushare.uniq / ushare.all - 0.2) < 0.05, 'уникальностей около пятой части: ' + (ushare.uniq / ushare.all).toFixed(2));
  assert.ok(Math.abs(ushare.plate / ushare.all - 0.3) < 0.06, 'в башнях с уникальностью тарелок около 30 %: ' + (ushare.plate / ushare.all).toFixed(2));
  assert.ok([2, 7, 12].every(n => d.buildTower(n).platforms.some(p => p.type === 'shelf')), 'в холодильнике есть полки');
  // Доска с ножом в кухне: ширина 180, нож у конца ближе к стене в 65 px от центра;
  // центр доски безопасен для масс 1, 4 и 8, у ножа — удар
  assert.ok([1, 6, 11].every(n => d.buildTower(n).platforms.some(p => p.type === 'board')), 'доски с первой кухни');
  for (let seed = 0; seed < 128; seed++) {
    const t = d.buildTower(1, seed), boards = t.platforms.filter(p => p.type === 'board');
    assert.strictEqual(boards.length, 1);
    const [board] = boards;
    assert.ok(board.row >= 2 && board.row < d.CP_EVERY && !t.path.includes(board.id));
    assert.ok(t.items.some(item => item.x === board.x && item.y === board.y - 60));
    assert.strictEqual(t.hazards[0].board, board.id);
  }
  for (const n of [1, 6, 11, 16, 21]) { const t = d.buildTower(n);
    for (const b of t.platforms.filter(p => p.type === 'board')) {
      const ks = t.hazards.filter(h => h.board === b.id); assert.strictEqual(ks.length, 1, 'у доски один нож'); const k = ks[0];
      assert.strictEqual(b.w, 180); assert.strictEqual(k.x, b.x + (b.x < 240 ? -65 : 65), 'нож у конца доски ближе к стене');
      const inStrike = (x, R) => { for (let ky = k.by; ky <= k.y - 80; ky += 2) if (Math.abs(x - k.x) < R + 8 && Math.abs(b.y - R - (ky + 40)) < R + 40) return true; return false; };
      for (const m of [1, 4, 8]) assert.ok(!inStrike(b.x, d.radiusFor(m)), 'башня ' + n + ': центр доски безопасен, масса ' + m);
      assert.ok(inStrike(k.x, d.radiusFor(4)), 'башня ' + n + ': у ножа доски — удар'); } }
  // жвачка — в погребе; миска на пути стоит только там, где до следующей платформы пути хватает одного прыжка (массы 1, 4, 8)
  assert.ok([4, 9].every(n => d.buildTower(n).platforms.some(p => p.type === 'gum')), 'в погребе есть липкие платформы');
  for (let N = 1; N <= 60; N++) { const t = d.buildTower(N), by = new Map(t.platforms.map(p => [p.id, p]));
    t.path.forEach((id, i) => { const p = by.get(id); if (p.type !== 'gum' || i + 1 >= t.path.length) return; const nx = by.get(t.path[i + 1]);
      for (const m of [1, 4, 8]) { const r = d.radiusFor(m); assert.ok(!d.jumpPlan(p.x, p.y - r, r, nx.x, nx.y).double, 'башня ' + N + ': из миски до следующей платформы пути — один прыжок'); } }); }
  // тостер в духовке, лопатка на праздничном столе; столб подброса над ними свободен от лопастей и ножей для масс 1, 4 и 8
  assert.ok([3, 8].every(n => d.buildTower(n).platforms.some(p => p.type === 'toaster')) && [5, 10].every(n => d.buildTower(n).platforms.some(p => p.type === 'spatula')), 'тостеры и лопатки в своих темах');
  // тостер и лопатка на пути: полёт от вершины подброса к четырём следующим платформам пути тоже мимо лопастей
  for (let N = 1; N <= 40; N++) { const t = d.buildTower(N), by = new Map(t.platforms.map(p => [p.id, p]));
    t.path.forEach((id, i) => { const p = by.get(id); if (p.type !== 'toaster' && p.type !== 'spatula') return;
      for (const m of [1, 4, 8]) { const R = d.radiusFor(m), ay = p.y - d.LAUNCH_H - R;
        for (let j = i + 1; j <= Math.min(t.path.length - 1, i + 4); j++) { const b = by.get(t.path[j]);
          for (const [x, y] of d.flightPath(p.x, ay, R, b.x, b.y)) for (const h of t.hazards) if (h.type === 'blades')
            assert.ok(Math.hypot(x - h.x, y - h.y) >= R + d.BLADES_R, 'башня ' + N + ': после подброса ' + p.type + ' полёт мимо лопастей'); } } }); }
  for (let N = 1; N <= 40; N++) { const t = d.buildTower(N);
    for (const p of t.platforms.filter(q => q.type === 'toaster' || q.type === 'spatula')) for (const m of [1, 4, 8]) { const R = d.radiusFor(m);
      for (let y = p.y - R; y >= p.y - R - d.LAUNCH_H; y -= 8) for (const h of t.hazards) {
        if (h.type === 'blades') assert.ok(Math.hypot(p.x - h.x, y - h.y) >= R + d.BLADES_R, 'башня ' + N + ': столб подброса мимо лопастей');
        if (h.type === 'knife') for (let ky = h.by; ky <= h.y - 80; ky += 4) assert.ok(!(Math.abs(p.x - h.x) < R + 8 && Math.abs(y - (ky + 40)) < R + 40), 'башня ' + N + ': столб подброса мимо ножа');
      } } }
  assert.ok(air / links > 0.1, 'прыжок в воздухе нужен регулярно: ' + (air / links).toFixed(2));
  // в первых 10 башнях есть все типы
  const all = []; for (let N = 1; N <= 10; N++) all.push(d.buildTower(N));
  for (const ty of ['knife', 'blades']) assert.ok(all.some(t => t.hazards.some(h => h.type === ty)), 'есть ' + ty);
  const kn26 = all.slice(1, 6).reduce((s, t) => s + t.hazards.filter(h => h.type === 'knife').length, 0);
  assert.ok(kn26 >= 5, 'в башнях 2–6 ножи встречаются регулярно: ' + kn26);
  assert.ok(!all.some(t => t.hazards.some(h => h.type === 'oil')), 'масла в раскладке нет');
  for (const ty of ['pan', 'tray', 'cheese']) assert.ok(all.some(t => t.platforms.some(p => p.type === ty)), 'есть ' + ty);
  // бот проходит башни 1–100 по пути без режима бога: опасности, масло и мухи выключены — проверяем раскладку и прыжки
  const r0 = Math.random; Math.random = () => 1; // мухи по серии не влетают
  for (const seed of [0, 42, 0xffffffff]) {
    d.save.worldSeed = seed;
    for (let N = 1; N <= 100; N++) {
      d.startTower(N); d.state = 'play'; d.resetPours(1e9);
      bot.climb(null, d, { noHazards: true });
      assert.strictEqual(d.state, 'finish', 'мир ' + seed + ', башня ' + N + ' проходима без режима бога'); assert.strictEqual(d.run.deaths, 0);
    }
  }
  d.save.worldSeed = 0;
  // лопасти не стоят на дугах прицельных прыжков (финальное ревью v2.1.1): бот идёт по пути, как игрок тапает в цель,
  // в башне оставлены только лопасти — ни одного удара; прицельный тап безопасен, лопасти наказывают неточный прыжок
  let blHits = 0, blCount = 0;
  for (let N = 3; N <= 100; N++) {
    d.startTower(N); d.state = 'play'; d.resetPours(1e9); const stats = { hits: 0 };
    blCount += d.hazards.filter(h => h.type === 'blades').length;
    bot.climb(null, d, { keep: ['blades'], stats });
    assert.strictEqual(d.state, 'finish', 'башня ' + N + ' с лопастями проходима');
    blHits += stats.hits;
  }
  assert.strictEqual(blHits, 0, 'прицельные прыжки не задевают лопасти: ударов ' + blHits + ' на ' + blCount + ' лопастей');
  Math.random = r0;
  // seeded RNG стабилен
  const R = d.mulberry32(7); const a = [R(), R(), R()]; const R2 = d.mulberry32(7); assert.deepStrictEqual(a, [R2(), R2(), R2()]);
  assert.ok(a.every(v => v >= 0 && v < 1));
  console.log('test_tower ok');
})().catch(e => { console.error(e); process.exit(1); });
