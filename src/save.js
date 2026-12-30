'use strict';
// ---------- сохранения v6: облако Яндекса + локальный резерв, слияние «лучшее по полям» ----------
// Реестр монет монотонный (earned/spent только растут), уровни веток только растут, летопись — лучший рейтинг по башне,
// поэтому слияние «максимум/лучшее по полям» никогда не отнимает у игрока и не уводит баланс в минус.
const SAVE_VERSION = 6;
const SAVE_KEY = 'teft_save';
// null — без потолка (спека v2 §6); nerve («Кураж») ускоряет зарядку шкалы, fury («Запал») — +1 берсерк на башню (спека v2.1.1 §4)
const UP_MAX = { meat: null, crust: null, appetite: null, spice: null, nerve: 2, grit: 2, repel: 15, charge: 3, fury: 2 };
// В сохранениях без equipRev порядок определяет выбор при слиянии. Новые вещи добавляем в конец.
const SKIN_ORDER = ['none', 'chef', 'glasses', 'crown', 'bow', 'mustache',
  'sprout', 'cherry', 'shades', 'beanie', 'pretzel', 'teacup', 'cowboy', 'pilot', 'dragon'];
const RANK = ['D', 'C', 'B', 'A', 'S'];
function _emptyUp() { const o = {}; for (const k of Object.keys(UP_MAX)) o[k] = 0; return o; }
function coins() { return Math.max(0, save.earned - save.spent); }
const _int = v => Math.max(0, Math.floor(+v || 0));
const _rank = r => Math.max(0, RANK.indexOf(r));
const _counter = value => Number.isSafeInteger(value) && value > 0 ? value : 0;
const _hasDaily = raw => !!raw?.daily && typeof raw.daily==='object' && !Array.isArray(raw.daily);
const _hasOutfit = obj => !!obj?.outfit && typeof obj.outfit==='object' && !Array.isArray(obj.outfit);
// Старая и новая сборки обе пишут v6. Сравнение после migrate не отличит
// отсутствующие поля от намеренно сохранённых пустых значений.
function currentSave(raw) {
  return raw?.v === SAVE_VERSION && _hasOutfit(raw) && SLOTS.every(slot => Object.hasOwn(raw.outfit,slot))
    && !!raw.slotRev && typeof raw.slotRev === 'object' && !Array.isArray(raw.slotRev)
    && Array.isArray(raw.seenAwards) && Number.isSafeInteger(raw.bestFood) && raw.bestFood >= 0
    && _hasDaily(raw);
}

// skin остаётся для совместимости. При снятии последней выбранной вещи
// показываем самую недавнюю из тех, что всё ещё надеты.
function latestWorn(profile, preferred) {
  let latest = 'none', rev = -1;
  for (const slot of SLOTS) {
    const id = profile.outfit[slot], changed = profile.slotRev[slot] || 0;
    if (id !== 'none' && (changed > rev || (changed === rev && id === preferred))) {
      latest = id;
      rev = changed;
    }
  }
  return latest;
}
function restoreOutfit(profile, raw) {
  const legacy = !_hasOutfit(raw);
  // В старой версии предмет мог храниться только в skin. Возвращаем его
  // в коллекцию до проверки наград за покупки. В новой skin — лишь указатель.
  if (legacy && SKIN_ORDER.indexOf(raw.skin)>0 && !profile.skins.includes(raw.skin))
    profile.skins.push(raw.skin);
  const awards = awardItems(profile);
  if (Array.isArray(raw.seenAwards))
    profile.seenAwards = awards.filter(id => raw.seenAwards.includes(id));
  const owned = new Set([...profile.skins, ...awards]);
  let rev = _counter(raw.equipRev);
  for (const slot of SLOTS) {
    const id = legacy ? raw.skin : raw.outfit[slot];
    if (owned.has(id) && lookSlot(id) === slot) profile.outfit[slot] = id;
    // В старой версии один выбор заменял наряд целиком, включая снятие.
    const change = legacy ? rev : _counter(raw.slotRev?.[slot]);
    if (change) profile.slotRev[slot] = change;
    rev = Math.max(rev,change);
  }
  if (rev) profile.equipRev = rev;
  profile.skin = latestWorn(profile,raw.skin);
  return profile;
}

function mergeOutfits(o, a, b, modern) {
  // Без ревизий сохраняем прежний приоритет одного образа. Смешивать два
  // старых одиночных выбора (например шапку и очки) нельзя.
  const priority = id => id && id !== 'none' ? Math.max(1,SKIN_ORDER.indexOf(id)) : 0;
  const rev = Math.max(a.equipRev || 0, b.equipRev || 0);
  const preferred = rev ? (a.equipRev === rev ? a : b) : (priority(a.skin) >= priority(b.skin) ? a : b);
  if (rev) o.equipRev = rev;
  // Старая вкладка при записи прогресса теряет слоты, но не меняет equipRev.
  // Её единственная ревизия применима только к образу целиком. При равной
  // ревизии сохраняем полный образ, включая исходные ревизии его слотов.
  const whole = modern && rev ? (modern.equipRev === rev ? modern : preferred) : null;
  const noDailyHistory = !Object.keys(a.daily).length;
  for (const slot of SLOTS) {
    const ra = a.slotRev[slot] || 0, rb = b.slotRev[slot] || 0;
    let newest = whole || (ra || rb ? (ra >= rb ? a : b) : preferred);
    // В версии до Башни дня при записи пропадают новые вещи, но остаётся
    // ревизия слота. Настоящее снятие с большей ревизией по-прежнему побеждает.
    if (!whole && noDailyHistory && ra===rb && a.outfit[slot]==='none'
      && AWARD_BY_ID.get(b.outfit[slot])?.key.startsWith('daily')) newest=b;
    o.outfit[slot] = newest.outfit[slot];
    if (newest.slotRev[slot]) o.slotRev[slot] = newest.slotRev[slot];
  }
  o.skin = latestWorn(o,(whole || preferred).skin);
  o.bestFood = Math.max(a.bestFood,b.bestFood);
  const seen = new Set([...a.seenAwards,...b.seenAwards]);
  o.seenAwards = AWARDS.map(award => award.id).filter(id => seen.has(id));
}
// Миграция остаётся чистой: зерно выбирается после чтения обеих копий сохранения.
function migrate(obj) {
  const o = { v: SAVE_VERSION, worldSeed: null, legacyThrough: 0, oldBiomesThrough: 0, earned: 0, spent: 0,
    spiceUnits: 0, up: _emptyUp(), skins: [], skin: 'none', tower: 1, log: {}, cp: 0,
    outfit: emptyOutfit(), slotRev: {}, seenAwards: [], bestFood: 0, daily: {} };
  if (!obj || typeof obj !== 'object') return o;
  o.earned = obj.earned !== undefined || obj.spent !== undefined ? _int(obj.earned) : _int(obj.coins);
  if (_int(obj.v) < 4) return restoreOutfit(o,{skin:obj.skin});
  o.spent = Math.min(o.earned, _int(obj.spent));
  if (Number.isSafeInteger(obj.spiceUnits)) o.spiceUnits = Math.max(0, obj.spiceUnits);
  const up = obj.up && typeof obj.up === 'object' ? obj.up : {};
  for (const k of Object.keys(UP_MAX)) o.up[k] = UP_MAX[k] === null ? _int(up[k]) : Math.min(UP_MAX[k], _int(up[k]));
  o.skins = Array.isArray(obj.skins) ? [...new Set(obj.skins.filter(s => SKIN_ORDER.includes(s) && s !== 'none'))] : [];
  o.tower = Math.max(1, _int(obj.tower));
  o.oldBiomesThrough = _int(obj.v) < 6 ? o.tower : Math.min(o.tower, _int(obj.oldBiomesThrough));
  if (_int(obj.v) === 4) o.legacyThrough = o.tower;
  else {
    if (Number.isInteger(obj.worldSeed) && obj.worldSeed >= 0 && obj.worldSeed <= 0xffffffff) o.worldSeed = obj.worldSeed;
    o.legacyThrough = Math.min(o.tower, _int(obj.legacyThrough));
  }
  if (obj.log && typeof obj.log === 'object') for (const k of Object.keys(obj.log)) {
    const e = obj.log[k], n = _int(k); if (!e || !RANK.includes(e.r) || n < 1 || String(n) !== String(k)) continue;
    o.log[n] = { r: e.r, t: Math.max(0, +e.t || 0) };
  }
  for (const k of Object.keys(o.log)) {
    if (Number(k)%5===0 && o.log[k].r==='S') o.skins.push(examSkin(Number(k)));
  }
  o.bestFood = _counter(obj.bestFood);
  // UTC days are canonical integers. Never count aliases like "020501" twice.
  if (_hasDaily(obj)) for (const [day,cs] of Object.entries(obj.daily)) {
    if (_counter(+day) && String(+day)===day && +day<=100000000 && _counter(cs))
      o.daily[day]=cs;
  }
  o.cp = _int(obj.cp);
  return restoreOutfit(o,obj);
}
const save = migrate(null);
function mergeSaves(cloudRaw, localRaw) {
  const a = migrate(cloudRaw), b = migrate(localRaw);
  const modern = _hasOutfit(cloudRaw) === _hasOutfit(localRaw) ? null : _hasOutfit(cloudRaw) ? a : b;
  const o = migrate(null);
  o.earned = Math.max(a.earned || 0, b.earned || 0);
  o.spent = Math.max(a.spent || 0, b.spent || 0);
  o.spiceUnits = Math.max(a.spiceUnits || 0, b.spiceUnits || 0);
  for (const k of Object.keys(UP_MAX)) o.up[k] = Math.max((a.up && a.up[k]) || 0, (b.up && b.up[k]) || 0);
  o.skins = [...new Set([...(a.skins || []), ...(b.skins || [])])];
  for (const src of [a.daily,b.daily]) for (const [day,cs] of Object.entries(src))
    o.daily[day] = Math.min(o.daily[day] ?? Infinity,cs);
  mergeOutfits(o,a,b,modern);
  for (const src of [a.log || {}, b.log || {}]) for (const k of Object.keys(src)) {
    const e = src[k], cur = o.log[k];
    if (!cur || _rank(e.r) > _rank(cur.r) || (_rank(e.r) === _rank(cur.r) && e.t < cur.t)) o.log[k] = { r: e.r, t: e.t };
  }
  const ta = a.tower || 1, tb = b.tower || 1;
  // Берём мир из копии с достигнутым чекпоинтом. При равном прогрессе предпочтение у облака (a).
  const tied = ta === tb && a.cp === b.cp;
  const preferLocal = tb > ta || (tb === ta && b.cp > a.cp) || (tied && a.worldSeed == null && b.worldSeed != null);
  const primary = preferLocal ? b : a, other = preferLocal ? a : b;
  o.tower = Math.max(ta, tb);
  o.cp = primary.cp || 0;
  o.worldSeed = primary.worldSeed ?? other.worldSeed ?? null;
  o.oldBiomesThrough = primary.oldBiomesThrough || 0;
  if (primary.worldSeed == null || primary.worldSeed === other.worldSeed)
    o.oldBiomesThrough = Math.max(o.oldBiomesThrough, other.oldBiomesThrough || 0);
  o.legacyThrough = primary.legacyThrough || 0;
  if (primary.worldSeed == null || primary.worldSeed === other.worldSeed)
    o.legacyThrough = Math.max(o.legacyThrough, other.legacyThrough || 0);
  return o;
}
function snapshot() { return migrate(save); } // migrate копирует и нормализует — снимок не делит ссылки с save
function sameSave(a, b) { return JSON.stringify(migrate(a)) === JSON.stringify(migrate(b)); }
function _readLocal() {
  const st = YG.storage; if (!st) return null;
  try {
    const raw = st.getItem(SAVE_KEY);
    if (raw) return JSON.parse(raw);
    const b = +st.getItem('teft_best') || 0, c = +st.getItem('teft_coins') || 0; // ключи прототипа (v1)
    if (b || c) { const o = { v: 1, best: b, coins: c }; st.setItem(SAVE_KEY, JSON.stringify(o)); st.removeItem('teft_best'); st.removeItem('teft_coins'); return o; }
  } catch (e) {}
  return null;
}
function _writeLocal(obj) { try { if (YG.storage) YG.storage.setItem(SAVE_KEY, JSON.stringify(obj)); } catch (e) {} }
let cloudStatus = 'local', confirmedCloud = '', pendingCloud = null, writingCloud = false;

// Из другой вкладки может прийти более дальняя башня. До перезапуска
// продолжаем текущий забег, но в обе копии уже пишем общий прогресс.
let sharedBackup = null;
const withBackup = snap => sharedBackup ? mergeSaves(sharedBackup,snap) : snap;
async function saveToCloud(snap, initialCloud) {
  pendingCloud = { snap, initialCloud };
  if (writingCloud) return;
  writingCloud = true;
  try {
    while (pendingCloud) {
      const { snap: next, initialCloud: known } = pendingCloud;
      pendingCloud = null;
      if (JSON.stringify(next) === confirmedCloud) continue;
      cloudStatus = 'saving';
      // Другое устройство могло пройти башню, пока эта вкладка была открыта.
      const remote = known !== undefined ? known : await YG.getData();
      if (remote === undefined) { cloudStatus = 'local'; continue; }
      const merged = mergeSaves(remote, withBackup(next));
      const needsReload = !sameSave(next,merged);
      if (needsReload) {
        sharedBackup = merged;
        // Выбор, сделанный после чтения облака, должен быть новее уже
        // увиденной ревизии. Сам образ и башню посреди игры не меняем.
        if ((merged.equipRev || 0) > (save.equipRev || 0)) save.equipRev = merged.equipRev;
        // Пока шло чтение, игрок мог уже сделать следующую покупку.
        _writeLocal(pendingCloud ? withBackup(pendingCloud.snap) : merged);
      }
      const json = JSON.stringify(merged);
      if ((!currentSave(remote) || !sameSave(remote, merged)) && !await YG.setData(merged)) {
        cloudStatus = 'local';
        continue;
      }
      confirmedCloud = json;
      // Новую башню другого устройства применяем только при следующем запуске.
      cloudStatus = needsReload ? 'reload' : 'saved';
    }
  } finally { writingCloud = false; }
}
async function loadSave() {
  let cloudRaw = await YG.getData();
  if (cloudRaw === undefined && !YG.isMock) {
    await _sleep(350);
    cloudRaw = await YG.getData();
  }
  const localRaw = _readLocal();
  const merged = mergeSaves(cloudRaw, localRaw);
  if (merged.worldSeed === null) merged.worldSeed = crypto.getRandomValues(new Uint32Array(1))[0];
  sharedBackup = null;
  Object.assign(save, merged);
  if (!currentSave(localRaw) || !sameSave(localRaw, merged)) _writeLocal(merged);
  cloudStatus = cloudRaw === undefined ? 'local' : 'saved';
  confirmedCloud = currentSave(cloudRaw) ? JSON.stringify(migrate(cloudRaw)) : '';
  if (cloudRaw !== undefined) saveToCloud(merged, cloudRaw);
  return save;
}
// вызывать только при смерти, финише, чекпоинте, наградах и покупках: лимит облака 100 запросов за 5 минут
function persist() {
  if (biomePreview()) return;
  const snap = snapshot();
  _writeLocal(withBackup(snap));
  saveToCloud(snap);
}
expose({ save, coins, loadSave, persist, migrate, mergeSaves, snapshot, UP_MAX, SKIN_ORDER, RANK });
