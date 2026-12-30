// Сопоставимый стартовый баланс: новый профиль, без покупок и удвоений, все опасности включены.
const assert = require('node:assert/strict');
const makeEnv = require('./_env');
const { climbLive, liveLanding, nextOnPath } = require('./bot');
const touch = process.argv.includes('--touch');

const seeds = [0, 1, 2, 3, 4, 5, 7, 11, 15, 23, 42, 64, 78, 99, 117, 128, 256, 404, 777, 1023];
const noop = () => {};
const ctx = new Proxy({}, { get: (_, key) => /Gradient$/.test(key) ? () => ({addColorStop: noop}) : noop });

// Играем большим пальцем у нижнего края. Решение бота — какую платформу выбрать.
// Движение, торможение и повторный прыжок проходят через обычные события касания.
function climbByTouch(game, d, {waitFrames=0,skipMenus=false,keyboard=false}={}) {
  const b = d.ball, v = d.view;
  const w = d.worldView;
  const origin = w.offX + 185*w.scale, y = w.offY + (w.height-70)*w.scale;
  let down = false, target, retries = 0, resting = null, wait = 0, arrow = null;
  function steer(offset) {
    if (!keyboard) {
      game.touch('pointermove',origin+Math.max(-30,Math.min(30,offset)),y);
      return;
    }
    const key=Math.abs(offset)<=3 ? null : offset<0 ? 'ArrowLeft':'ArrowRight';
    if (key===arrow) return;
    if (arrow) game.keyUp(arrow);
    if (key) game.key(key);
    arrow=key;
  }
  function lift() {
    if (down && keyboard) { steer(0); game.keyUp('Space'); }
    else if (down) game.touch('pointerup', origin, y);
    down = false;
  }
  function jump() {
    lift();
    if (keyboard) game.key('Space'); else game.touch('pointerdown', origin, y);
    down = true;
  }
  for (let frame=0; frame<30000 && d.state!=='finish'; frame++) {
    if (d.state==='dead') {
      lift();
      if (retries>=12) break;
      retries++;
      if (skipMenus) {
        if (d.run.cp) d.restartFromCp(); else d.restartTower();
        target=null; resting=null;
        continue;
      }
      for(let i=0;i<42;i++) game.step();
      const retry=d.buttons.find(p=>p.id===(d.run.cp?'cp':'restart'));
      assert.ok(retry);
      const x=v.offX+retry.x*v.scale, ry=v.offY+retry.y*v.scale;
      game.touch('pointerdown',x,ry); game.touch('pointerup',x,ry);
      target=null; resting=null;
      continue;
    }
    const grounded=b.onPlatform!==null;
    if (grounded && resting!==b.onPlatform) {
      resting=b.onPlatform;
      wait=typeof waitFrames==='function'?waitFrames(retries):waitFrames;
      if (wait) lift();
    }
    if (!grounded) resting=null;
    if (grounded && wait>0) { wait--; d.update(1/60); continue; }
    if (grounded) target=(retries%2===0 && nextOnPath(d)) || liveLanding(d,retries);
    else if (!target || target.gone || target.y>d.camY+w.height-d.BAND_H)
      target=liveLanding(d,retries);
    if (d.powerReady() && b.mass<d.massMax()) {
      lift();
      const x=w.offX+d.BZ_BTN.x*w.scale, ry=w.offY+d.BZ_BTN.y*w.scale;
      if (keyboard) { game.key('ShiftLeft'); game.keyUp('ShiftLeft'); }
      else { game.touch('pointerdown',x,ry); game.touch('pointerup',x,ry); }
    }
    if (!grounded && b.charges && b.vy>=-40 && b.vy<=0 && target && target.y-b.y-b.r>d.ROW_H)
      target=liveLanding(d,retries) || target;
    const needsBoost=target && b.vy>=-40 && b.y+b.r>target.y-6;
    if (grounded || b.tape || ((needsBoost || !down) && b.charges>0)) jump();
    if (target && down) {
      // Закладываем тормозной путь, чтобы на узкой тарелке успеть остановиться.
      const offset=target.x-b.x-b.vx*Math.abs(b.vx)/(2*3400);
      steer(offset);
    }
    d.update(1/60);
  }
  lift();
  return {state:d.state, retries};
}

async function play(seed) {
  const game = makeEnv(ctx, {worldSeed: seed, width: 390, height: touch ? 548 : 844});
  const d = game.dbg();
  await game.boot();
  const results = [];
  const random = Math.random;
  Math.random = d.mulberry32(seed + 1);
  try {
    for (let n = 1; n <= 5; n++) {
      game.step();
      const action = n === 1 ? 'play' : 'next';
      const b = d.buttons.find(button => button.id === action);
      assert.ok(b, 'Не появилась кнопка ' + action);
      const x = d.view.offX + b.x*d.view.scale, y = d.view.offY + b.y*d.view.scale;
      if (touch) { game.touch('pointerdown',x,y); game.touch('pointerup',x,y); }
      else game.tap(x,y);
      assert.equal(d.tower.tp.N, n);
      const outcome = touch ? climbByTouch(game,d) : climbLive(d);
      assert.equal(outcome.state, 'finish', 'Мир ' + seed + ', башня ' + n);
      results.push({coins: d.run.runCoins, wallet: d.coins(), rank: d.run.rating.letter, retries: outcome.retries});
      for (let frame = 0; frame < 40; frame++) game.step();
    }
  } finally { Math.random = random; }
  return results;
}

module.exports = { seeds, climbByTouch };
if (require.main === module) (async () => {
  const worlds = [];
  for (const seed of seeds) worlds.push(await play(seed));
  const range = values => Math.min(...values) + '–' + Math.max(...values);
  console.table(worlds[0].map((_, i) => {
    const runs = worlds.map(world => world[i]);
    return {башня: i+1, миров: runs.length, награда: range(runs.map(r=>r.coins)),
      баланс: range(runs.map(r=>r.wallet)), S: runs.filter(r=>r.rank==='S').length,
      повторов: runs.reduce((total,r)=>total+r.retries,0)};
  }));
})().catch(error => { console.error(error); process.exitCode = 1; });
