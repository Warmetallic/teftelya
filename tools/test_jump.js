// node tools/test_jump.js — прыжок в точку: вершина низа Тефы на AIM_MARGIN выше точки тапа, а на спуске низ пересекает уровень тапа ровно над tx
const assert = require('assert');
const noop = () => {};
const ctx = new Proxy({}, { get: (t, k) => /Gradient$/.test(k) ? () => ({ addColorStop: noop }) : noop, set: () => true });
(async () => {
  const g = require('./_env')(ctx); const d = g.dbg();
  const { aimJump, GRAV, JUMP_MIN_H, JUMP_MAX_H, VX_MAX, AIM_MARGIN } = d;
  // интегрируем полёт до момента, когда низ на спуске снова на уровне ty
  const fly = (bx, by, r, tx, ty) => {
    const a = aimJump(bx, by, r, tx, ty); let x = bx, y = by, vx = a.vx, vy = a.vy, minB = Infinity;
    for (let i = 0; i < 3000; i++) { vy += GRAV * 0.0005; x += vx * 0.0005; y += vy * 0.0005; minB = Math.min(minB, y + r); if (vy > 0 && y + r >= ty) break; }
    return { a, minB, x, y };
  };
  const r = 34;
  let f = fly(240, -100, r, 300, -260);
  assert.ok(Math.abs(f.minB - (-260 - AIM_MARGIN)) < 3, 'вершина низа на AIM_MARGIN выше точки тапа: ' + f.minB);
  assert.ok(Math.abs(f.x - 300) < 4, 'на уровне тапа — над точкой тапа: ' + f.x);
  f = fly(240, -100, r, 120, -200); assert.ok(Math.abs(f.x - 120) < 4, 'влево тоже: ' + f.x);
  // цель на том же уровне и ниже: спуск считается от реальной высоты цели, приземление над точкой тапа
  f = fly(100, -r, r, 400, 0); assert.ok(Math.abs(f.x - 400) < 4, 'тот же уровень: ' + f.x);
  f = fly(100, -r, r, 300, 60); assert.ok(Math.abs(f.x - 300) < 4, 'цель ниже: ' + f.x);
  // зажимы высоты
  assert.strictEqual(aimJump(240, 0, r, 240, 40).dy, JUMP_MIN_H, 'тап ниже — минимальный прыжок');
  assert.strictEqual(aimJump(240, 0, r, 240, -900).dy, JUMP_MAX_H, 'слишком высоко — максимальный');
  // зажим горизонтали
  assert.strictEqual(aimJump(0, 0, r, 480, -150).vx, VX_MAX); assert.strictEqual(aimJump(480, 0, r, 0, -150).vx, -VX_MAX);
  // достижимость ряда: |Δx| = 180 при подъёме на ряд (120) не упирается в VX_MAX
  const a = aimJump(100, -100 - r, r, 280, -220); assert.ok(Math.abs(a.vx) < VX_MAX, 'сдвиг 180 на ряд без зажима: ' + a.vx);
  f = fly(100, -100 - r, r, 280, -220); assert.ok(Math.abs(f.x - 280) < 4, 'ряд выше достижим: ' + f.x);
  // новые поля тела
  assert.strictEqual(d.ball.charges, 3); assert.strictEqual(d.ball.onPlatform, null); assert.strictEqual(d.ball.sq, 0);
  await g.boot();
  const play=d.buttons.find(b=>b.id==='play'); g.tap(play.x,play.y);
  const charges=d.ball.charges;
  for (const end of ['pointercancel','lostpointercapture']) {
    g.touch('pointerdown',260,760); g.touch('pointermove',300,735); g.touch(end,300,735);
    g.touch('pointerup',300,735); assert.equal(d.ball.charges,charges);
  }
  g.touch('pointerdown',260,760); g.touch('pointermove',300,735);
  g.touch('pointerup',260,760); assert.equal(d.ball.charges,charges,'возврат к началу отменяет жест');
  g.touch('pointerdown',260,760); g.touch('pointermove',300,735);
  g.hide(); g.show(); g.touch('pointerup',300,735); g.tap(240,320);
  assert.equal(d.ball.charges,charges,'пауза отменяет прицел');
  g.touch('pointerdown',260,760); g.touch('pointermove',300,735);
  g.touch('pointerup',100,700,2); assert.equal(d.ball.charges,charges,'второй палец не запускает прыжок');
  const expected=d.aimJump(d.ball.x,d.ball.y,d.ball.r,d.ball.x+160,d.ball.y+d.ball.r-195);
  g.touch('pointerup',300,735);
  assert.deepEqual([d.ball.vx,d.ball.vy,d.ball.charges],[expected.vx,expected.vy,charges-1]);
  g.touch('pointerdown',110,760); g.touch('pointerup',85,750);
  assert.ok(d.ball.vx<0 && d.ball.charges===charges-2,'смена направления в воздухе левой рукой');
  d.restartTower();
  const plate=d.platforms.find(p=>p.id===d.tower.path[1]);
  const direction=plate.x<d.ball.x?'ArrowLeft':'ArrowRight';
  const aimFrames=Math.round((Math.abs(plate.x-d.ball.x)-10)/(350*.016));
  g.key(direction);
  for(let i=0;i<aimFrames;i++) g.step();
  g.keyUp(direction);
  const riseDelta=d.ball.y+d.ball.r-plate.y-120;
  for(let i=0;i<Math.round(Math.abs(riseDelta)/10);i++) {
    const height=riseDelta>0?'ArrowUp':'ArrowDown'; g.key(height); g.keyUp(height);
  }
  assert.equal(d.ball.charges,d.chargesMax());
  g.key('Space');
  for(let i=0;i<80 && d.ball.onPlatform!==plate.id;i++) g.step();
  assert.equal(d.ball.onPlatform,plate.id,'клавиатурой можно прицелиться и попасть на выбранную тарелку');
  console.log('test_jump ok');
})().catch(e => { console.error(e); process.exit(1); });
