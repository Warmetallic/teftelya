'use strict';
// The banner must leave time for a complete warning, without conferring immunity in flight.
const assert = require('node:assert/strict');
const makeEnv = require('./_env');
const noop = () => {};
const ctx = new Proxy({}, {get:(_,key)=>/Gradient$/.test(key) ? ()=>({addColorStop:noop}) : noop});
(async () => {
  const game = makeEnv(ctx,{width:390,height:548,touch:true});
  await game.boot();
  const d=game.dbg(), original=Math.random;
  function start(n,seed=42,cp=0) {
    d.save.worldSeed=seed;
    Math.random=d.mulberry32((n*3109)^seed);
    d.startTower(n,cp);
    d.state='play';
  }
  try {
    for(const n of [11,14,21,28,30]) for(const seed of [0,42,128]) for(const fps of [30,60,120]) {
      start(n,seed);
      const dt=Math.min(.033,1/fps);
      const trap = d.hazards.find(h=>h.host===d.platforms[0].id && ['roller','splash'].includes(h.type));
      if(n===11 || n===14) assert.equal(trap.type,n===11?'roller':'splash');
      const info='tower '+n+', seed '+seed+', '+fps+' fps';
      for (let frame=1; frame*dt<=3; frame++) {
        d.update(dt);
        assert.equal(d.ball.mass,d.massMax(),info);
        assert.equal(d.ball.onPlatform,d.platforms[0].id,info);
        if (d.run.bannerT>0) {
          if (trap) assert.equal(trap.phase,'idle',info);
          assert.equal(d.ball.hot,0,info);
        }
      }
      assert.equal(d.run.invuln,0,info);
      if (trap || d.tower.tp.effects.heat) {
        for (let frame=0; frame*dt<1.2 && d.ball.mass===d.massMax(); frame++) d.update(dt);
        assert.ok(d.ball.mass<d.massMax(),'start must still become hazardous: '+info);
      }
    }
    // A quick jump off the plate ends the delay, even on a return to the same plate.
    for(const n of [11,14,28]) {
      start(n);
      const p=d.platforms[0];
      assert.ok(d.jumpTo(p.x,p.y-40));
      for(let f=0;f<80 && d.ball.onPlatform===null;f++) d.update(1/60);
      assert.equal(d.ball.onPlatform,p.id);
      d.update(1/60);
      assert.ok(d.run.bannerT>0);
      if(n===28) assert.ok(p.hotT>0);
      else assert.equal(d.hazards.find(h=>h.type===(n===11?'roller':'splash')).phase,'warn');
      d.restartTower();
      d.update(1/60);
      assert.equal(d.ball.hot,0);
    }
    start(28,42,1);
    d.update(1/60);
    assert.ok(d.ball.hot>0,'checkpoint uses ordinary heat rules');
  } finally { Math.random=original; }
  console.log('test_start_safety ok');
})().catch(err=>{console.error(err); process.exitCode=1;});
