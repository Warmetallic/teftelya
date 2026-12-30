'use strict';
// ---------- рендер: фон, платформы, опасности, еда, Тефа, HUD ----------
// фоны тем (спека v2.2a §5); вид выбран владельцем по листу shots/design_themes_round1.png: кухня A, холодильник B,
// духовка B, раковина A, праздничный стол A. Узоры едут с параллаксом 0.5; к крыше фон темнеет
const par = period => ((-camY * 0.5) % period + period) % period; // сдвиг узора с периодом period
function bgGrad(b, top, bottom) { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top); g.addColorStop(1, bottom); ctx.fillStyle = g; ctx.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); }
const BG_SEED = mulberry32(11), FLAKES = Array.from({ length: 26 }, () => [BG_SEED() * W, BG_SEED() * H, 4 + BG_SEED() * 5]); // снежинки холодильника
const BG_DRAW = {
  kitchen(b, h) { // тёплая коричневая плитка
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, `rgb(${lerp(58, 20, h)|0},${lerp(44, 22, h)|0},${lerp(36, 40, h)|0})`);
    g.addColorStop(1, `rgb(${lerp(42, 14, h)|0},${lerp(30, 14, h)|0},${lerp(26, 30, h)|0})`);
    ctx.fillStyle = g; ctx.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
    ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 2;
    const tile = 96, off = par(tile);
    for (let y = Math.floor(b.y0 / tile) * tile - tile + off; y < b.y1 + tile; y += tile) { ctx.beginPath(); ctx.moveTo(b.x0, y); ctx.lineTo(b.x1, y); ctx.stroke(); }
    for (let x = Math.floor(b.x0 / tile) * tile; x <= b.x1; x += tile) { ctx.beginPath(); ctx.moveTo(x, b.y0); ctx.lineTo(x, b.y1); ctx.stroke(); }
  },
  fridge(b) { // тёмно-синяя глубина холодильника, свет лампы сверху, снежинки
    bgGrad(b, 'rgb(30,44,70)', 'rgb(14,22,40)');
    const g = ctx.createRadialGradient(W / 2, -40, 20, W / 2, -40, 520); g.addColorStop(0, 'rgba(170,215,255,0.35)'); g.addColorStop(1, 'rgba(170,215,255,0)');
    ctx.fillStyle = g; ctx.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
    ctx.strokeStyle = 'rgba(220,240,255,0.3)'; ctx.lineWidth = 1.5; const off = par(H);
    for (const [fx, fy, s] of FLAKES) { const y = (fy + off) % H; for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; ctx.beginPath(); ctx.moveTo(fx - Math.cos(a) * s, y - Math.sin(a) * s); ctx.lineTo(fx + Math.cos(a) * s, y + Math.sin(a) * s); ctx.stroke(); } }
  },
  oven(b) { // тёмная эмаль, решётки, приглушённый жар снизу (не цвет опасности)
    bgGrad(b, 'rgb(26,24,26)', 'rgb(12,11,12)');
    ctx.strokeStyle = 'rgba(160,160,170,0.14)'; ctx.lineWidth = 3; const off = par(240);
    for (let y = off - 240 + 120; y < H + 240; y += 240) { ctx.beginPath(); ctx.moveTo(b.x0, y); ctx.lineTo(b.x1, y); ctx.stroke(); for (let x = Math.floor(b.x0 / 30) * 30 + 20; x < b.x1; x += 30) { ctx.beginPath(); ctx.moveTo(x, y - 24); ctx.lineTo(x, y + 24); ctx.stroke(); } }
    const g = ctx.createLinearGradient(0, H * 0.55, 0, H); g.addColorStop(0, 'rgba(140,60,30,0)'); g.addColorStop(1, 'rgba(140,60,30,0.28)'); ctx.fillStyle = g; ctx.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
  },
  cellar(b) {
    bgGrad(b, '#3c4336', '#1c231e');
    ctx.fillStyle = '#343025';
    for (let y = par(160) - 160; y < b.y1; y += 160) ctx.fillRect(b.x0, y, b.x1 - b.x0, 12);
  },
  feast(b) { // скатерть в клетку и свечи
    bgGrad(b, 'rgb(30,58,42)', 'rgb(18,36,26)');
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; const off = par(96);
    for (let y = off - 96; y < H + 96; y += 48) for (let x = Math.floor(b.x0 / 48) * 48 + ((Math.round((y - off) / 48) % 2 + 2) % 2 ? 0 : 24); x < b.x1; x += 48) ctx.fillRect(x, y, 24, 24);
    const off2 = par(H);
    for (const [cx, cy0] of [[60, 140], [420, 380], [90, 640]]) { const cy = (cy0 + off2) % H;
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 60); g.addColorStop(0, 'rgba(255,210,140,0.35)'); g.addColorStop(1, 'rgba(255,210,140,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 60, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(240,230,210,0.5)'; ctx.fillRect(cx - 3, cy, 6, 22); ctx.fillStyle = 'rgba(255,220,150,0.9)'; ctx.beginPath(); ctx.ellipse(cx, cy - 4, 3, 6, 0, 0, 7); ctx.fill(); }
  },
};
function drawBg() {
  const b = fieldBounds(worldView);
  const h = tower ? clamp(-camY / tower.tp.height, 0, 1) : 0, theme = tower ? tower.tp.theme : 'kitchen';
  const art = artBg(theme, b); // арт темы из картинок (спека v2.2c); нет картинок — старый фон темы
  if (!art) (BG_DRAW[theme] || BG_DRAW.kitchen)(b, h);
  if ((art || theme !== 'kitchen') && h > 0) { ctx.fillStyle = `rgba(0,0,0,${0.35 * h})`; ctx.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); } // к крыше темнее
  if (b.x0 < 0) { // боковые зоны на десктопе/landscape: затемнены, поле обведено
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(b.x0, b.y0, -b.x0, b.y1 - b.y0); ctx.fillRect(W, b.y0, b.x1 - W, b.y1 - b.y0);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, b.y0); ctx.lineTo(0, b.y1); ctx.moveTo(W, b.y0); ctx.lineTo(W, b.y1); ctx.stroke();
  }
  if (tower) { // отметки этажей у чекпоинтов и крыша
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.font = '600 14px system-ui, sans-serif'; ctx.textAlign = 'left';
    for (const p of tower.platforms) if (p.cp || p.roof) { const y = p.y - camY; if (y > -20 && y < worldView.height + 20) { ctx.fillText(p.roof ? T('roof') : T('floorMark', p.cp), 8, y - 22); ctx.fillRect(0, y - 16, W, 1); } }
    if (b.y1 > worldView.height) { ctx.fillStyle = BAND_BOTTOM[tower.tp.theme] || BAND_BOTTOM.kitchen; ctx.fillRect(0, worldView.height, W, b.y1 - worldView.height); } // высокий экран: полоса продолжается до его низа
  }
}
// По контуру самого предмета читается освещённый верх и тёмный нижний край.
function drawLedgeRim(top, bottom) {
  if (!tower || tower.tp.theme === 'fridge') return;
  const bevel = ctx.createLinearGradient(0, top, 0, bottom);
  bevel.addColorStop(0, '#ffe5c0');
  bevel.addColorStop(.42, 'rgba(235,212,185,.68)');
  bevel.addColorStop(1, 'rgba(38,29,30,.94)');
  ctx.save(); ctx.strokeStyle = bevel; ctx.lineWidth = 2.6; ctx.stroke(); ctx.restore();
}
// Эмалированное блюдо и банкетный фарфор. Верхняя плоскость совпадает с обычной тарелкой.
function drawServingPlate(p, y, cellar) {
  const rx = p.w / 2;
  ctx.save(); ctx.translate(p.x, y + 8);
  const edge = ctx.createLinearGradient(0, -7, 0, 20);
  edge.addColorStop(0, cellar ? '#426566' : '#445777');
  edge.addColorStop(.68, cellar ? '#24494c' : '#25395a');
  edge.addColorStop(1, '#1d252c');
  biomeEllipse(0, 4, rx, 16, edge);
  const glaze = ctx.createLinearGradient(0, -16, 0, 16);
  glaze.addColorStop(0, cellar ? '#f0f4df' : '#fff7dc');
  glaze.addColorStop(.55, cellar ? '#c1d5be' : '#efdfbf');
  glaze.addColorStop(1, cellar ? '#94b4a8' : '#d6c39c');
  biomeEllipse(0, 0, rx - 1, 15, glaze);
  ctx.strokeStyle = cellar ? '#335956' : '#415780';
  ctx.lineWidth = cellar ? 2.5 : 2;
  ctx.beginPath(); ctx.ellipse(0, 0, rx - 3, 13.8, 0, 0, 2*Math.PI); ctx.stroke();
  const well = ctx.createLinearGradient(0, -9, 0, 9);
  well.addColorStop(0, cellar ? '#809b8c' : '#bbaa90');
  well.addColorStop(.46, cellar ? '#bbd0bc' : '#e7d8b9');
  well.addColorStop(1, cellar ? '#dce8ce' : '#f5e9cd');
  biomeEllipse(0, 0, rx * .68, 7.8, well);
  if (!cellar) {
    ctx.strokeStyle = '#7486a2'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(0, 0, rx - 8, 11.3, 0, 0, 2*Math.PI); ctx.stroke();
  }
  ctx.restore();
}
function drawPlatform(p) {
  const y = p.y - camY; if (y < -40 || y > worldView.height + 40) return;
  if (p.type === 'plate') {
    const theme = tower?.tp.theme;
    if (theme === 'cellar' || theme === 'feast') {
      drawServingPlate(p, y, theme === 'cellar');
    } else {
      ctx.fillStyle = '#e9e4da'; ctx.beginPath(); ctx.ellipse(p.x, y + 8, p.w / 2, 16, 0, 0, 7); ctx.fill(); drawLedgeRim(y - 8, y + 24);
      ctx.fillStyle = '#c9c2b4'; ctx.beginPath(); ctx.ellipse(p.x, y + 8, p.w / 2 - 30, 9, 0, 0, 7); ctx.fill();
    }
    if (p.cp) { ctx.fillStyle = '#8ff0a4'; ctx.beginPath(); ctx.arc(p.x + p.w / 2 - 10, y + 2, 5, 0, 7); ctx.fill(); } // метка чекпоинта
  } else if (p.type === 'teaLift' || p.type === 'damper') {
    ctx.save(); ctx.translate(p.x,y); drawLatePlatform(p); ctx.restore();
  } else if (p.type==='dough') {
    const press=Math.min(1,(p.press||0)/.28);
    const w=p.w/2;
    ctx.save(); ctx.translate(p.x,y); ctx.scale(1+.06*press,1-.35*press);
    const dough=ctx.createLinearGradient(0,-8,0,20);
    dough.addColorStop(0,'#fff1d1'); dough.addColorStop(.33,'#efcf9d');
    dough.addColorStop(.78,'#d4a773'); dough.addColorStop(1,'#a77b57');
    ctx.beginPath(); ctx.moveTo(-w,7);
    ctx.bezierCurveTo(-w,-3,-w*.7,-9,-w*.41,-6);
    ctx.bezierCurveTo(-w*.13,-11,w*.03,-7,w*.23,-7);
    ctx.bezierCurveTo(w*.65,-11,w*.98,-3,w,7);
    ctx.bezierCurveTo(w,18,w*.52,21,w*.17,19);
    ctx.bezierCurveTo(-w*.28,23,-w,20,-w,7);
    trapFinish(dough,'#76573f',2);
    for(let i=-1;i<=1;i++) {
      const x=i*w*.50;
      ctx.beginPath(); ctx.moveTo(x-8,12); ctx.quadraticCurveTo(x+1,8,x+5,0);
      ctx.strokeStyle='#c7a078';ctx.lineWidth=2.4;ctx.stroke();
    }
    for(let i=0;i<21;i++) {
      const x=w*((i*47%93)/50-.91),y=(i*7%13)-4;
      biomeEllipse(x,y,1.4+(i%3)*.35,.9,'#f8e6bf');
    }
    ctx.restore();
  } else if (p.type === 'pan') {
    const heat = panHeat(p, tower.tp);
    ctx.fillStyle = '#2a2624'; ctx.beginPath(); ctx.ellipse(p.x, y + 8, p.w / 2, 16, 0, 0, 7); ctx.fill(); drawLedgeRim(y - 8, y + 24);
    ctx.fillStyle = `rgba(255,${(90 - heat * 60) | 0},20,${0.15 + heat * 0.6})`; ctx.beginPath(); ctx.ellipse(p.x, y + 8, p.w / 2 - 14, 9, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#3d3734'; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(p.x + p.w / 2, y + 8); ctx.lineTo(p.x + p.w / 2 + 40, y + 2); ctx.stroke(); // ручка
    if (heat > 0.3) { ctx.fillStyle = `rgba(255,255,255,${(heat - 0.3) * 0.4})`; for (let i = 0; i < 3; i++) { const t = (tGame * 1.5 + i * 0.33) % 1; ctx.beginPath(); ctx.arc(p.x - 20 + i * 20 + Math.sin(t * 6) * 6, y - 10 - t * 40, 6 + t * 6, 0, 7); ctx.fill(); } } // дымок
  } else if (p.type === 'board') { // разделочная доска (нож над её концом рисуется как обычный нож; спека v2.2a §6.5)
    ctx.fillStyle = '#c8955a'; rrect(p.x - p.w / 2, y - 4, p.w, 16, 5); ctx.fill(); drawLedgeRim(y - 4, y + 12); ctx.fillStyle = '#a5723f'; rrect(p.x - p.w / 2, y + 8, p.w, 5, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(90,55,25,0.35)'; ctx.lineWidth = 1.5; for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(p.x - p.w / 2 + 10, y + k * 3); ctx.lineTo(p.x + p.w / 2 - 10, y + k * 3); ctx.stroke(); }
  } else if (p.type === 'gum') { // прилипшая жвачка тонким слоем на доске
    ctx.fillStyle = '#6b5141'; rrect(p.x - p.w / 2, y - 2, p.w, 13, 4); ctx.fill(); drawLedgeRim(y - 2, y + 11);
    ctx.fillStyle = '#ce83a1'; ctx.beginPath();
    ctx.moveTo(p.x - p.w / 2 + 3, y + 2);
    ctx.bezierCurveTo(p.x - p.w * 0.3, y - 10, p.x - p.w * 0.2, y - 2, p.x, y - 5);
    ctx.quadraticCurveTo(p.x + p.w * 0.26, y - 8, p.x + p.w / 2 - 3, y + 2);
    ctx.quadraticCurveTo(p.x + p.w * 0.2, y + 8, p.x, y + 4);
    ctx.closePath(); ctx.fill();
  } else if (p.type === 'toaster') { // тостер с прорезями; рычаг светится сильнее к концу отсчёта (спека v2.2a §6.2)
    const k = clamp((p.toastT || 0) / TOASTER_T, 0, 1), sh = k > 0 ? Math.sin(tGame * 60) * k * 2 : 0;
    ctx.save(); ctx.translate(p.x + sh, y);
    ctx.fillStyle = '#c9ccd2'; rrect(-p.w / 2, -30, p.w, 42, 10); ctx.fill(); drawLedgeRim(-30, 12); ctx.fillStyle = '#9aa0a8'; rrect(-p.w / 2, 4, p.w, 8, 4); ctx.fill();
    ctx.fillStyle = '#3a3a40'; rrect(-p.w / 2 + 14, -28, p.w / 2 - 20, 8, 3); ctx.fill(); rrect(6, -28, p.w / 2 - 20, 8, 3); ctx.fill();
    ctx.fillStyle = `rgba(255,224,138,${0.45 + 0.55 * k})`; ctx.shadowColor = 'rgba(255,224,138,0.9)'; ctx.shadowBlur = 6 + 12 * k; rrect(p.w / 2, -18, 10, 16, 3); ctx.fill(); ctx.shadowBlur = 0;
    ctx.restore();
  } else if (p.type === 'spatula') { // лопатка-батут: стальное полотно с прорезями и деревянная ручка (спека v2.2a §6.4)
    ctx.save(); ctx.translate(p.x, y);
    ctx.fillStyle = '#b9bec6'; rrect(-p.w / 2, -4, p.w - 26, 14, 5); ctx.fill(); drawLedgeRim(-4, 10); ctx.fillStyle = '#2b2f36';
    for (let k = 0, n = Math.max(2, Math.floor((p.w - 40) / 20)); k < n; k++) { rrect(-p.w / 2 + 10 + k * 20, 0, 12, 5, 2); ctx.fill(); }
    ctx.fillStyle = '#8a5a34'; rrect(p.w / 2 - 30, -1, 40, 9, 4); ctx.fill();
    ctx.restore();
  } else if (p.type === 'shelf') { // полка холодильника: бледно-голубое стекло с бликом (спека v2.2a §6.1)
    ctx.fillStyle = 'rgba(190,225,255,0.55)'; rrect(p.x - p.w / 2, y - 4, p.w, 12, 4); ctx.fill(); ctx.strokeStyle = 'rgba(120,180,230,0.9)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.moveTo(p.x - p.w / 2 + 8, y - 1); ctx.lineTo(p.x + p.w / 2 - 20, y - 1); ctx.stroke();
  } else if (p.type === 'cheese') { // ломтик сыра: жёлтый с дырками; крошится — дрожит; пропал — пунктир до возврата
    if (p.gone) { ctx.strokeStyle = 'rgba(246,195,67,0.3)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); rrect(p.x - p.w / 2, y - 4, p.w, 16, 5); ctx.stroke(); ctx.setLineDash([]); return; }
    const sh = p.crumbleT > 0 ? Math.sin(tGame * 60) * 2 : 0;
    ctx.save(); ctx.translate(p.x + sh, y);
    ctx.fillStyle = '#f6c343'; rrect(-p.w / 2, -4, p.w, 16, 5); ctx.fill(); drawLedgeRim(-4, 12);
    ctx.fillStyle = '#dca531'; rrect(-p.w / 2, 7, p.w, 5, 3); ctx.fill(); // корочка снизу
    ctx.fillStyle = '#c98f22'; for (const [hx, hy, hr] of [[-0.3, 3, 4], [0.05, 1, 3], [0.32, 4, 3.5]]) { ctx.beginPath(); ctx.arc(hx * p.w, hy, hr, 0, 7); ctx.fill(); } // дырки
    if (p.crumbleT > 0) { // крошится: трещины и крошки сыплются вниз, чтобы и на стоп-кадре было видно
      const k = 1 - p.crumbleT / CHEESE_T;
      ctx.strokeStyle = '#8a5f14'; ctx.lineWidth = 1.5; ctx.beginPath();
      ctx.moveTo(-p.w * 0.12, -4); ctx.lineTo(-p.w * 0.05, 4); ctx.lineTo(-p.w * 0.1, 12); ctx.moveTo(p.w * 0.2, -4); ctx.lineTo(p.w * 0.14, 5); ctx.stroke();
      ctx.fillStyle = '#f6c343'; ctx.globalAlpha = 1 - 0.6 * k;
      for (let i = 0; i < 6; i++) ctx.fillRect(((i * 0.37 + 0.1) % 1 - 0.5) * p.w * 0.9 - 2, 14 + k * (18 + i * 5), 4, 4);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  } else { // поднос
    ctx.fillStyle = '#b08d5a'; rrect(p.x - p.w / 2, y - 4, p.w, 18, 6); ctx.fill(); drawLedgeRim(y - 4, y + 14);
    ctx.fillStyle = '#8a6a3e'; rrect(p.x - p.w / 2 + 6, y, p.w - 12, 10, 4); ctx.fill();
    ctx.fillStyle = '#3a2f26'; ctx.beginPath(); ctx.arc(p.x - p.w / 2 + 14, y + 18, 5, 0, 7); ctx.arc(p.x + p.w / 2 - 14, y + 18, 5, 0, 7); ctx.fill();
  }
}
function drawHazard(h) {
  if (h.gone) return; const y = h.y - camY; if (y < -320 || y > worldView.height + 320) return;
  if (TRAP_DRAW[h.type]) {
    ctx.save(); ctx.translate(h.x, y); TRAP_DRAW[h.type](h); ctx.restore();
  } else if (h.type === 'knife') {
    const ky = knifeY(h) - camY, wind = h.phase === 'wind';
    ctx.save();
    if (wind) { // замах (вариант A листа design_warn_round1): нож дрожит и вспыхивает красным — сейчас ударит
      ctx.translate(h.x, ky + 40); ctx.rotate(Math.sin(tGame * 45) * 0.07); ctx.translate(-h.x, -(ky + 40));
      ctx.shadowColor = 'rgba(255,60,40,0.95)'; ctx.shadowBlur = 16;
    }
    ctx.fillStyle = '#5a3b22'; rrect(h.x - 7, ky - 40, 14, 40, 4); ctx.fill(); // рукоять
    ctx.fillStyle = wind ? '#ffffff' : '#d8dde3'; ctx.beginPath(); ctx.moveTo(h.x - 8, ky); ctx.lineTo(h.x + 8, ky); ctx.lineTo(h.x + 6, ky + 70); ctx.lineTo(h.x, ky + 84); ctx.lineTo(h.x - 6, ky + 70); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = wind ? '#ff5a36' : 'rgba(255,90,54,0.55)'; ctx.lineWidth = 2; ctx.stroke(); // оранжево-красная кромка: опасно (спека v2.1.1 §8)
    ctx.shadowBlur = 0;
    if (wind) { ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(h.x - 2, ky + 6, 3, 52); } // блик на лезвии
    ctx.restore();
  } else if (h.type === 'blades') {
    ctx.save(); ctx.translate(h.x, y); ctx.rotate(h.ang);
    const halo = ctx.createRadialGradient(0, 0, BLADES_R * 0.4, 0, 0, BLADES_R + 24); // зона задевания — красный ореол (вариант A)
    halo.addColorStop(0, 'rgba(255,90,54,0.35)'); halo.addColorStop(1, 'rgba(255,90,54,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, 0, BLADES_R + 24, 0, 7); ctx.fill();
    ctx.fillStyle = '#c8ccd2'; ctx.strokeStyle = '#ff5a36'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) { ctx.rotate(Math.PI * 2 / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(BLADES_R + 8, -10); ctx.lineTo(BLADES_R + 8, 10); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = '#ff5a36'; ctx.beginPath(); ctx.arc(0, 0, 11, 0, 7); ctx.fill(); // оранжево-красная ступица
    ctx.fillStyle = '#4a4a4a'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.fill();
    ctx.restore();
  }
}
// масло сверху (спека v2.1.1 §7.2): половник повара у верхнего края, столб красного света, горячие капли, шипящие пятна
function drawPours() {
  for (const p of pours) {
    const tilt = p.warnT > 0 ? (1 - clamp(p.warnT / POUR_WARN, 0, 1)) * 0.35 : 0.35; // черпак опрокидывается к столбу за время предупреждения
    if (p.warnT > 0) { // куда польётся — столб мягкого красного света от черпака, гаснет книзу и пульсирует (вариант A)
      const y0 = LADLE_Y + 10, k = 0.75 + 0.25 * Math.sin(tGame * 12) ** 2;
      const beam = ctx.createLinearGradient(0, y0, 0, worldView.height);
      beam.addColorStop(0, `rgba(255,90,54,${0.42 * k})`); beam.addColorStop(0.55, `rgba(255,90,54,${0.14 * k})`); beam.addColorStop(1, 'rgba(255,90,54,0)');
      ctx.fillStyle = beam; ctx.fillRect(p.x - 16, y0, 32, worldView.height - y0);
      const core = ctx.createLinearGradient(0, y0, 0, worldView.height); core.addColorStop(0, `rgba(255,215,170,${0.55 * k})`); core.addColorStop(0.5, 'rgba(255,215,170,0)');
      ctx.fillStyle = core; ctx.fillRect(p.x - 3, y0, 6, worldView.height - y0);
    }
    ctx.save(); ctx.translate(p.x, LADLE_Y); ctx.scale(p.x > W / 2 ? -1 : 1, 1); ctx.rotate(-tilt); // черпак над столбом, ручка к середине экрана и вверх: не залезает на счёт и край
    ctx.strokeStyle = '#8d8d95'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(16, -6); ctx.lineTo(56, -16); ctx.stroke();
    ctx.fillStyle = '#b8bcc4'; ctx.beginPath(); ctx.ellipse(0, 0, 22, 14, 0, 0, Math.PI); ctx.fill(); // чаша
    ctx.fillStyle = '#ff9a2a'; ctx.beginPath(); ctx.ellipse(0, 0, 20, 6, 0, 0, 7); ctx.fill(); // горячее масло в черпаке
    ctx.restore();
  }
  for (const dr of drops) { // горячая капля: оранжевая со свечением и бликом
    const y = dr.y - camY, g = ctx.createRadialGradient(dr.x, y, 2, dr.x, y, 18);
    g.addColorStop(0, 'rgba(255,170,60,0.55)'); g.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(dr.x, y, 18, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff9a2a'; ctx.beginPath(); ctx.moveTo(dr.x, y - 16); ctx.quadraticCurveTo(dr.x + 9, y, dr.x, y + 8); ctx.quadraticCurveTo(dr.x - 9, y, dr.x, y - 16); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,200,0.8)'; ctx.beginPath(); ctx.ellipse(dr.x - 2.5, y - 2, 2, 4, 0.3, 0, 7); ctx.fill();
  }
  for (const s of splats) { // шипящее пятно с пузырьками, гаснет за SPLAT_T
    const x = s.p.x + s.dx, y = s.p.y - camY, a = clamp(s.t / SPLAT_T, 0, 1);
    ctx.fillStyle = `rgba(255,140,40,${0.75 * a})`; ctx.beginPath(); ctx.ellipse(x, y + 2, SPLAT_W / 2, 5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = `rgba(255,230,170,${0.8 * a})`;
    for (let i = 0; i < 3; i++) { const t = (tGame * 3 + i / 3) % 1; ctx.beginPath(); ctx.arc(x - 10 + i * 10, y - t * 12, 2 + t * 2, 0, 7); ctx.fill(); }
  }
}
function drawFly(f) {
  const y = f.y - camY;
  if (f.warnT > 0) { // предупреждение: мигающая стрелка у края, остриём внутрь поля
    if (Math.floor(tGame * 10) % 2) return;
    const x = f.side < 0 ? 18 : W - 18; ctx.fillStyle = '#ff7a6b'; ctx.beginPath();
    ctx.moveTo(x - f.side * 10, y); ctx.lineTo(x + f.side * 8, y - 12); ctx.lineTo(x + f.side * 8, y + 12); ctx.closePath(); ctx.fill(); return;
  }
  ctx.save(); ctx.translate(f.x, y);
  const w = Math.sin(tGame * 60) * 6;
  ctx.fillStyle = 'rgba(200,220,255,0.6)'; ctx.beginPath(); ctx.ellipse(-6, -6 + w, 8, 4, -0.5, 0, 7); ctx.ellipse(6, -6 - w, 8, 4, 0.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#2b2b2b'; ctx.beginPath(); ctx.ellipse(0, 0, 9, 6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#c33'; ctx.beginPath(); ctx.arc(-4, -2, 2, 0, 7); ctx.arc(4, -2, 2, 0, 7); ctx.fill();
  ctx.restore();
}
function drawItem(it) {
  const x = it.x, y = it.y - camY; if (y < -40 || y > worldView.height + 40) return;
  const wob = Math.sin(tGame * 4 + it.seed) * 3;
  ctx.save(); ctx.translate(x, y + wob);
  if (it.kind === 'ketchup') { // ломтик помидора с семенами и хвостиком: не путается с красной каплей опасности (спека v2.1.1 §8)
    ctx.fillStyle = '#d93a2b'; ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.fill();
    ctx.fillStyle = '#f07a5e'; ctx.beginPath(); ctx.arc(0, 0, 11.5, 0, 7); ctx.fill(); // мякоть
    ctx.fillStyle = '#ffd28a'; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; ctx.beginPath(); ctx.ellipse(Math.cos(a) * 6, Math.sin(a) * 6, 3.2, 2, a, 0, 7); ctx.fill(); } // семена в камерах
    ctx.fillStyle = '#d93a2b'; ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, 7); ctx.fill(); // серединка
    ctx.fillStyle = '#4caf50'; ctx.beginPath(); ctx.ellipse(-3, -15, 5, 2.2, -0.5, 0, 7); ctx.ellipse(3, -15, 5, 2.2, 0.5, 0, 7); ctx.fill(); // хвостик
  } else if (it.kind === 'pasta') {
    ctx.strokeStyle = '#f6c343'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = 0; i <= 24; i++) { const t = i / 24; const px = -16 + t * 32, py = Math.sin(t * Math.PI * 4) * 8; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  } else { // кусочек мяса на косточке: раньше овал с полосой читался как хмурое лицо
    ctx.strokeStyle = '#f3e6d0'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(4, 4); ctx.lineTo(18, 13); ctx.stroke(); // косточка
    ctx.fillStyle = '#f3e6d0'; ctx.beginPath(); ctx.arc(20, 10, 4.2, 0, 7); ctx.arc(17, 17, 4.2, 0, 7); ctx.fill(); // головка кости
    ctx.fillStyle = '#b5452b'; ctx.beginPath(); ctx.ellipse(-5, -3, 16, 13, -0.4, 0, 7); ctx.fill(); // мясо
    ctx.fillStyle = '#d9705a'; ctx.beginPath(); ctx.ellipse(-9, -7, 7, 4, -0.4, 0, 7); ctx.fill(); // блик
    ctx.strokeStyle = 'rgba(255,230,210,0.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-5, -3, 9, 0.5, 2.0); ctx.stroke(); // волокна
  }
  ctx.restore();
}
function chunk(x, y, rx, ry) { // кусок фарша (частицы урона)
  const g = ctx.createRadialGradient(x - rx * 0.35, y - ry * 0.4, rx * 0.1, x, y, rx * 1.1);
  g.addColorStop(0, '#e89a6c'); g.addColorStop(0.5, '#c0583a'); g.addColorStop(1, '#833218');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill();
}
// Тефа сама показывает жизни (спека v2.1.1 §3.2): укусы, лицо, мигание последнего куска, заживление; ободка больше нет
function drawPosedSkin(id,x,y,r,pose) {
  if(id==='none')return;
  ctx.save();ctx.globalAlpha=pose.alpha??1;ctx.translate(x,y+r);ctx.rotate(pose.tilt||0);
  ctx.scale(pose.sx??1,pose.sy??1);drawWornSkin(id,0,-r,r);ctx.restore();
}
function drawOutfit(outfit,x,y,r,pose) {
  drawPosedSkin(outfit.head,x,y,r,pose);
  drawPosedSkin(outfit.eyes,x,y,r,pose);
  drawPosedSkin(outfit.mouth,x,y,r,pose);
}
function drawTefaBall() {
  const bz = isBerserk(), r = ball.r * (bz ? 1.6 : 1);
  const x = ball.x, y = ball.y - camY + ball.r - r; // берсерк крупнее от нижней точки: низ Тефы остаётся на платформе
  const st = tower ? platformById(tower.platforms, ball.onPlatform) : null;
  if (st) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(x, st.y - camY + 6, r * 0.9, 8, 0, 0, 7); ctx.fill(); } // тень на платформе
  const pose = { t: tGame, sx: 1 + ball.sq, sy: 1 - ball.sq, tilt: ball.tilt, face: ball.face, mouth: ball.mouth, blink: ball.blink > 0, hot: ball.hot, berserk: bz,
    alpha: run && run.invuln > 0 && Math.floor(tGame * 12) % 2 === 0 ? 0.45 : 1,
    hp: { cur: ball.mass, max: massMax() }, charged: powerReady(), sideLight: tower.tp.theme !== 'fridge',
    castShadow: tower.tp.theme === 'cellar' || tower.tp.theme === 'feast',
    tint: ball.mass === 1 ? 0.5 + 0.5 * Math.sin(tGame * Math.PI * 3) : 0, // последний кусок мигает ≈ 1.5 раза в секунду
    heal: ball.healT > 0 ? 1 - ball.healT / HEAL_T : 0,
    bake: radiusFor(ball.mass) * (bz ? 1.6 : 1) }; // кэш тела печётся под целевой радиус массы, пока ball.r его догоняет
  drawTefa(ctx, x, y, r, pose);
  drawOutfit(save.outfit,x,y,r,pose);
  // The hat stretches with Tefa on takeoff. Keep the charge dots above it.
  const clearance = wornLook('head') === 'none' ? 14 : 27 + Math.max(0, -ball.sq) * r * 2.55;
  const cm = chargesMax(), top = y - r * 1.16 - clearance - (bz ? r * 0.95 : 0);
  for (let i = 0; i < cm; i++) { ctx.fillStyle = i < ball.charges ? (run.parsleyTime > 0 && i === cm-1 ? '#b5ee98' : '#f6c343') : 'rgba(255,255,255,0.2)'; ctx.beginPath(); ctx.arc(x - (cm - 1) * 7 + i * 14, top, 4, 0, 7); ctx.fill(); }
}
// шкала суперсилы сверху слева (спека v2.1.1 §3.3): копится оранжевой, полна — золотая и пульсирует, в берсерке показывает
// остаток его времени, исчерпана — серая; при лимите больше одного справа остаток берсерков
function drawPowerMeter() {
  const x = 40, y = 30, w = 140, h = 10, bz = isBerserk(), spent = powerSpent() && !bz, ready = powerReady();
  // сила золотая, опасность оранжево-красная (спека v2.1.1 §8): значок-молния, а не капля, чтобы шкалу не путали с маслом
  ctx.save(); ctx.translate(22, y + 5);
  ctx.fillStyle = spent ? 'rgba(255,255,255,0.25)' : ready || bz ? '#ffe08a' : '#e8b030';
  ctx.beginPath(); ctx.moveTo(3, -11); ctx.lineTo(-6, 1); ctx.lineTo(-1, 1); ctx.lineTo(-3, 11); ctx.lineTo(6, -2); ctx.lineTo(1, -2); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.15)'; rrect(x, y, w, h, 5); ctx.fill();
  const frac = bz ? power.berserkT / berserkDur() : spent ? 0 : clamp(power.v / POWER_FULL, 0, 1);
  if (frac > 0) {
    ctx.save();
    if (ready) { ctx.shadowColor = 'rgba(255,220,120,0.9)'; ctx.shadowBlur = 8 + 8 * (0.5 + 0.5 * Math.sin(tGame * 8)); }
    ctx.fillStyle = bz ? '#fff0b8' : ready ? '#ffe08a' : '#e8b030'; rrect(x, y, w * frac, h, 5); ctx.fill(); // копится, готова, берсерк тает
    ctx.restore();
  }
  if (berserkLimit() > 1) { ctx.fillStyle = '#fff'; ctx.font = '700 14px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillText('×' + (berserkLimit() - power.used), x + w + 8, y + 10); }
}
// кнопка берсерка (плейтест владельца v2.2a, вместо тапа по Тефе): внизу справа под большим пальцем, только при полной шкале
const BZ_BTN = { x: W - 72, get y() { return worldView.height - 130; }, r: 46 };
function drawBzBtn() {
  const s = 1 + 0.06 * Math.sin(tGame * 6), g = ctx.createRadialGradient(BZ_BTN.x - 12, BZ_BTN.y - 14, 4, BZ_BTN.x, BZ_BTN.y, BZ_BTN.r);
  g.addColorStop(0, '#fff3c4'); g.addColorStop(0.6, '#ffe08a'); g.addColorStop(1, '#e8b030');
  ctx.save(); ctx.translate(BZ_BTN.x, BZ_BTN.y); ctx.scale(s, s); ctx.translate(-BZ_BTN.x, -BZ_BTN.y);
  ctx.shadowColor = 'rgba(255,224,138,0.9)'; ctx.shadowBlur = 18; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(BZ_BTN.x, BZ_BTN.y, BZ_BTN.r, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(90,45,12,0.55)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.translate(BZ_BTN.x, BZ_BTN.y); ctx.scale(2.6, 2.6); ctx.fillStyle = '#5a2d0c'; // та же молния, что у шкалы
  ctx.beginPath(); ctx.moveTo(3, -11); ctx.lineTo(-6, 1); ctx.lineTo(-1, 1); ctx.lineTo(-3, 11); ctx.lineTo(6, -2); ctx.lineTo(1, -2); ctx.closePath(); ctx.fill();
  ctx.restore();
  if (!touchHints) {
    ctx.save(); ctx.translate(BZ_BTN.x, BZ_BTN.y + 48);
    ctx.fillStyle = '#382513'; rrect(-32,-13,64,28,7); ctx.fill();
    ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffedb5'; ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.fillText('Shift',0,7);
    ctx.restore();
  }
}
const PAUSE_BTN = {x:W/2, y:33, radius:22};
function drawPauseControl() {
  ctx.save(); ctx.translate(PAUSE_BTN.x,PAUSE_BTN.y);
  ctx.fillStyle='rgba(42,37,32,.78)'; rrect(-19,-17,38,34,9); ctx.fill();
  ctx.fillStyle='#f0e4d2';
  for (const x of [-7,2]) { rrect(x,-7,5,14,1.5); ctx.fill(); }
  ctx.restore();
}
function drawDesktopNotes() {
  const margin=-fieldBounds(worldView).x0;
  if (margin < 248) return;
  const width=Math.min(margin-38,308), left=-margin/2, right=W+margin/2, tp=tower.tp;
  const top=worldView.height*.45-78;
  ctx.save();
  for (const x of [left,right]) {
    ctx.fillStyle='rgba(41,34,28,.92)';rrect(x-width/2,top,width,152,10);ctx.fill();
    ctx.fillStyle='#bf9f72';ctx.fillRect(x-width/2+20,top+19,35,2);
  }
  ctx.textAlign='left';const x=left-width/2+20, inner=width-40;
  ctx.fillStyle='#f2cf96';ctx.font='600 17px system-ui';ctx.fillText(run.daily?T('daily.title'):T('tower')+' '+tp.N,x,top+47);
  ctx.fillStyle='#fff0d6';ctx.font='bold 29px Georgia,serif';
  ctx.fillText(T('theme.'+tp.theme),x,top+81,inner);
  const hint=T('hint.'+tp.theme);
  ctx.fillStyle='#e1d6c4';ctx.font='16px system-ui';
  // All theme hints fit in two or three lines at the narrowest supported side panel.
  let line='', y=top+105;
  for (const word of hint.split(' ')) {
    const next=line ? line+' '+word : word;
    if (line && (ctx.measureText(next)?.width ?? 0)>inner) {
      ctx.fillText(line,x,y,inner); line=word; y+=19;
    } else line=next;
  }
  ctx.fillText(line,x,y,inner);
  const rx=right-width/2+20;
  ctx.fillStyle='#f2cf96';ctx.font='600 17px system-ui';
  if (run.daily) {
    ctx.fillText(T('daily.best'),rx,top+47,inner);
    shopText(dailyTime(save.daily[run.daily.day]),rx,top+90,inner,32,'#fff0d6',850,'left');
    shopText(T('daily.equal'),rx,top+125,inner,16,'#e1d6c4',600,'left');
  } else {
    ctx.fillText(tp.exam?T('exam.title',tp.N):T('rating')+' S',rx,top+47,inner);
    drawRankProgress(rx,top+77,inner);
  }
  ctx.restore();
}
function drawRankProgress(x, firstY, width) {
  const rows=[[T('chk.time'),fmtTime(run.time,tower.tp.exam)+' / '+fmtTime(tower.tp.par)],
    [T('chk.food'),run.foodEaten+' / '+foodTarget(run)],
    [T('chk.noDeath'),run.deaths===0?'✓':'×']];
  for (let i=0;i<rows.length;i++) {
    const y=firstY+26*i;
    ctx.textAlign='left';ctx.fillStyle='#e1d6c4';ctx.font='16px system-ui';ctx.fillText(rows[i][0],x,y,width*.49);
    ctx.textAlign='right';ctx.fillStyle='#fff0d6';ctx.font='bold 19px system-ui';ctx.fillText(rows[i][1],x+width,y,width*.49);
  }
}
function drawHUD() { // жизни показывает сама Тефа; здесь шкала силы, кнопка берсерка, монеты, номер башни и прогресс
  drawDesktopNotes(); drawPowerMeter(); drawPickupStatus(); drawPauseControl(); if (powerReady()) drawBzBtn();
  ctx.textAlign='right';
  if (run.daily) {
    shopBox(W-170,12,158,62,14,'rgba(39,23,19,.89)');
    shopText(dailyTime(dailyElapsed()),W-91,41,147,26,'#ffde82',850);
    shopText(T('daily.title'),W-91,63,143,15,'#fff0d6');
  } else if (tower.tp.exam) {
    const needed=foodTarget(run), met=run.foodEaten>=needed;
    ctx.fillStyle='rgba(36,24,17,.83)';rrect(W-193,12,181,62,13);ctx.fill();
    ctx.fillStyle=met?'#aaf4b4':'#ffe08a';ctx.font='800 19px system-ui';
    ctx.fillText((met?'✓ ':'')+T('chk.food')+' '+run.foodEaten+' / '+needed,W-24,38,157);
    ctx.fillStyle='#f6ead6';ctx.font='600 15px system-ui';
    const line=run.replay?T('replay.title')+' · '+tower.tp.N:T('tower')+' '+tower.tp.N+'   ● '+run.runCoins;
    ctx.fillText(line,W-24,61,157);
  } else {
    ctx.font='700 22px system-ui';ctx.fillStyle='#ffe08a';ctx.fillText('● '+run.runCoins,W-16,40);
    ctx.fillStyle='rgba(255,255,255,0.7)';ctx.font='600 15px system-ui';ctx.fillText(T('tower')+' '+tower.tp.N,W-16,64);
  }
  const x = W - 14, y0 = 110, y1 = worldView.height - 110; // прогресс башни с отметками чекпоинтов
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; rrect(x - 3, y0, 6, y1 - y0, 3); ctx.fill();
  const ph = (y1 - y0) * run.progress; if (ph > 0) { ctx.fillStyle = '#8ff0a4'; rrect(x - 3, y1 - ph, 6, ph, 3); ctx.fill(); }
  ctx.fillStyle = '#fff'; for (const p of tower.platforms) if (p.cp) ctx.fillRect(x - 6, y1 - (y1 - y0) * (-p.y / tower.tp.height), 12, 2);
  ctx.textAlign = 'center';
  if (run.bannerT > 0) { // плашка «Башня N · Тема» при старте башни, гаснет последние 0.5 с
    ctx.globalAlpha = clamp(run.bannerT / 0.5, 0, 1); ctx.font = '900 30px system-ui, sans-serif';
    ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(20,12,8,0.7)'; ctx.fillStyle = '#fff';
    const s = run.daily ? T('theme.'+tower.tp.theme) : T('tower') + ' ' + tower.tp.N + ' · ' + T('theme.' + tower.tp.theme);
    ctx.strokeText(s, W / 2, worldView.height * 0.3); ctx.fillText(s, W / 2, worldView.height * 0.3);
    if (run.daily && !run.dailyStarted) {
      ctx.font='700 18px system-ui';ctx.fillStyle='#ffe08a';
      ctx.strokeText(T('daily.jump'),W/2,worldView.height*.3+30,W-36);
      ctx.fillText(T('daily.jump'),W/2,worldView.height*.3+30,W-36);
    } else if (tower.tp.mods.length || tower.tp.exam) {
      ctx.font = '700 17px system-ui'; ctx.fillStyle = '#ffe08a';
      const mods = [tower.tp.exam && T(run.replay?'replay.title':'exam'), modifiersText(tower.tp)].filter(Boolean).join(' · ');
      ctx.strokeText(mods, W / 2, worldView.height * .3 + 30, W - 28); ctx.fillText(mods, W / 2, worldView.height * .3 + 30, W - 28);
    }
    ctx.globalAlpha = 1;
  }
}
// нижний цвет полосы темы: им же заливается экран под полем на высоких телефонах (drawBg)
const BAND_BOTTOM = { tea:'#503118', smokehouse:'#392d30', bakery: 'rgba(102,72,49,0.97)', fridge: 'rgba(160,200,235,0.95)', oven: 'rgba(40,14,8,0.97)', cellar: 'rgba(21,26,20,0.97)', feast: 'rgba(0,0,0,0.98)', kitchen: 'rgba(8,6,5,0.97)' };
// нижняя смертельная полоса темы (спека v2.2a §4): едет с камерой, верхний край колышется; поверх мира, под надписями и HUD.
// Низ уходит за край поля: тряска камеры не открывает щель над заливкой из drawBg
function drawBand() {
  const theme = tower ? tower.tp.theme : 'kitchen', y0 = worldView.height - BAND_H, wave = x => Math.sin(x * 0.045 + tGame * 3) * 3, low = worldView.height + 40;
  const edge = () => { ctx.beginPath(); ctx.moveTo(-40, low); ctx.lineTo(-40, y0 + wave(-40)); for (let x = -40; x <= W + 40; x += 8) ctx.lineTo(x, y0 + wave(x)); ctx.lineTo(W + 40, low); ctx.closePath(); };
  const g = ctx.createLinearGradient(0, y0 - 14, 0, worldView.height), bottom = BAND_BOTTOM[theme] || BAND_BOTTOM.kitchen;
  if (theme === 'fridge') { // иней с сосульками
    g.addColorStop(0, 'rgba(210,235,255,0.55)'); g.addColorStop(1, bottom); edge(); ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = 'rgba(235,248,255,0.85)'; for (let x = 6; x < W; x += 18) { ctx.beginPath(); ctx.moveTo(x - 6, y0 + wave(x) + 2); ctx.lineTo(x, y0 - 10 + wave(x)); ctx.lineTo(x + 6, y0 + wave(x) + 2); ctx.fill(); }
  } else if (theme === 'tea' || theme === 'smokehouse') {
    g.addColorStop(0,theme === 'tea' ? '#d69d42' : '#b6a39b'); g.addColorStop(1,bottom);
    edge(); ctx.fillStyle=g; ctx.fill();
    for (let i=0;i<15;i++) {
      const x=(i*53+tGame*(theme==='tea'?8:15))%(W+20)-10;
      const y=y0+wave(x)+Math.sin(i+tGame)*3;
      biomeEllipse(x,y,theme==='tea'?6:12,theme==='tea'?1.7:4,theme==='tea'?'#ffe4a5':'#b6a39b');
    }
  } else if (theme === 'bakery') {
    g.addColorStop(0, 'rgba(237,213,174,.82)'); g.addColorStop(1, bottom);
    edge(); ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = 'rgba(255,236,196,.6)';
    for (let i = 0; i < 35; i++) {
      const x = (i * 71 + Math.sin(tGame + i) * 3) % W;
      const lift = (tGame * 8 + i * 11) % 17;
      ctx.fillRect(x, y0 + wave(x) + 4 - lift, i % 3 + 1, 1.4);
    }
  } else if (theme === 'oven') { // тлеющие угли, приглушённые — не цвет опасности
    g.addColorStop(0, 'rgba(90,36,20,0.6)'); g.addColorStop(1, bottom); edge(); ctx.fillStyle = g; ctx.fill();
    for (let x = 12; x < W; x += 26) { ctx.fillStyle = `rgba(200,${90 + (x % 50)},50,${0.4 + 0.2 * Math.sin(tGame * 4 + x)})`; ctx.beginPath(); ctx.arc(x, y0 + 12 + (x % 11), 2.5, 0, 7); ctx.fill(); }
  } else if (theme === 'cellar') { // край тёмного провала под стеллажом
    g.addColorStop(0, 'rgba(90,86,58,0.6)'); g.addColorStop(1, bottom);
    ctx.fillStyle = g; ctx.fillRect(-40, y0, W + 80, low - y0);
    ctx.fillStyle = '#766746'; ctx.fillRect(-40, y0, W + 80, 3);
  } else if (theme === 'feast') { // тёмная щель под подолом скатерти
    g.addColorStop(0, 'rgba(6,5,5,0.6)'); g.addColorStop(1, bottom); edge(); ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = 'rgba(30,58,42,0.95)'; ctx.beginPath(); ctx.moveTo(-40, y0 - 6); for (let x = -40; x <= W + 40; x += 24) ctx.arc(x + 12, y0 - 6, 12, Math.PI, 0, true); ctx.lineTo(W + 40, y0 - 14); ctx.lineTo(-40, y0 - 14); ctx.closePath(); ctx.fill();
  } else { // кухня: тёмный дым
    g.addColorStop(0, 'rgba(12,9,8,0.55)'); g.addColorStop(1, bottom); edge(); ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = 'rgba(40,34,32,0.55)'; for (let x = 10; x < W; x += 34) { ctx.beginPath(); ctx.arc(x, y0 + 2 + wave(x), 12 + (x % 3) * 3, 0, 7); ctx.fill(); }
  }
}
function drawParticles(behind) {
  for (const p of particles) {
    if (!!p.behind !== behind) continue;
    ctx.globalAlpha = clamp(p.t / p.life, 0, 1);
    if (p.meat) { ctx.save(); ctx.translate(p.x, p.y - camY); ctx.rotate(p.rot); chunk(0, 0, p.size, p.size * 0.78); ctx.restore(); }
    else { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y - camY, p.size, 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}
function drawFloatingText(behind) {
  for (const t of texts) {
    if (!!t.behind !== behind) continue;
    const k = t.t; ctx.globalAlpha = 1 - k * k; ctx.fillStyle = t.color; ctx.textAlign = 'center';
    ctx.font = `900 ${t.big ? 30 : 22}px system-ui, sans-serif`;
    ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(30,14,8,0.6)'; // тёмная обводка: читается и поверх Тефы
    ctx.strokeText(t.str, t.x, t.y - camY - k * TEXT_RISE); ctx.fillText(t.str, t.x, t.y - camY - k * TEXT_RISE);
  }
  ctx.globalAlpha = 1;
}
function drawWorld() { // всё внутри поля; вызывающий ставит clip и shake
  if (!tower) return;
  if (tower.tp.theme === 'smokehouse')
    for (const h of tower.hazards) if (h.type === 'smoke') drawDamperLink(h);
  for (const p of tower.platforms) drawPlatform(p);
  for (const it of tower.items) if (!it.dead) drawItem(it);
  const dark = tower.tp.effects.dark;
  if (dark) drawCellarLight();
  for (const p of tower.platforms) drawBiomeSurface(p);
  ctx.save();
  if (dark) { ctx.shadowColor = '#e5b079'; ctx.shadowBlur = 7; }
  for (const h of tower.hazards) drawHazard(h);
  for (const p of tower.pickups) drawPickup(p);
  for (const f of flies) drawFly(f);
  drawPours(); ctx.restore();
  drawParticles(true);
  drawFloatingText(true);
  if (state==='play')drawOutfitFx();
  if (ball.alive || state === 'title' || state === 'finish') drawTefaBall();
  if (ball.alive && ball.tape) {
    ctx.save(); ctx.font = 'bold 17px system-ui'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    const label = T('tape.release'), x = clamp(ball.x,92,W-92), y = ball.y-camY+ball.r+25;
    ctx.lineWidth = 4; ctx.strokeStyle = '#392b28'; ctx.strokeText(label,x,y);
    ctx.fillStyle = '#ffe69e'; ctx.fillText(label,x,y); ctx.restore();
  }
  drawParticles(false);
  drawBand();
  drawFloatingText(false);
}
expose({ BZ_BTN, BAND_BOTTOM, drawBg, drawBand, drawWorld, drawHUD, drawPowerMeter, drawPlatform, drawHazard, drawFly, drawPours, drawItem });
