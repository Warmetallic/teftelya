'use strict';
// ---------- башня N: параметры роста и генерация из фрагментов (ступени, пропасть, перелёт, развилка) ----------
// Все числа черновые (спека v2.1.1 §6). Башня собирается по зерну мира и номеру. Генератор пишет безопасный путь path: id платформ
// от старта до крыши, где каждую следующую можно достать не больше чем двумя прыжками за полёт (с платформы и один
// в воздухе), так что один заряд из трёх остаётся в запасе.
const ROW_H = 120;          // шаг рядов, px
const CP_EVERY = 20;        // чекпоинт каждые 20 рядов
const EXAM_ROWS = 8;
const isExamTower = n => n % 5 === 0;
const KNIFE_CYCLE = 2.1;    // нож: пауза 1.2 + замах 0.6 + удар 0.3
// нож в пропасти (плейтест 2026-09-24: в среднем ряду он висел на площадке отдыха и бил стоящую на ней Тефу): нижняя точка
// удара на KNIFE_LOW над тарелкой, с которой прыгают, ход вверх KNIFE_TRAVEL — ни стоящая внизу Тефа массы до 8, ни площадка
// над пропастью в два ряда (360 px) не попадают под нож, а полёт через пропасть проходит сквозь его ход
const KNIFE_LOW = 195, KNIFE_TRAVEL = 80;
const X_MIN = 70, X_MAX = 410; // центры обычных платформ; итоговый центр ещё зажимается по ширине, чтобы края были в [20, 460]
const EDGE = 20;          // платформа не подходит к краю поля ближе 20 px
const BLADES_R = 36;        // радиус лопастей миксера, px (столкновение — hazards.js)
const BLADE_GAP = 10, BLADE_NEAR = 90; // зазор до маршрута и стоящей Тефы; не дальше BLADE_NEAR от маршрута, иначе лопасти ни на что не влияют
const BOARD_W = 180, BOARD_KNIFE = 25, BOARD_TRAVEL = 50; // доска: ширина, нож в 25 px от края у стены, ход ножа (спека v2.2a §6.5)
const UNIQUE_SHARE = 0.2;  // доля обычных платформ, которую в башне занимает уникальность темы (за счёт тарелок; спека v2.2a §7)
const PATH_MAX_ROWS = 4;    // самый большой подъём между соседними платформами пути: 480 px, два прыжка дают ≈ 536
const FOOD_KINDS = { ketchup: { r: 15, coins: 1, w: 5 }, pasta: { r: 17, coins: 2, w: 4 }, meat: { r: 21, coins: 3, w: 2 } };
const FOOD_COLOR = { ketchup: '#e3342f', pasta: '#f6c343', meat: '#b5452b' };
function mulberry32(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function towerParams(N) {
  const baseRows = Math.min(40 + 5 * N, 160), exam = isExamTower(N), rows = baseRows + (exam ? EXAM_ROWS : 0);
  const steps = Math.max(0.2, 0.4 - 0.01 * (N - 1)), other = 1 - steps;
  return { N, rows, baseRows, exam, height: rows * ROW_H, heat: Math.min(0.05 * N, 1.5), speedMul: Math.min(1.48, 1 + 0.03 * N), flySpeed: Math.min(305, 220 + 5 * N),
    pHaz: Math.min(0.15 + 0.02 * N, 0.6), pKnife: Math.min(0.85, 0.4 + 0.03 * (N - 2)), foodPerRow: Math.max(0.35, 0.8 - 0.01 * N),
    gapMax: N >= 5 ? 3 : 2, wMin: Math.max(80, 101 - N), wMax: Math.max(110, 141 - N),
    mix: N === 1 ? { plate: 0.5, pan: 0.25, tray: 0.25, cheese: 0 } : { plate: 0.5, pan: 0.2, tray: 0.15, cheese: 0.15 },
    frag: { steps, gap: other * 25 / 60, side: other * 15 / 60, fork: other * 20 / 60 },
    par: rows * 2.4, coinMul: 1 + 0.05 * (N - 1), theme: themeFor(N).id, uniques: uniquesFor(N) };
}
function pickKind(R) { let sum = 0; for (const k in FOOD_KINDS) sum += FOOD_KINDS[k].w; let t = R() * sum; for (const k in FOOD_KINDS) { t -= FOOD_KINDS[k].w; if (t <= 0) return k; } return 'ketchup'; }
function mkFood(R, x, y) { const kind = pickKind(R); return { kind, x, y, r: FOOD_KINDS[kind].r, seed: R() * 10, dead: false }; }
// Нулевое зерно воспроизводит раскладку v4, включая отдельный поток для особых платформ.
function towerRng(N, worldSeed, offset) { return mulberry32(((N * 7919) ^ worldSeed) + offset); }
function buildTower(N, worldSeed = 0) {
  const level = generateTower(N, worldSeed, false);
  if (N < 2 || N > 5 || N <= save.oldBiomesThrough) return level;
  // Keep a naturally occurring first encounter, including its food and the original exam route.
  const first = level.platforms.find(p => p.id === level.path[1]);
  const signature = BIOMES[level.tp.theme].trap;
  const threats = level.hazards.filter(h => h.y > -3 * ROW_H);
  if (first.row === 1 && first.type === level.tp.uniques[0] &&
      threats.length === 1 && threats[0].type === signature && threats[0].host === first.id) {
    first.lesson = true;
    return level;
  }
  return generateTower(N, worldSeed, true);
}
function generateTower(N, worldSeed, earlyLesson, tp = towerParams(N)) {
  const R = towerRng(N, worldSeed, 17), rr = (a, b) => a + R() * (b - a), ri = (a, b) => a + Math.floor(R() * (b - a + 1));
  const platforms = [], hazards = [], items = [], path = [];
  let id = 0, hid = 1, lastBlades = -99;
  const knifeSlots = []; // пропасти без ножа: из первой берётся гарантированный нож башни
  const gapKnives = new Map(); // только обычные пролёты, без досок и финала экзамена
  const food = (x, y) => items.push(mkFood(R, clamp(x, 30, W - 30), y));
  const pickType = row => { const m = tp.mix, q = R(); const t = q < m.plate ? 'plate' : q < m.plate + m.pan ? 'pan' : q < m.plate + m.pan + m.tray ? 'tray' : 'cheese'; return t === 'pan' && row < 3 ? 'plate' : t; };
  const add = (row, type, x, w, extra) => {
    const p = Object.assign({ id: id++, row, type, x, y: -row * ROW_H, w, cp: 0 }, extra || {});
    if (type === 'tray') { p.x0 = Math.max(EDGE + w / 2, x - 40); p.x1 = Math.min(W - EDGE - w / 2, x + 40); p.dir = 1; p.speed = N === 1 ? rr(40, 70) : rr(60, 120) * tp.speedMul; }
    platforms.push(p); return p;
  };
  const plat = (row, x) => { const w = rr(tp.wMin, tp.wMax); return add(row, pickType(row), clamp(x, Math.max(X_MIN, EDGE + w / 2), Math.min(X_MAX, W - EDGE - w / 2)), w); };
  const rest = (row, x) => add(row, 'plate', clamp(x, EDGE + 90, W - EDGE - 90), 180, { rest: true }); // площадка отдыха шириной 180
  const walk = p => { path.push(p.id); return p; };
  const arc = (a, b, n) => { for (let j = 1; j <= n; j++) { const t = j / (n + 1); food(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - 70 - 90 * Math.sin(Math.PI * t)); } };
  // лопасти в центре ряда, ступень уходит к краю (у подноса — весь ход): стоящая Тефа массы до 8 (r = 54) их не задевает,
  // hypot(240 − 140, 60 − 54) ≈ 100 > 54 + 36
  const bladesAt = q => {
    if (q.type === 'tray') { q.type = 'plate'; delete q.x0; delete q.x1; delete q.dir; delete q.speed; } // у лопастей поднос не ездит
    q.x = q.x < W / 2 ? Math.min(q.x, 140) : Math.max(q.x, 340);
    hazards.push({ id: hid++, type: 'blades', x: W / 2, y: q.y - 60, ang: 0, gone: false, at: q.id }); lastBlades = q.row;
  };
  // фрагменты: начинаются с платформы пути cur, возвращают последнюю платформу пути, выше ряда lim не ставят ничего
  const steps = (cur, k, lim) => { // ступени зигзагом, иногда через ряд
    let p = cur, dir = p.x < W / 2 ? 1 : -1;
    for (let i = 0; i < k && p.row + 1 <= lim; i++) {
      const up = i < k - 1 && p.row + 2 <= lim && R() < 0.25 ? 2 : 1;
      let nx = p.x + dir * rr(120, 200); if (nx < X_MIN || nx > X_MAX) { dir = -dir; nx = p.x + dir * rr(120, 200); }
      const q = walk(plat(p.row + up, nx));
      if (N >= 3 && q.row - lastBlades >= 15 && R() < tp.pHaz * 0.5) bladesAt(q);
      if (R() < tp.foodPerRow) food(q.x, q.y - rr(50, 90));
      p = q; dir = -dir;
    }
    return p;
  };
  const knife = (cur, q, exam = false) => {
    const low = cur.y - KNIFE_LOW;
    const h = { id: hid++, type: 'knife', x: (cur.x+q.x)/2, y: low + 80, t: R() * KNIFE_CYCLE, phase: 'rest', by: low - KNIFE_TRAVEL };
    hazards.push(h);
    if (!exam) gapKnives.set(h, { from:cur, to:q });
  };
  const gap = (cur, e, exam = false) => { // e пустых рядов, за ними площадка отдыха; нож поперёк полёта в пустоте, дуга еды в пустоте
    const q = walk(rest(cur.row + e + 1, cur.x + rr(-150, 150)));
    if (N >= 2) { if (exam || R() < tp.pKnife) knife(cur, q, exam); else knifeSlots.push([cur, q]); }
    if (R() < 0.5) arc(cur, q, ri(3, 5));
    return q;
  };
  const side = (cur, lim) => { // перелёт вбок: следующая платформа дальше, чем достаёт один прыжок
    let p = cur;
    if (p.x > 140 && p.x < 340) { // из середины перелёта не выйдет: сначала ступень к краю
      if (p.row + 2 > lim) return steps(p, 1, lim);
      p = walk(plat(p.row + 1, p.x < W / 2 ? rr(X_MIN, 110) : rr(370, X_MAX)));
    }
    const q = walk(plat(p.row + 1, p.x + (p.x < W / 2 ? 1 : -1) * rr(300, 340)));
    if (R() < tp.foodPerRow) food((p.x + q.x) / 2, q.y - 110); // еда над перелётом
    return q;
  };
  const fork = (cur, g) => { // развилка: короткий путь через пропасть с едой, длинный по ступеням; сходятся на широкой тарелке
    const J = rest(cur.row + g + 1, cur.x + rr(-120, 120)), s = cur.x < W / 2 ? 1 : -1;
    let p = cur;
    for (let row = cur.row + 1; row < J.row; row++) { p = walk(plat(row, W / 2 + s * rr(80, 170))); if (R() < 0.3) food(p.x, p.y - rr(50, 90)); }
    walk(J); arc(cur, J, ri(3, 5));
    return J;
  };
  const pickFrag = () => { let q = R(); for (const k of ['steps', 'gap', 'side', 'fork']) { q -= tp.frag[k]; if (q <= 0) return k; } return 'steps'; };
  let cur = walk(add(0, 'plate', W / 2, 220, { start: true }));
  const roomRng=towerRng(N,worldSeed,26741);
  const lateLesson = tp.theme === 'tea' || tp.theme === 'smokehouse';
  if (earlyLesson || lateLesson) {
    const x = roomRng() < .5 ? 148 : W - 148;
    cur = walk(add(1, tp.uniques[0], x, 144, {lesson:true}));
    cur = walk(rest(2, W - x));
  } else if (N === 21) {
    const doughX = roomRng() < .5 ? 146 : W - 146;
    cur = walk(add(1, 'dough', doughX, 140));
    cur = walk(rest(3, W - doughX));
  }
  const pantry=N===21 || (N>21 && roomRng()<.28);
  for (let cpRow = Math.min(CP_EVERY, tp.baseRows); ; cpRow = Math.min(cpRow + CP_EVERY, tp.baseRows)) {
    const lim = cpRow - 1;
    if (N>=18 && cur.cp===1) {
      const side=roomRng()<.5?1:-1, richX=W/2+side*133;
      const safe=walk(add(cur.row+1,'plate',W-richX,126,{room:'safe'}));
      const rich=add(safe.row,'plate',richX,136,{room:'rich'});
      const prongs={id:31018,type:'fork',host:rich.id,x:rich.x-side*38,y:rich.y+4,dir:side,phase:'idle',time:0};
      hazards.push(prongs);
      for (let k=0;k<4;k++) items.push({...mkFood(roomRng,richX+side*(k-1)*19,rich.y-43-Math.sin(k)*22),kind:'meat',r:FOOD_KINDS.meat.r});
      cur=walk(add(safe.row+2,'plate',W/2,172,{room:'join'}));
    }
    if (pantry && cur.cp===2) {
      const shelf=walk(add(cur.row+1,'plate',W/2,224,{room:'pantry'}));
      for (let k=0;k<7;k++) items.push(mkFood(roomRng,shelf.x+(k-3)*27,shelf.y-50-28*Math.sin(Math.PI*k/6)));
      cur=walk(add(shelf.row+1,'plate',roomRng()<.5?110:W-110,128,{room:'exit'}));
    }
    while (cpRow - cur.row > PATH_MAX_ROWS) {
      const room = lim - cur.row, f = pickFrag(), e = ri(2, tp.gapMax);
      if (f === 'gap' && e + 1 <= room) cur = gap(cur, e);
      else if (f === 'fork' && e + 1 <= room) cur = fork(cur, e);
      else if (f === 'side' && room >= 2) cur = side(cur, lim);
      else cur = steps(cur, ri(3, 5), lim);
    }
    const top = cpRow === tp.rows ? add(cpRow, 'plate', W / 2, 360, { roof: true }) :
      !tp.daily && cpRow % CP_EVERY === 0 ? add(cpRow, 'plate', W / 2, 240, { cp: cpRow / CP_EVERY }) : rest(cpRow,W/2);
    cur = walk(top);
    if (cpRow === tp.baseRows) break;
  }
  if (tp.exam) {
    // Дополнительный участок выше прежней крыши. Старая нумерация чекпоинтов сохраняется.
    cur = gap(cur,3,true);
    const row = cur.row + 1;
    cur = row % CP_EVERY === 0 ? walk(add(row,'plate',W/2,240,{cp:row/CP_EVERY})) :
      walk(plat(row,cur.x < W/2 ? 95 : W-95));
    side(cur,tp.rows-1);
    walk(add(tp.rows,'plate',W/2,360,{roof:true}));
  }
  if (N >= 2 && !hazards.some(h => h.type === 'knife') && knifeSlots.length) knife(...knifeSlots[0]); // первый нож башни гарантирован
  // На стыке с чекпоинтом или крышей тоже соблюдаем лимит пустых рядов.
  // Новые тарелки добавляем после разметки, сохраняя номера опор, доски и поток случайных чисел.
  const boardId = id;
  if (N < 5 && (tp.daily || N > save.oldBiomesThrough)) {
    if (tp.theme === 'kitchen') id++; // этот номер уже принадлежит учебной доске
    for (let i = path.length - 1; i > 0; i--) {
      const a = platforms[path[i-1]], b = platforms[path[i]];
      if (b.row - a.row <= tp.gapMax + 1) continue;
      const step = add(a.row + 2, 'plate', (a.x+b.x)/2, 180, { rest:true, room:'landing' });
      path.splice(i, 0, step.id);
    }
  }
  placeBlades(platforms, hazards, path);
  if (N >= 2) placeUniques(N, tp, platforms, hazards, path, worldSeed);
  if (hasTrapDebut(N) || N === 21 || earlyLesson || lateLesson) {
    // Первые два ряда — знакомство с новой ловушкой. Убираем соседние ножи и лопасти после генерации,
    // чтобы прежние маршруты, чекпоинты и последовательность случайных чисел сохранились.
    for (let i = hazards.length - 1; i >= 0; i--) {
      const h = hazards[i];
      if (h.y < -2 * ROW_H - 60) continue;
      if (h.board !== undefined) platforms.find(p => p.id === h.board).type = 'plate';
      hazards.splice(i, 1);
    }
  }
  if (tp.theme === 'kitchen' && !platforms.some(p => p.type === 'board')) {
    // Учебная доска в стороне от основного пути. Прежние платформы, их id и чекпоинты остаются на местах.
    const wall = EDGE + BOARD_W / 2;
    for (let row = hasTrapDebut(N) ? 3 : 2; row < tp.rows; row++) {
      const board = [wall, W - wall].map(x => ({ id:boardId, row, x, y: -row * ROW_H, w: BOARD_W, type: 'board', cp: 0 }))
        .find(p => boardOk(p, hazards, platforms));
      if (!board) continue;
      makeBoard(board, hazards, 0).waitingForPlayer = true;
      platforms.splice(boardId, 0, board);
      food(board.x, board.y - 60);
      break;
    }
  }
  const built = { tp, platforms, hazards, items, path };
  populateBiome(built, worldSeed);
  built.pickups = placePickups(built, worldSeed);
  if (tp.daily || (N >= 13 && N > save.oldBiomesThrough)) {
    // У площадки отдыха должен быть хотя бы один свободный выход. Сохраняем
    // первый нож в цепочке, а на доске и в месте патруля крысы оставляем их собственную угрозу.
    const rats = new Set(hazards.filter(h => h.type === 'rat').map(h => h.host));
    let lastLanding;
    built.hazards = hazards.filter(h => {
      const gap = gapKnives.get(h);
      if (!gap) return true;
      if (gap.from === lastLanding || gap.from.type === 'board' || rats.has(gap.from.id)) return false;
      lastLanding = gap.to;
      return true;
    });
  }
  return built;
}
// уникальности темы (спека v2.2a §6–§7): пятая часть обычных платформ башни, за счёт тарелок; старт, чекпоинты, крыша и
// площадки отдыха не трогаются. Решения берутся из своего потока случайных чисел, поэтому раскладка башни та же, что без
// уникальностей, — меняются только типы. У каждого типа своё правило, можно ли его сюда поставить
const UNIQUE_RULES = {
  teaLift: { ok: () => true },
  damper: { ok(p, hazards, path, byId, platforms) {
    return !platforms.some(q => (q.type === 'damper' && Math.abs(q.row-p.row) < 7) ||
      ((q.room === 'safe' || q.room === 'pantry') && Math.abs(q.row-p.row) <= 3));
  } },
  dough: { ok: (p,hz,path,byId) => !launchBlocked(p,hz) && !afterLaunchBlocked(p,hz,path,byId), launch:true },
  shelf: { ok: () => true },                 // полка холодильника: скользкая, ставится где угодно
  toaster: { ok: (p, hz, path, byId) => !launchBlocked(p, hz) && !afterLaunchBlocked(p, hz, path, byId), launch: true }, // тостер и лопатка подбрасывают: столб полёта над ними
  board: { ok: (p, hz, path, byId, platforms) => boardOk(p, hz, platforms), make: (p, hz, R) => makeBoard(p, hz, R() * KNIFE_CYCLE) }, // доска с ножом у стены
  gum: { ok: (p, hz, path, byId) => gumOk(p, path, byId) },  // миска на пути — только перед переходом в один прыжок: после отлипания запас
  spatula: { ok: (p, hz, path, byId) => !launchBlocked(p, hz) && !afterLaunchBlocked(p, hz, path, byId), launch: true }, // свободен от лопастей и ножей
};
// центры Тефы масс 1, 4 и 8 при вертикальном подбросе с платформы p на LAUNCH_H
const launchColumn = p => { const out = []; for (const m of [1, 4, 8]) { const r = radiusFor(m); for (let y = p.y - r; y >= p.y - r - LAUNCH_H; y -= 8) out.push([p.x, y, r]); } return out; };
// подброс задевает нож: условие удара как в hazards.js, по всему ходу ножа
const knifeHitsColumn = (h, col) => col.some(([x, y, r]) => { for (let ky = h.by; ky <= h.y - 80; ky += 4) if (Math.abs(x - h.x) < r + 8 && Math.abs(y - (ky + 40)) < r + 40) return true; return false; });
// доска: широкая, нож у конца ближе к стене. Её нож не должен лежать на соседних платформах и бить стоящую на них Тефу,
// а стоящая на доске Тефа любой массы — задевать лопасти
const boardAt = p => { const x = clamp(p.x, EDGE + BOARD_W / 2, W - EDGE - BOARD_W / 2), low = p.y - 84;
  return { x, knife: { type: 'knife', x: x + (x < W / 2 ? -1 : 1) * (BOARD_W / 2 - BOARD_KNIFE), y: p.y - 4, by: low - BOARD_TRAVEL, phase: 'rest', board: p.id } }; };
const boardOk = (p, hazards, platforms) => {
  const b = boardAt(p), k = b.knife, top = k.by - 14 - 40, tip = k.y - 80 + 84;
  for (const q of platforms) {
    if (q === p || Math.abs(q.y - p.y) > 3 * ROW_H) continue;
    const x0 = (q.type === 'tray' ? q.x0 : q.x) - q.w / 2, x1 = (q.type === 'tray' ? q.x1 : q.x) + q.w / 2;
    if (q.row === p.row && x1 > b.x - BOARD_W / 2 && x0 < b.x + BOARD_W / 2) return false; // доска не наезжает на соседа по ряду
    if (!(k.x + 10 < x0 || k.x - 10 > x1 || q.y + 18 < top || q.y - 8 > tip)) return false; // нож лежит на чужой платформе
    for (const m of [1, 4, 8]) { const R = radiusFor(m), y = q.y - R;
      for (let x = x0; x <= x1; x += 5) for (let ky = k.by; ky <= k.y - 80; ky += 4) if (Math.abs(x - k.x) < R + 8 && Math.abs(y - (ky + 40)) < R + 40) return false; }
  }
  // Проверяем также прежние ножи: новая доска шире исходной тарелки.
  for (const h of hazards) {
    if (Math.abs(h.y - p.y) > 3 * ROW_H) continue;
    const dx = Math.max(0, Math.abs(h.x - b.x) - BOARD_W / 2);
    for (const m of [1, 4, 8]) {
      const r = radiusFor(m), y = p.y - r;
      if (h.type === 'blades' && Math.hypot(dx, y - h.y) <= r + BLADES_R) return false;
      // С широкой доски можно начать прыжок ближе к лопастям, чем с прежней тарелки.
      if (h.type === 'blades' && h.y < y && y - h.y <= JUMP_MAX_H && dx <= r + BLADES_R + BLADE_GAP) return false;
      if (h.type === 'knife' && dx < r + 8 && y > h.by - r && y < h.y + r) return false;
    }
  }
  return true;
};
function makeBoard(p, hazards, time) {
  const b = boardAt(p);
  p.x = b.x; p.w = BOARD_W;
  const knife = { ...b.knife, id: 10000 + p.id, t: time, gone: false };
  hazards.push(knife);
  return knife;
}
const gumOk = (p, path, byId) => { const i = path.indexOf(p.id); if (i < 0 || i + 1 >= path.length) return true; const n = byId.get(path[i + 1]);
  // Дополнительная ступень не превращает прежнюю тарелку перед стыком в липкую миску.
  if (n.room === 'landing') return false;
  return [1, 4, 8].every(m => { const r = radiusFor(m); return !jumpPlan(p.x, p.y - r, r, n.x, n.y).double; }); };
// тостер или лопатка на пути: от вершины подброса Тефа летит к одной из следующих платформ пути (так делает и бот) — этот полёт тоже мимо лопастей
const afterLaunchBlocked = (p, hazards, path, byId) => {
  const i = path.indexOf(p.id); if (i < 0) return false;
  for (const m of [1, 4, 8]) { const r = radiusFor(m), ay = p.y - LAUNCH_H - r;
    for (let j = i + 1; j <= Math.min(path.length - 1, i + 4); j++) { const b = byId.get(path[j]), pts = flightPath(p.x, ay, r, b.x, b.y);
      if (hazards.some(h => h.type === 'blades' && pts.some(([x, y]) => Math.hypot(x - h.x, y - h.y) < r + BLADES_R + BLADE_GAP))) return true; } }
  return false;
};
const launchBlocked = (p, hazards) => { const col = launchColumn(p); return hazards.some(h => h.type === 'blades' ? col.some(([x, y, r]) => Math.hypot(x - h.x, y - h.y) < r + BLADES_R) : h.type === 'knife' && knifeHitsColumn(h, col)); };
function placeUniques(N, tp, platforms, hazards, path, worldSeed = 0) {
  const kinds = tp.uniques.filter(u => UNIQUE_RULES[u]); if (!kinds.length) return;
  const RU = towerRng(N, worldSeed, 99), byId = new Map(platforms.map(p => [p.id, p]));
  for (const p of platforms) {
    if (p.type !== 'plate' || p.start || p.cp || p.roof || p.rest || p.room) continue;
    if (RU() >= UNIQUE_SHARE / tp.mix.plate) continue;
    const u = kinds[Math.floor(RU() * kinds.length)];
    if (UNIQUE_RULES[u].ok(p, hazards, path, byId, platforms)) { p.type = u; if (UNIQUE_RULES[u].make) UNIQUE_RULES[u].make(p, hazards, RU); }
  }
  for (const u of kinds) {
    if (u === 'board' || platforms.some(p => p.type === u)) continue;
    const fallback = platforms.find(p => !p.start && !p.roof && !p.cp && !p.rest && !p.room && p.type !== 'tray' &&
      UNIQUE_RULES[u].ok(p, hazards, path, byId, platforms));
    if (fallback) fallback.type = u;
  }
}
// лопасти не встают на дугу прицельного прыжка и туда, где Тефа стоит (финальное ревью v2.1.1: на месте в середине ряда их
// задевал обычный прыжок между ступенями зигзага). Проверяются все переходы пути, чей полёт может дотянуться до лопастей
// (двойной прыжок взлетает до 680 px над платформой; flightPath — как прыгают игрок и бот), для масс 1, 4 и 8, для
// массы 4 ещё с краёв платформ, и стоящая Тефа на платформах в трёх рядах вокруг. Ищем ближайшее к исходному месту положение с зазором BLADE_GAP везде и не дальше
// BLADE_NEAR от маршрута; не нашлось — лопасти убираются
function placeBlades(platforms, hazards, path) {
  const byId = new Map(platforms.map(p => [p.id, p])), offs = [];
  for (let dx = -210; dx <= 210; dx += 30) for (let dy = -210; dy <= 180; dy += 30) offs.push([dx, dy]); // ближайшие к исходному месту — первыми (сортировка ниже)
  offs.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
  for (let k = hazards.length - 1; k >= 0; k--) {
    const h = hazards[k]; if (h.type !== 'blades') continue;
    const pts = [], near = [];
    for (const m of [1, 4, 8]) {
      const r = radiusFor(m), sh = m === 4 ? [-0.25, 0, 0.25] : [0];
      for (let j = 1; j < path.length; j++) {
        const a = byId.get(path[j - 1]), b = byId.get(path[j]);
        if (h.y < b.y - 800 || h.y > a.y + 200) continue; // этот переход до лопастей не долетает
        for (const sa of sh) for (const sb of sh) for (const [x, y] of flightPath(a.x + sa * a.w, a.y - r, r, b.x + sb * b.w, b.y)) {
          pts.push([x, y, r]); if (m === 4) near.push([x, y]);
        }
      }
      for (const p of platforms) {
        if (Math.abs(p.y - h.y) > 3 * ROW_H) continue;
        const x0 = (p.type === 'tray' ? p.x0 : p.x) - p.w / 2, x1 = (p.type === 'tray' ? p.x1 : p.x) + p.w / 2;
        for (let x = x0; x <= x1; x += 10) pts.push([x, p.y - r, r]);
      }
    }
    const ok = (bx, by) => bx >= BLADES_R + 10 && bx <= W - BLADES_R - 10
      && pts.every(([x, y, r]) => Math.hypot(x - bx, y - by) >= r + BLADES_R + BLADE_GAP)
      && near.some(([x, y]) => Math.hypot(x - bx, y - by) <= radiusFor(4) + BLADES_R + BLADE_NEAR);
    const spot = offs.map(([dx, dy]) => [h.x + dx, h.y + dy]).find(([x, y]) => ok(x, y));
    if (spot) { h.x = spot[0]; h.y = spot[1]; } else hazards.splice(k, 1);
  }
}
expose({ BOARD_W, BOARD_KNIFE, UNIQUE_SHARE, UNIQUE_RULES, placeUniques, ROW_H, CP_EVERY, KNIFE_CYCLE, X_MIN, X_MAX, PATH_MAX_ROWS, BLADES_R, BLADE_GAP, BLADE_NEAR, placeBlades, FOOD_KINDS, FOOD_COLOR, mulberry32, towerParams, buildTower });
