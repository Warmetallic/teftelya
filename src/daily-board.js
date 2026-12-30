'use strict';
// Дата по UTC общая для всех. Часы устройства годятся только для локальной игры.
function dailyClock() {
  let now;
  try { now = YG.ysdk?.serverTime(); } catch {}
  const trusted = Number.isFinite(now) && now >= Date.UTC(2026,0,1) && now <= 8.64e15;
  if (!trusted) now = Date.now();
  return {day:Math.floor(now / 86400000), trusted, now};
}

// tefaDaily в консоли — numeric, DESC, без десятичных знаков. Старшие разряды
// задают день, младшие — обратное время. Даже самый долгий сегодняшний финиш
// выше любого вчерашнего. В игре выводим только сегодняшние записи и места SDK.
const dailyLeaderboard = (() => {
  const board = 'tefaDaily', firstDay = Date.UTC(2026,0,1) / 86400000, stride = 100000;
  const empty = status => ({status,rows:[],mine:null});
  const unavailable = day => {
    const clock = dailyClock();
    if (!clock.trusted || navigator.onLine === false) return 'offline';
    if (clock.day !== day) return 'expired';
    if (!YG.ysdk.leaderboards) return 'error';
    return null;
  };
  const validTime = cs => Number.isSafeInteger(cs) && cs > 0 && cs < stride;
  function publicName(value) {
    if (typeof value !== 'string') return '';
    const clean = value.slice(0,128).replace(/[\p{Cc}\p{Cf}\p{Cs}<>]/gu,'').replace(/\s+/gu,' ').trim();
    return Array.from(clean).slice(0,28).join('');
  }
  function decode(data, ceiling, authorized) {
    const {entries, userRank} = data;
    if (!Array.isArray(entries)) throw new Error('Bad leaderboard response');
    const rows = [];
    let mine = null;
    for (const entry of entries) {
      if (!Number.isSafeInteger(entry?.score) || !Number.isSafeInteger(entry.rank) || entry.rank < 1) continue;
      const cs = ceiling - entry.score;
      if (!validTime(cs)) continue;
      const rank = entry.rank;
      const row = {rank, name:publicName(entry.player?.publicName), cs, me:authorized && rank === userRank};
      if (row.me) mine = row;
      if (rank <= 5 && !rows.some(r => r.rank === rank)) rows.push(row);
    }
    return {status:authorized ? 'ok' : 'guest',rows:rows.sort((a,b) => a.rank-b.rank),mine};
  }

  // Ограничиваем каждый шаг отдельно. У запоздалого ответа нет продолжения,
  // которое могло бы записать результат уже после ошибки или смены дня.
  async function request(promise) {
    let id;
    const deadline = new Promise((_,reject) => {
      id = setTimeout(() => reject(new Error('Leaderboard timeout')), CFG.dailyTimeoutMs ?? 4000);
    });
    try { return await Promise.race([promise,deadline]); }
    finally { clearTimeout(id); }
  }
  const reads = [], checks = [];
  function budget(times, limit) {
    const now = performance.now();
    while (times.length && now - times[0] >= 300000) times.shift();
    if (times.length >= limit) throw new Error('Leaderboard request limit');
    times.push(now);
  }
  let cache, lastWrite = -Infinity;
  async function update(day, bestCs) {
    const stop = unavailable(day);
    if (stop) return empty(stop);
    if (bestCs !== 0 && !validTime(bestCs)) return empty('error');
    const sdk = YG.ysdk, api = sdk.leaderboards;
    if (cache?.day === day && !cache.player && !YG._player && performance.now() < cache.until) return cache.result;
    const player = await request(YG._getPlayer());
    const authorized = player?.isAuthorized?.() === true;
    if (!cache || cache.day !== day || cache.player !== player || cache.authorized !== authorized) {
      cache = {day,player,authorized,best:0,until:0};
    }
    const ceiling = (day - firstDay + 2) * stride;
    const candidate = bestCs ? ceiling - bestCs : 0;
    if (authorized && candidate > cache.best) {
      // Проверяем рекорд с другого устройства перед записью. Ошибка чтения
      // не означает, что у игрока ещё нет результата.
      budget(checks,60);
      if (!await request(sdk.isAvailableMethod('leaderboards.getPlayerEntry'))) return empty('error');
      try {
        const remote = await request(api.getPlayerEntry(board));
        if (!Number.isSafeInteger(remote?.score) || remote.score < 0) return empty('error');
        cache.best = Math.max(cache.best,remote.score);
      } catch (e) {
        if (e?.code !== 'LEADERBOARD_PLAYER_NOT_PRESENT') throw e;
      }
      if (candidate > cache.best) {
        if (!await request(sdk.isAvailableMethod('leaderboards.setScore'))) return empty('error');
        const wait = lastWrite + 1001 - performance.now();
        if (wait > 0) await _sleep(wait);
        const status = unavailable(day);
        if (status) return empty(status);
        if (YG.ysdk !== sdk || YG._player !== player || !player.isAuthorized()) return empty('error');
        lastWrite = performance.now();
        await request(api.setScore(board,candidate));
        cache.best = candidate;
      }
      cache.until = 0;
    }
    const status = unavailable(day);
    if (status) return empty(status);
    if (performance.now() < cache.until) return cache.result;
    budget(reads,20);
    const data = await request(api.getEntries(board,{quantityTop:5,quantityAround:1,includeUser:authorized}));
    const ended = unavailable(day);
    if (ended) return empty(ended);
    cache.result = decode(data,ceiling,authorized);
    if (cache.result.mine) cache.best = Math.max(cache.best,ceiling-cache.result.mine.cs);
    cache.until = performance.now() + 15000;
    return cache.result;
  }

  // Повторные открытия используют один запрос. Разные финиши обрабатываем
  // последовательно, чтобы медленный ответ не заменил новый рекорд.
  let tail = Promise.resolve(), retryAfter = 0, failedKey;
  const pending = new Map();
  return function dailyLeaderboard(day,bestCs=0) {
    const key = day + '/' + bestCs;
    if (!pending.has(key)) {
      tail = tail.then(async () => {
        if (failedKey === key && performance.now() < retryAfter) return empty(unavailable(day) || 'error');
        const result = await update(day,bestCs).catch(() => empty(unavailable(day) || 'error'));
        if (result.status === 'error') {
          failedKey = key;
          retryAfter = performance.now() + 3000;
        }
        return result;
      }).finally(() => pending.delete(key));
      pending.set(key,tail);
    }
    return pending.get(key);
  };
})();
expose({dailyClock,dailyLeaderboard});
