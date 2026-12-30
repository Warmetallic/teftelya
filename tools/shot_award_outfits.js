// node tools/shot_award_outfits.js — combined unlocks at wardrobe and play sizes.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {createCanvas}=require('canvas');
const makeEnv=require('./_env');
const out=path.resolve(__dirname,'../shots');
const sheet=createCanvas(960,1122),ctx=sheet.getContext('2d');
const d=makeEnv(ctx,{instrument:s=>s+'\nexpose({drawSkin, drawPosedSkin});'}).dbg();
global.document.createElement=()=>createCanvas(1,1);
const awards=['berryCrown','starSpecs','royalWhiskers'];
const outfits=[awards,['dragon','starSpecs','royalWhiskers'],['pilot','glasses','royalWhiskers'],
  ['cowboy','starSpecs','mustache'],['exam_30','shades','royalWhiskers'],['berryCrown','glasses','mustache'],
  ['pancakeHat'],['pancakeHat','starSpecs','royalWhiskers'],['pancakeHat','glasses','mustache']];
const box=(x,y,w,h,fill)=>{ctx.beginPath();ctx.roundRect(x,y,w,h,17);ctx.fillStyle=fill;ctx.fill();};
ctx.fillStyle='#321e19';ctx.fillRect(0,0,sheet.width,sheet.height);
for(const [i,id] of awards.entries()) {
  const x=165+315*i;
  box(x-149,12,298,100,'#ffefd8');
  d.drawSkin(id,x-49,i===0?79:64,2.1);
  d.drawSkin(id,x+86,i===0?72:62,1.14);
}
for(const [i,ids] of outfits.entries()) {
  const x=165+315*(i%3),y=125+330*Math.floor(i/3);
  box(x-149,y,298,170,'#ffefd8');
  box(x-149,y+175,298,146,'#574033');
  for(const [a,b,r,pose] of [[0,96,59,{}],[-94,263,32,{tilt:.16,sx:.935,sy:1.065}],
    [0,272,37,{berserk:true}],[96,267,26,{hp:{cur:1,max:4}}]]) {
    d.drawTefa(ctx,x+a,y+b,r,pose);
    for(const id of ids)d.drawPosedSkin(id,x+a,y+b,r,pose);
  }
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'award_outfits.png'),sheet.toBuffer());

// The eye centres and the smile must remain visible through the three awards.
for(const head of ['berryCrown','pancakeHat'])for(const mass of [1,4,8]){
  const r=d.radiusFor(mass), rd=r*d.TEFA_FIT;
  ctx.clearRect(0,0,240,240);
  for(const id of [head,...awards.slice(1)])d.drawPosedSkin(id,120,120,r,{});
  const face=ctx.getImageData(0,0,240,240).data;
  for(let y=-32;y<=40;y++)for(let x=-42;x<=42;x++){
    const eye=Math.hypot(Math.abs(x+.5)-.30*rd,y+.5+.07*rd)<=.15*rd;
    const smile=Math.abs(x+.5)<=.27*rd && y+.5>=rd*(.40-.10*((x+.5)/(.27*rd))**2) && y+.5<.47*rd;
    if(eye || smile)assert.ok(face[((120+y)*240+120+x)*4+3]<45,'Face covered at '+[mass,x,y]);
  }
}
// Verify the tallest new silhouette through the range of take-off and landing
// poses. Seven dots include the temporary bonus for parsley.
let tested=0;
for(const head of ['berryCrown','pancakeHat'])for(const mass of [1,4,8])for(const tilt of [-.35,-.2,0,.2,.35])for(const sq of [-.2,-.065,0,.13]){
  const r=d.radiusFor(mass);
  ctx.clearRect(0,0,320,280);
  for(const id of [head,...awards.slice(1)])d.drawPosedSkin(id,160,185,r,{tilt,sx:1+sq,sy:1-sq});
  const top=Math.round(185-1.16*r-27-Math.max(0,-sq)*r*2.55);
  const area=ctx.getImageData(0,top-5,320,11).data;
  for(let cx=118;cx<=202;cx+=7)for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){
    if(x*x+y*y<=16)assert.ok(area[((5+y)*320+cx+x)*4+3]<45,'Charge dot covered at '+[mass,tilt,sq]);
  }
  tested++;
}
console.log('shots/award_outfits.png · '+tested+' poses clear of charge markers');
