'use strict';
// ---------- Yandex Games SDK: единая обёртка YG над реальным ysdk или заглушкой ----------
const YG = {
  ysdk: null, isMock: true, lang: 'ru',
  gameplayActive: false, readySent: false,
  adStub: null,          // { kind: 'interstitial'|'rewarded', until } — оверлей заглушки рисует screens.js
  _player: null, _playerRequest: null, authorized: null, storage: null,
  log: [],               // журнал для тестов: 'ready' | 'start' | 'stop' | 'inter' | 'reward'
};
function _sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
async function _waitFor(pred, maxMs, stepMs = 50) {
  const t0 = Date.now();
  while (!pred()) { if (Date.now() - t0 >= maxMs) return false; await _sleep(Math.min(stepMs, maxMs)); }
  return true;
}
function _feature(name) { const f = YG.ysdk && YG.ysdk.features; return f && f[name]; }
// сигнал от тега <script src="/sdk.js">: load/error приходят раньше любого опроса; без тега промис не резолвится (остаётся опрос)
function _sdkTagSignal() {
  return new Promise(resolve => {
    const all = (document.querySelectorAll ? Array.from(document.querySelectorAll('script[src]')) : []);
    const tag = all.find(t => /sdk\.js(\?|$)/.test(t.src)); if (!tag) return;
    if (typeof window.YaGames !== 'undefined') return resolve('load');
    tag.addEventListener('load', () => resolve('load')); tag.addEventListener('error', () => resolve('error'));
    // тег мог отработать ошибкой раньше, чем мы подписались (dev-сервер, недоступный CDN): запрашиваем файл сами;
    // тот же URL, что и у тега, поэтому его провал означает провал тега — ждать 15 с не нужно
    if (typeof fetch === 'function') fetch(tag.src, { cache: 'force-cache' })
      .then(r => { if (!r.ok && typeof window.YaGames === 'undefined') resolve('error'); })
      .catch(() => { if (typeof window.YaGames === 'undefined') resolve('error'); });
  });
}
function _withTimeout(p, ms) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout ' + ms + ' ms')), ms))]); }
YG.init = async function () {
  const isFile = typeof location !== 'undefined' && location.protocol === 'file:'; // dev-страница двойным кликом: SDK заведомо нет
  let has = false;
  if (!isFile) {
    const outcome = await Promise.race([_sdkTagSignal(), _waitFor(() => typeof window.YaGames !== 'undefined', CFG.sdkWaitMs).then(ok => ok ? 'load' : 'timeout')]);
    has = outcome === 'load' && typeof window.YaGames !== 'undefined';
  }
  if (has) {
    try {
      YG.ysdk = await _withTimeout(window.YaGames.init(), CFG.sdkInitMs);
      YG.isMock = false;
      const env = YG.ysdk.environment;
      YG.lang = (env && env.i18n && env.i18n.lang) || 'ru';
      try { YG.storage = await YG.ysdk.getStorage(); } catch (e) { YG.storage = null; }
    } catch (e) { console.warn('YaGames.init failed, using stub', e); YG.ysdk = null; YG.isMock = true; }
  }
  if (YG.isMock) {
    const nav = (window.navigator && window.navigator.language) || 'ru';
    YG.lang = String(nav).slice(0, 2).toLowerCase();
  }
  if (!YG.storage) { try { YG.storage = window.localStorage || null; } catch (e) { YG.storage = null; } }
};
YG.ready = function () {
  if (YG.readySent) return;
  YG.readySent = true; YG.log.push('ready');
  try { const f = _feature('LoadingAPI'); if (f) f.ready(); } catch (e) {}
};
YG.gameplayStart = function () {
  if (YG.gameplayActive) return;
  YG.gameplayActive = true; YG.log.push('start');
  try { const f = _feature('GameplayAPI'); if (f) f.start(); } catch (e) {}
};
YG.gameplayStop = function () {
  if (!YG.gameplayActive) return;
  YG.gameplayActive = false; YG.log.push('stop');
  try { const f = _feature('GameplayAPI'); if (f) f.stop(); } catch (e) {}
};
YG._stubAd = async function (kind, ms) {
  YG.adStub = { kind, until: Date.now() + ms };
  await _sleep(ms);
  YG.adStub = null;
};
// Бесплатная тестовая реклама доступна только в локальном запуске.
// Сбой загрузки SDK на площадке не должен открывать пробные награды.
YG.canRequestAd = function () {
  if (!YG.isMock) return navigator.onLine !== false;
  return typeof location === 'undefined' || location.protocol === 'file:' ||
    ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
};
// До открытия ролика можно безопасно отменить запрос, потерявший сеть.
// После открытия игрой снова управляем только по onClose или onError.
function requestAd(rewarded, onOpen) {
  YG.gameplayStop(); YG.log.push(rewarded ? 'reward' : 'inter');
  const result = ok => rewarded ? { rewarded:ok } : { shown:ok };
  if (!YG.canRequestAd()) return Promise.resolve(result(false));
  if (YG.isMock) return YG._stubAd(rewarded?'rewarded':'interstitial',
    rewarded?CFG.rewardedStubMs:CFG.adStubMs).then(()=>result(true));
  return new Promise(resolve => {
    let credited=false, opened=false, done=false;
    const finish = shown => {
      if (done) return;
      done = true;
      window.removeEventListener('offline',offline);
      resolve(result(rewarded ? credited : !!shown));
    };
    const offline = () => { if (!opened && !credited) finish(false); };
    const callbacks = {
      onOpen: () => {
        if (done || opened) return;
        opened = true;
        onOpen?.();
      },
      onClose: finish,
      onError: () => finish(false),
    };
    if (rewarded) callbacks.onRewarded = () => { if (!done) credited=true; };
    window.addEventListener('offline',offline);
    try {
      if (rewarded) YG.ysdk.adv.showRewardedVideo({callbacks});
      else YG.ysdk.adv.showFullscreenAdv({callbacks});
    } catch (e) { finish(false); }
  });
}
YG.showInterstitial = () => requestAd(false);
YG.showRewarded = onOpen => requestAd(true,onOpen);
YG.onPause = function (cb) { try { if (YG.ysdk) YG.ysdk.on('game_api_pause', cb); } catch (e) {} };
YG.onResume = function (cb) { try { if (YG.ysdk) YG.ysdk.on('game_api_resume', cb); } catch (e) {} };
YG._getPlayer = async function () {
  if (YG._player || !YG.ysdk) return YG._player;
  if (!YG._playerRequest) {
    YG._playerRequest = Promise.resolve().then(() => YG.ysdk.getPlayer()).then(player => {
      YG._player = player;
      YG.authorized = player?.isAuthorized?.() ?? null;
      return player;
    }).catch(() => null).finally(() => { YG._playerRequest = null; });
  }
  return YG._playerRequest;
};
const CLOUD_MOCK_KEY = 'teft_cloud_mock';
// null — облако ответило пустым профилем; undefined — его содержимое неизвестно.
YG.getData = async function () {
  if (YG.isMock) {
    if (!YG.storage) return undefined;
    try { const s = YG.storage.getItem(CLOUD_MOCK_KEY); return s ? JSON.parse(s) : null; } catch (e) { return undefined; }
  }
  const p = await YG._getPlayer(); if (!p) return undefined;
  try {
    const d = await p.getData();
    if (!d || typeof d !== 'object' || Array.isArray(d)) return undefined;
    return Object.keys(d).length ? d : null;
  } catch (e) { return undefined; }
};
YG.setData = async function (obj) {
  if (YG.isMock) {
    if (!YG.storage) return false;
    try { YG.storage.setItem(CLOUD_MOCK_KEY, JSON.stringify(obj)); return true; } catch (e) { return false; }
  }
  const p = await YG._getPlayer(); if (!p) return false;
  try { await p.setData(obj, true); return true; } catch (e) { console.warn('setData failed', e); return false; }
};
expose({ YG });
