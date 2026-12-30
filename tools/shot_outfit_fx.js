'use strict';
// node tools/shot_outfit_fx.js — the eight effects in an isolated jump and landing.
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {createCanvas}=require('canvas');
const sheet=createCanvas(986,558),ctx=sheet.getContext('2d');
const out=path.join(__dirname,'../shots');
const d=require('./_env')(ctx,{instrument:src=>src+
  '\nexpose({drawFxIcon,drawOutfitFx,drawFittingFx,triggerLandingFx,tickOutfitFx,clearOutfitFx});'}).dbg();
d.setLang('ru');d.save.worldSeed=42;d.startTower(1);d.setCamY(0);
global.document.createElement=()=>createCanvas(1,1);
const options=[
  ['trailHoney','landFlour'],
  ['trailFrost','landLeaf'],
  ['trailStars','landSugar'],
  ['trailHearts','landCitrus']
];
function face(x,y,r,pose) {
  d.drawTefa(ctx,x,y,r,{t:.31,hp:{cur:4,max:4},...pose});
}
function label(id,x,y) {
  ctx.fillStyle='#ffedcd';ctx.beginPath();ctx.roundRect(x-106,y-32,212,64,16);ctx.fill();
  d.drawFxIcon(id,x-70,y,.95);
  ctx.font='800 20px system-ui';ctx.textAlign='center';ctx.fillStyle='#45281b';ctx.fillText(d.T('skin.'+id),x+31,y+7,126);
}
function plate(x,y) {
  for(const [dy,w,h,c] of [[4,85,12,'#8eaea7'],[0,85,12,'#fff6df'],[0,73,9,'#57928c'],[0,70,7,'#ede1c5'],[0,36,5,'#b29975']]) {
    ctx.beginPath();ctx.ellipse(x,y+dy,w,h,0,0,2*Math.PI);ctx.fillStyle=c;ctx.fill();
  }
}
function jump(x,dt,t) {
  const b=d.ball;
  Object.assign(b,{alive:true,onPlatform:null,tape:null,r:38,vx:330});
  for(let f=1;f<=Math.round(t/dt);f++) {
    const u=f*dt;
    b.vy=-860+1500*u;
    b.x=x-75+330*u;
    b.y=329-860*u+750*u*u;
    d.tickOutfitFx(dt);
    assert.ok(d.run.outfitFx.marks.length<=6);
  }
  return b;
}
ctx.fillStyle='#301b17';ctx.fillRect(0,0,sheet.width,sheet.height);
for(const [index,[trail,landing]] of options.entries()) {
  const x=index*242+130;
  ctx.fillStyle='#513329';ctx.beginPath();ctx.roundRect(x-114,8,228,542,20);ctx.fill();
  Object.assign(d.save.outfit,{trail,landing});
  label(trail,x,48);
  const ball=jump(x,1/60,.3);
  d.drawOutfitFx();face(ball.x,ball.y,38,{tilt:.1,sx:.96,sy:1.04});
  d.clearOutfitFx();
  label(landing,x,338);
  Object.assign(ball,{x,y:450,onPlatform:0,vy:0});
  d.triggerLandingFx();d.tickOutfitFx(.18);
  plate(x,488);d.drawOutfitFx();face(x,450,38,{sx:1.05,sy:.95});
  d.clearOutfitFx();
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'outfit_fx.png'),sheet.toBuffer());
for(const hz of [30,60,120]) {
  const b=jump(120,1/hz,.55);
  b.onPlatform=0;b.vy=0;
  d.triggerLandingFx();assert.ok(d.run.outfitFx.landing);
  for(let i=0;i<hz/2;i++)d.tickOutfitFx(1/hz);
  assert.equal(d.run.outfitFx,undefined);
}
console.log('shots/outfit_fx.png · 30/60/120 Hz');
