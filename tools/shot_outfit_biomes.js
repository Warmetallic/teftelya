// Fixed-seed playtest sheet. Each crop is a normal in-game jump in that biome.
// Equip directly for visibility checks, without changing production unlocks.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {createCanvas}=require('canvas');
const {loadArt}=require('./_art');
const {botAct}=require('./bot');
const makeEnv=require('./_env');
const out=path.join(__dirname,'../shots/outfit-balance');
const towers=[16,17,18,19,20,27,24,29];
const hats=['pilot','dragon','cowboy','berryCrown','exam_30','exam_40','berryCrown','exam_50'];
const effects=[['trailHoney','landFlour'],['trailStars','landLeaf'],['trailFrost','landSugar']];
const sheet=createCanvas(4*324,2*426),ctx=sheet.getContext('2d');
const color='#281714';
async function sample(n,i){
  const screen=createCanvas(480,854);
  const g=makeEnv(screen.getContext('2d'),{worldSeed:42,touch:true});
  global.document.createElement=()=>createCanvas(1,1);
  global.setInterval=()=>0;
  const d=g.dbg();Math.random=d.mulberry32(42+n);await loadArt(d);await g.boot();
  const [trail,landing]=effects[i%effects.length];
  Object.assign(d.save.outfit,{head:hats[i],eyes:i%2?'starSpecs':'glasses',mouth:'royalWhiskers',trail,landing});
  d.save.up.charge=3;
  await d.jumpTower(n);
  const type=d.tower.tp.theme;
  const best=createCanvas(480,854),capture=best.getContext('2d');
  // Prefer a rising pose with a visible obstacle. Keep collectible overlaps
  // when they occur in the run; no prop, projectile or particle is moved.
  const st={};
  let score=-Infinity,y;
  for(let f=0;f<1200 && d.state==='play';f++){
    botAct(d,st);d.update(1/60);
    if(f<10 || f%4 || d.state!=='play' || d.run.invuln>0 || d.ball.vy>=0 || (d.run.outfitFx?.marks.length||0)<3)continue;
    const screenY=d.ball.y-d.camY;
    if(screenY<175 || screenY>672)continue;
    const near=d.hazards.filter(h=>Math.abs(h.y-d.ball.y)<205);
    const signature=near.some(h=>h.type===d.BIOMES[type].trap);
    const value=(signature?6:0)+Math.min(3,near.length)+Math.min(5,d.run.outfitFx?.marks.length||0)*.4
      - Math.abs(d.ball.x-240)/220 - Math.abs(screenY-400)/260;
    if(value<=score)continue;
    score=value;y=screenY;
    d.drawBg();d.drawWorld();capture.drawImage(screen,0,0);
  }
  assert.ok(Number.isFinite(score),'No visible jump for '+n);
  const x=i%4*324+6,top=Math.floor(i/4)*426;
  ctx.fillStyle='#ffdfa8';ctx.textAlign='center';ctx.font='bold 17px system-ui';
  ctx.fillText(n+' · '+d.T('theme.'+type),x+156,top+26,302);
  ctx.drawImage(best,0,Math.round(Math.max(0,Math.min(854-580,y-308))),480,580,x,top+37,312,377);
  return type;
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  ctx.fillStyle=color;ctx.fillRect(0,0,sheet.width,sheet.height);
  const seen=new Set(),random=Math.random;
  try{
    for(const [i,n] of towers.entries()){
      seen.add(await sample(n,i));
    }
  }finally{Math.random=random;}
  assert.equal(seen.size,8);
  fs.writeFileSync(path.join(out,'biomes.png'),sheet.toBuffer('image/png'));
  console.log('Checked '+seen.size+' biomes');
})().catch(err=>{console.error(err);process.exitCode=1;});
