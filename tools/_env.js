// Headless-окружение: склеивает src/*.js в порядке из index.html (или inline-скрипт из dist/index.html при opts.dist)
// и выполняет в Node без браузера. Возвращает управление: step/tap/key/fire/flush/boot/dbg.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
function readSources(dist) {
  if (dist) {
    const html = fs.readFileSync(path.join(ROOT, 'dist', 'index.html'), 'utf8');
    return html.slice(html.indexOf('<script>\n') + 9, html.lastIndexOf('</script>'));
  }
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const files = [...html.matchAll(/<script src="src\/([^"]+)"><\/script>/g)].map(m => m[1]);
  if (!files.length) throw new Error('index.html: не найдены <script src="src/...">');
  return files.map(f => {
    const p = path.join(ROOT, 'src', f);
    if (!fs.existsSync(p)) { console.warn('_env: нет файла ' + f + ', пропущен'); return ''; }
    return fs.readFileSync(p, 'utf8');
  }).join('\n');
}
module.exports = function makeEnv(ctx, opts = {}) {
  const src = readSources(opts.dist);
  // Зерно нового профиля воспроизводимо в тестах и при съёмке. Ноль даёт исторические раскладки снимков.
  const crypto = { getRandomValues: values => values.fill(opts.worldSeed ?? 0) };
  const noop = () => {};
  const listeners = {};
  const store = new Map();
  const cv = { getContext: () => ctx, addEventListener: (n, f) => { listeners[n] = f; },
    getBoundingClientRect: () => ({ left: 0, top: 0 }), style: {} };
  global.window = global;
  global.document = { getElementById: () => cv, addEventListener: (n, f) => { listeners['doc:' + n] = f; }, hidden: false, querySelectorAll: () => opts.scriptTags || [] };
  Object.defineProperty(global, 'navigator', { value: { language: opts.lang || 'ru-RU', maxTouchPoints: opts.touch ? 1 : 0 }, configurable: true, writable: true });
  global.innerWidth = opts.width || 480; global.innerHeight = opts.height || 854; global.devicePixelRatio = 1;
  global.addEventListener = (n, f) => { listeners['win:' + n] = f; };
  global.removeEventListener = (n, f) => { if (listeners['win:' + n] === f) delete listeners['win:' + n]; };
  global.localStorage = { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
  global.__TEFT_CFG = Object.assign({ sdkWaitMs: 0, sdkInitMs: 50, adStubMs: 0, rewardedStubMs: 0, manualBoot: true }, opts.cfg || {});
  delete global.fetch; if (opts.fetch) global.fetch = opts.fetch;
  delete global.AudioContext; if (opts.AudioContext) global.AudioContext = opts.AudioContext;
  delete global.YaGames; if (opts.YaGames) global.YaGames = opts.YaGames;
  let cb = null, t = 0;
  global.requestAnimationFrame = f => { cb = f; };
  global.performance = { now: () => t };
  // Capture the test hooks inside this copy even when simulating a hosted
  // build, where the game must not expose debug controls to the browser.
  delete global.__dbg;
  let debugHooks;
  const instrumented = opts.instrument ? opts.instrument(src) : src;
  eval(instrumented.replace('const DBG = {};','const DBG = debugHooks = {};'));
  const flush = async (n = 8) => { for (let i = 0; i < n; i++) await new Promise(r => setTimeout(r, 2)); };
  return {
    step: () => { t += 16; const f = cb; cb = null; if (f) f(t); },
    tap: (x, y = 400) => listeners.pointerdown({ preventDefault: noop, clientX: x, clientY: y }),
    touch: (type,x,y,id=1) => listeners[type]({type,pointerType:'touch',pointerId:id,clientX:x,clientY:y,preventDefault:noop}),
    keyUp: code => listeners['win:keyup']({code}),
    key: code => listeners['win:keydown']({ code, repeat: false, preventDefault: noop }),
    fire: name => { const f = listeners['win:' + name]; if (f) f({}); },
    hide: () => { global.document.hidden = true; const f = listeners['doc:visibilitychange']; if (f) f({}); },
    show: () => { global.document.hidden = false; const f = listeners['doc:visibilitychange']; if (f) f({}); },
    flush,
    boot: async () => { await debugHooks.startBoot(); await flush(); },
    dbg: () => debugHooks,
    store,
  };
};
