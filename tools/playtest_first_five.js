// Сопоставимый стартовый баланс: новый профиль, без покупок и удвоений, все опасности включены.
const assert = require('node:assert/strict');
const makeEnv = require('./_env');
const { climbLive } = require('./bot');

const seeds = [0, 1, 2, 3, 4, 5, 7, 11, 15, 23, 42, 64, 78, 99, 117, 128, 256, 404, 777, 1023];
const noop = () => {};
const ctx = new Proxy({}, { get: (_, key) => /Gradient$/.test(key) ? () => ({addColorStop: noop}) : noop });

async function play(seed) {
  const game = makeEnv(ctx, {worldSeed: seed, width: 390, height: 844});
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
      game.tap(d.view.offX + b.x * d.view.scale, d.view.offY + b.y * d.view.scale);
      assert.equal(d.tower.tp.N, n);
      const outcome = climbLive(d);
      assert.equal(outcome.state, 'finish', 'Мир ' + seed + ', башня ' + n);
      results.push({coins: d.run.runCoins, wallet: d.coins(), rank: d.run.rating.letter, retries: outcome.retries});
      for (let frame = 0; frame < 40; frame++) game.step();
    }
  } finally { Math.random = random; }
  return results;
}

(async () => {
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
