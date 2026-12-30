// The three full-size hats at their card, portrait and in-game sizes.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {createCanvas}=require('canvas');
const makeEnv=require('./_env');
const out=path.resolve(__dirname,'../shots');
const sheet=createCanvas(864,460),ctx=sheet.getContext('2d');
const d=makeEnv(ctx,{instrument:s=>s+'\nexpose({drawSkin, drawPosedSkin, shopPortrait});'}).dbg();
global.document.createElement=()=>createCanvas(1,1);
const hats=['cowboy','pilot','dragon'];
ctx.fillStyle='#32241f';ctx.fillRect(0,0,sheet.width,sheet.height);
for(const [i,id] of hats.entries()) {
  const x=150+282*i;
  ctx.fillStyle='#f6ead3';ctx.beginPath();ctx.roundRect(x-132,15,264,234,20);ctx.fill();
  ctx.save();ctx.translate(x,149);ctx.scale(1.33,1.33);ctx.translate(0,-268);
  d.shopPortrait(id,0,false);ctx.restore();
  for(const [a,y,size] of [[-63,311,1.22],[37,304,.72],[101,301,.47]]) {
    ctx.fillStyle='#f6ead3';ctx.beginPath();ctx.roundRect(x+a-48*size,y-34*size,96*size,56*size,8);ctx.fill();
    d.drawSkin(id,x+a,y,size);
  }
  for(const [a,r,p] of [[-85,26,{}],[0,26,{tilt:.16,sx:.935,sy:1.065,hp:{cur:1,max:4}}],[85,26,{berserk:true}]]) {
    d.drawTefa(ctx,x+a,409,r,p);d.drawPosedSkin(id,x+a,409,r,p);
  }
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'tailor_trio.png'),sheet.toBuffer());
let tested=0;
for(const id of hats) for(const mass of [1,4,8]) {
  const r=d.radiusFor(mass);
  // Both layers use the same pose transform, so check the facial features
  // in local coordinates with the largest (scared) eye radius.
  ctx.clearRect(0,0,240,240);
  d.drawPosedSkin(id,120,120,r,{});
  const rd=r*d.TEFA_FIT, face=ctx.getImageData(0,0,240,240).data;
  for(let y=-30;y<=40;y++) for(let x=-42;x<=42;x++) {
    const eye=Math.hypot(Math.abs(x)-.30*rd,y+.07*rd)<=.185*1.16*rd;
    const mouth=Math.abs(x)<=.34*rd && y>=.12*rd && y<=.54*rd;
    if(eye || mouth) assert.ok(face[((120+y)*240+120+x)*4+3]<40,id+' covers face');
  }
  for(const tilt of [-.35,-.2,-.1,0,.1,.2,.35]) for(const sq of [0,-.065,-.20,.13]) {
    ctx.clearRect(0,0,240,240);
    d.drawPosedSkin(id,120,165,r,{tilt,sx:1+sq,sy:1-sq});
    const top=Math.round(165-1.16*r-27-Math.max(0,-sq)*r*2.55);
    const pixels=ctx.getImageData(0,top-5,240,11).data;
    for(let cx=85;cx<=155;cx+=7) for(let j=-4;j<=4;j++) for(let i=-4;i<=4;i++) {
      if(i*i+j*j<=16) assert.ok(pixels[((5+j)*240+cx+i)*4+3]<40,[id,mass,tilt,sq].join(' · '));
    }
    tested++;
  }
}
console.log('shots/tailor_trio.png · '+tested+' poses clear of charge markers');
