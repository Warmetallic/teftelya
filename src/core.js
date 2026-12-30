'use strict';
// ---------- core: конфиг, константы, утилиты, холст ----------
// __TEFT_CFG выставляют тесты (нулевые задержки SDK и рекламы-заглушки)
const CFG = Object.assign({ sdkWaitMs: 15000, sdkInitMs: 10000, adStubMs: 1000, rewardedStubMs: 1500, manualBoot: false }, window.__TEFT_CFG || {});
const W = 480, H = 854;                        // логическое поле
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const view = { scale: 1, offX: 0, offY: 0, winW: W, winH: H, dpr: 1 };
// Экранные меню верстаются на 480×854. Башня в коротком портретном окне
// использует его полную ширину и отдельную высоту камеры.
const worldView = {scale:1, offX:0, offY:0, height:H};
let onWorldResize;
function resize() {
  const dpr = window.devicePixelRatio || 1;
  const winW = Math.max(1, window.innerWidth | 0), winH = Math.max(1, window.innerHeight | 0);
  const s = Math.min(winW / W, winH / H);
  view.scale = s; view.dpr = dpr; view.winW = winW; view.winH = winH;
  view.offX = (winW - W * s) / 2; view.offY = (winH - H * s) / 2;
  const previous = worldView.height;
  const compact = winW <= winH && winH / winW < H / W;
  worldView.scale = compact ? winW/W : s;
  worldView.offX = compact ? 0 : view.offX;
  worldView.offY = compact ? 0 : view.offY;
  worldView.height = compact ? winH/worldView.scale : H;
  if (worldView.height !== previous) onWorldResize?.(previous,worldView.height);
  cv.width = Math.round(winW * dpr); cv.height = Math.round(winH * dpr);
  cv.style.width = winW + 'px'; cv.style.height = winH + 'px';
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
resize();
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
// событие указателя → координаты поля (могут выходить за 0..W, если тап по боковой зоне)
function toGame(e, layout=view) {
  const rect = cv.getBoundingClientRect();
  const t = e.touches ? e.touches[0] : e;
  return [(t.clientX-rect.left-layout.offX)/layout.scale, (t.clientY-rect.top-layout.offY)/layout.scale];
}
function beginField(layout=view) {
  const k = layout.scale * view.dpr;
  ctx.setTransform(k,0,0,k,layout.offX*view.dpr,layout.offY*view.dpr);
}
function fieldBounds(layout=view) {
  return {x0:(0-layout.offX)/layout.scale, x1:(view.winW-layout.offX)/layout.scale,
    y0:(0-layout.offY)/layout.scale, y1:(view.winH-layout.offY)/layout.scale};
}
// скруглённый прямоугольник в текущий путь (кнопки, полосы HUD)
function rrect(x, y, w, h, r) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}
// хуки для headless-тестов; каждый модуль добавляет свои
const DBG = {};
const localGame = typeof location==='undefined' || location.protocol==='file:' ||
  ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
if (localGame) window.__dbg = DBG;
// expose: копирует и обычные значения, и геттеры/сеттеры (Object.assign вызвал бы геттер один раз и сохранил снимок)
function expose(o) { Object.defineProperties(DBG, Object.getOwnPropertyDescriptors(o)); }
expose({ view, worldView, toGame, fieldBounds, resize });
