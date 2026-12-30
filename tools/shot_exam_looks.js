// Render every distinct exam reward in the same canvas used for actual gameplay.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {createCanvas}=require('canvas');
const makeEnv=require('./_env');
const out=path.resolve(__dirname,'../shots');
const sheet=createCanvas(1000,756),ctx=sheet.getContext('2d');
const d=makeEnv(ctx,{instrument:s=>s+'\nexpose({drawSkin, drawPosedSkin, skinStyle, skinName, examSkin, STR});'}).dbg();
global.document.createElement=()=>createCanvas(1,1);
const styles=new Set(),titles=new Set();
function label(s,x,y,size,c='#fff3d4') {
  ctx.textAlign='center';ctx.font='700 '+size+'px system-ui';ctx.fillStyle=c;ctx.fillText(s,x,y,168);
}
ctx.fillStyle='#281e1b';ctx.fillRect(0,0,sheet.width,sheet.height);
for(let index=0;index<10;index++) {
  const x=20+(index%5)*194, y=18+Math.floor(index/5)*368;
  const n=5*(index+1),id=d.examSkin(n);
  const title=d.skinName(id);
  styles.add(d.skinStyle(id));titles.add(title);
  ctx.fillStyle='#49362b';ctx.fillRect(x,y,184,354);
  ctx.fillStyle='#f6ead3';ctx.fillRect(x,y,184,113);
  label('S  ·  '+n,x+92,y+24,15,'#74462d');
  d.drawSkin(id,x+92,y+86,1.56);
  label(title,x+92,y+141,16);
  const poses=[[92,232,46,{}],[52,318,23,{sx:.94,sy:1.06,tilt:.14}],[132,318,23,{berserk:true}]];
  for(const [a,b,r,p] of poses) {
    d.drawTefa(ctx,x+a,y+b,r,p);
    d.drawPosedSkin(id,x+a,y+b,r,p);
  }
  for(const i of [-1,0,1]) {
    ctx.fillStyle='#ffcb48';ctx.beginPath();ctx.arc(x+92+14*i,y+232-1.16*46-27,3.8,0,Math.PI*2);ctx.fill();
  }
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'exam_looks.png'),sheet.toBuffer());
assert.equal(styles.size,10);assert.equal(titles.size,10);
for(const lang of ['ru','en','tr']) for(const style of styles)
  assert.ok(d.STR[lang]['skin.'+style]?.trim(),lang+' · '+style);
console.log('shots/exam_looks.png');
