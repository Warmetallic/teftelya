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
  const b=d.ball, charges=d.chargesMax();
  const frames=n=>{for(let i=0;i<n;i++) g.step();};
  const finger=(event,x,id=1)=>g.touch(event,x,760,id);
  const stayOnPlate=(label,input)=>{
    const {x,y,onPlatform}=b;
    assert.notStrictEqual(onPlatform,null);
    input?.();
    frames(8);
    assert.deepStrictEqual([b.x,b.y,b.vx,b.onPlatform,b.charges],[x,y,0,onPlatform,charges],label);
  };

  for (const key of ['KeyA','KeyD','ArrowLeft','ArrowRight']) {
    stayOnPlate(key+' не сдвигает Тефу и не даёт разбега',()=>g.key(key));
    g.keyUp(key);
  }

  // Начинаем смещение на спуске и держим клавишу до и после посадки.
  const floor=b.y+b.r, startPlate=b.onPlatform;
  g.key('Space');
  for(let i=0;i<100 && (b.vy<0 || floor-b.y-b.r>50);i++) g.step();
  g.key('KeyD'); g.step();
  assert.ok(b.onPlatform===null && b.vx>0, 'в полёте направление действует');
  for(let i=0;i<20 && b.onPlatform===null;i++) g.step();
  assert.strictEqual(b.onPlatform,startPlate);
  stayOnPlate('удержание направления после посадки не продолжает движение');
  g.keyUp('KeyD'); g.keyUp('Space');
  d.restartTower();

  finger('pointerdown',185);
  assert.ok(b.onPlatform===null && b.vy<0 && b.charges===charges-1, 'касание у нижнего края сразу запускает прыжок');
  const heldSpeed=b.vy, startX=b.x;
  finger('pointermove',215); frames(8);
  assert.ok(b.x>startX && b.vx>0);
  finger('pointerdown',95,2); finger('pointerup',95,2);
  finger('pointermove',155); frames(16);
  assert.ok(b.vx<0 && b.charges===charges-1, 'разворот в воздухе одним пальцем сохраняет заряд');
  finger('pointerup',155); frames(10);
  assert.equal(b.vx,0, 'после отпускания боковое движение затухает');
  finger('pointerdown',70); finger('pointerup',70);
  assert.equal(b.charges,charges-2);
  assert.ok(b.vy>heldSpeed && b.vy<0, 'короткий прыжок ниже удержанного');

  for (const end of ['pointercancel','lostpointercapture']) {
    d.restartTower();
    finger('pointerdown',150); finger('pointermove',180); frames(4);
    finger(end,180); finger('pointermove',120); frames(8);
    assert.deepEqual([b.vx,b.charges],[0,charges-1]);
  }
  d.restartTower();
  finger('pointerdown',185); finger('pointermove',215);
  g.hide(); g.show(); finger('pointerup',215); g.tap(240,320);
  const x=b.x; frames(3); assert.deepEqual([b.x,b.charges],[x,charges-1]);

  // Попадаем на настоящую соседнюю тарелку по положению самой Тефы.
  for (const controls of ['touch','keyboard']) {
    d.restartTower();
    const plate=d.platforms.find(p=>p.id===d.tower.path[1]);
    const needsBoost=b.y+b.r-plate.y >= 2*d.ROW_H;
    const dir=Math.sign(plate.x-b.x), key=dir<0?'ArrowLeft':'ArrowRight';
    if (controls==='touch') {
      finger('pointerdown',185); finger('pointermove',185+dir*30);
    } else {
      const start=b.x;
      stayOnPlate('направление можно зажать заранее',()=>g.key(key));
      g.key('Space'); g.step();
      assert.ok(dir*(b.x-start)>0 && b.onPlatform===null && b.charges===charges-1, 'зажатая клавиша действует с первого кадра полёта');
    }
    let braking=false, boosted=false;
    for(let i=0;i<110 && b.onPlatform!==plate.id;i++) {
      if (!braking && dir*(plate.x-b.x)<22) {
        if (controls==='touch') finger('pointermove',185); else g.keyUp(key);
        braking=true;
      }
      if (needsBoost && !boosted && b.vy>-160) {
        if (controls==='touch') {
          finger('pointerup',185); finger('pointerdown',185);
          if (!braking) finger('pointermove',185+dir*30);
        } else { g.keyUp('Space'); g.key('Space'); }
        boosted=true;
      }
      g.step();
    }
    assert.equal(b.onPlatform,plate.id,controls+' lands on the chosen plate');
    assert.equal(b.charges,charges);
    frames(3); assert.equal(b.onPlatform,plate.id, 'посадка не запускает прыжок сама');
    if (controls==='touch') {
      stayOnPlate('сдвиг пальца без отрыва после посадки не вызывает ходьбу',()=>finger('pointermove',215));
      finger('pointerup',215);
    } else g.keyUp('Space');
  }
  // Максимальный разрыв генератора преодолевается и при 30 кадрах в секунду.
  d.restartTower();
  const floorY=b.y+b.r;
  finger('pointerdown',185);
  for(let i=0;i<30 && b.vy<-60;i++) d.update(.033);
  finger('pointerup',185); finger('pointerdown',185);
  while (b.vy<0) d.update(.033);
  assert.ok(floorY-b.y-b.r>d.PATH_MAX_ROWS*d.ROW_H, 'двух прыжков хватает на четыре ряда');
  assert.equal(b.charges,charges-2);
  console.log('test_jump ok');
})().catch(e => { console.error(e); process.exit(1); });
