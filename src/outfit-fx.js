'use strict';
// All positions in the live trail are past, world-space samples. No aiming line,
// physics RNG, or timers outside the run that owns the jump.
const TRAIL_LIFE=.25, TRAIL_STEP=.045, LAND_LIFE=.43;
const IMPACT_HEIGHTS=[9,32,16,24];
const SUGAR_COLORS=['#f75664','#ffd24e','#32c7c1','#bc76f0'];

function clearOutfitFx() {
  if(run) delete run.outfitFx;
}
function outfitFxState() {
  return run.outfitFx ??= {marks:[],next:0,seq:0,landing:null};
}
function triggerLandingFx() {
  const id=wornLook('landing');
  if(id && id!=='none' && ball.alive) {
    outfitFxState().landing={id,x:ball.x,y:ball.y+ball.r,r:ball.r*(isBerserk()?1.55:1),t:0};
  }
}
function tickOutfitFx(dt) {
  if(!run) return;
  const id=wornLook('trail');
  const rising=id && id!=='none' && ball.alive && !ball.tape &&
    ball.onPlatform===null && ball.vy<0;
  if(!rising && !run.outfitFx) return;
  const fx=outfitFxState(), marks=fx.marks;
  for(const p of marks) p.t+=dt;
  while(marks.length && marks[0].t>=TRAIL_LIFE) marks.shift();
  if(fx.landing) {
    fx.landing.t+=dt;
    if(fx.landing.t>=LAND_LIFE)fx.landing=null;
  }
  if(!rising) {
    fx.next=0;
    if(!marks.length && !fx.landing) clearOutfitFx();
    return;
  }
  fx.next-=dt;
  if(fx.next>0) return;
  // At most six short-lived marks at 30, 60 or 120 Hz. Skip idle descent
  // so nothing lingers above the hat or competes with the charge dots.
  fx.next=TRAIL_STEP+Math.max(-TRAIL_STEP/2,fx.next);
  const i=fx.seq++;
  marks.push({id,x:ball.x-ball.vx*.028+Math.sin(i*2.35)*ball.r*.19,
    y:ball.y+ball.r*.78,t:0,i});
}
function drawOutfitFx() {
  const fx=run?.outfitFx;
  if(!fx || !ball.alive) return;
  const trail=wornLook('trail');
  for(const p of fx.marks) {
    if(p.id!==trail)continue;
    const u=p.t/TRAIL_LIFE;
    outfitGlyph(p.id,p.x+u*Math.cos(p.i*2.35)*6,p.y-camY+u*u*10,
      (.84-.50*u)*(p.i%3===1 ? .79 : 1),.29*Math.sin(p.i*2+u*3),p.i,1-u*u);
  }
  const impact=fx.landing;
  if(impact && impact.id===wornLook('landing'))
    drawOutfitImpact(impact.id,impact.x,impact.y-camY,impact.r,impact.t);
}

// A single impulse at the point of contact. The two sides leave the landing
// surface and its warning markings visible in the centre.
function drawOutfitImpact(id,x,y,r,t) {
  const u=t/LAND_LIFE;
  if(u<0 || u>=1 || !id || id==='none')return;
  const spread=1-(1-u)*(1-u), rise=4*u*(1-u), flour=id==='landFlour';
  const count=id==='landSugar'?4:3;
  for(let i=0;i<2*count;i++) {
    const side=i%2 ? 1:-1, j=i>>1;
    const dx=.78*r+(.53*r+13+j*(flour?7:9)+side*2)*spread;
    const dy=(flour ? 6+j*4 : IMPACT_HEIGHTS[j]+side*(2-j))*rise+(flour?12*u:0);
    const turn=flour ? .32*side*u : side*(j*1.6+u*2);
    const scale=flour ? .63+.58*u-j*.06 : (id==='landLeaf' ? .90 : 1)-j*.04;
    const opacity=(1-u*u)*Math.min(1,8*u);
    outfitGlyph(id,x+side*dx,y-dy,scale,turn,i,opacity);
    if(flour) {
      ctx.save();ctx.globalAlpha*=opacity;
      biomeEllipse(x+side*(dx+9),y-dy-12*rise,1.8,1.8,'#fff9e4');
      ctx.restore();
    }
  }
}

// Match the shop's vertical bouncing pose. A tiny fan below the character
// lets the trail be seen even with no horizontal movement in the portrait.
function drawFittingFx(outfit,x,feet,r,lift,t) {
  const phase=t%1.85, id=outfit.trail;
  if(id && id!=='none' && lift>0) {
    for(let i=0;i<6;i++) {
      const u=(phase*1.35+(i>>1)/3+(i%2)*.08)%1, side=i%2?1:-1;
      outfitGlyph(id,x+side*r*(.35+.95*u),feet-lift*21+10*u-4-3*Math.sin(u*Math.PI),
        .73-.29*u,(u-.5)*side,i,Math.min(1,lift*3)*(1-u*u));
    }
  }
  if(phase>=1.26)drawOutfitImpact(outfit.landing,x,feet,r,phase-1.26);
}

function drawFxIcon(id,x,y,scale=1) {
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  if(id==='landSugar') {
    for(let i=0;i<6;i++)outfitGlyph(id,-19+(i%3)*17+(i>2?4:0),i>2?6:-7,1.42,i%2?-.83:.55,i);
  } else {
    const spray=lookSlot(id)==='landing';
    outfitGlyph(id,-19,spray?4:10,.66,-.48,0);
    outfitGlyph(id,18,spray?4:-9,.72,.44,1);
    outfitGlyph(id,0,0,1.4,-.14,2);
  }
  ctx.restore();
}

function outfitGlyph(id,x,y,s,angle,i,opacity=1) {
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(s,s);
  ctx.globalAlpha*=opacity;ctx.lineJoin='round';ctx.lineCap='round';
  if(id==='trailHoney') {
    ctx.beginPath();ctx.moveTo(-1,-11);
    ctx.bezierCurveTo(1,-6,9,-2,8,4);
    ctx.bezierCurveTo(6,14,-9,12,-8,2);
    ctx.quadraticCurveTo(-8,-2,-1,-11);ctx.closePath();
    trapFinish('#ffa52a','#8e4518',1.8);
    biomeEllipse(0,4,5.5,4.2,'#ffcc42');
    biomeEllipse(-3,1,1.8,3.8,'#fffada',.37);
  } else if(id==='trailFrost') {
    ctx.beginPath();
    for(let arm=0;arm<6;arm++) {
      ctx.moveTo(0,0);ctx.lineTo(0,-10);
      ctx.moveTo(-2.8,-7.7);ctx.lineTo(0,-5);ctx.lineTo(2.8,-7.7);
      ctx.rotate(Math.PI/3);
    }
    ctx.lineWidth=3.8;ctx.strokeStyle='#23739b';ctx.stroke();
    ctx.lineWidth=1.8;ctx.strokeStyle='#c3f6ff';ctx.stroke();
    biomeEllipse(0,0,2.4,2.4,'#ffffff');
  } else if(id==='trailStars') {
    ctx.beginPath();
    for(let j=0;j<10;j++) {
      const a=j*Math.PI/5,r=j%2?5:10.7;
      ctx.lineTo(Math.sin(a)*r,-Math.cos(a)*r);
    }
    ctx.closePath();trapFinish('#ffcf42','#165856',2.2);
    biomeEllipse(-2,-2.5,1.4,2.6,'#fff7cd',.5);
  } else if(id==='trailHearts') {
    ctx.beginPath();ctx.moveTo(0,10);
    ctx.bezierCurveTo(-3,7,-11,2,-10,-4);
    ctx.bezierCurveTo(-9,-10,-3,-11,0,-6);
    ctx.bezierCurveTo(3,-11,9,-10,10,-4);
    ctx.bezierCurveTo(11,2,3,7,0,10);ctx.closePath();
    trapFinish(i%2?'#ff739b':'#fb3b71','#821337',1.8);
    biomeEllipse(-5,-4,1.65,2.4,'#fff5ed',.58);
    trapLine([[2,5],[5,2]],'#e71a52',1.6);
  } else if(id==='landCitrus') {
    ctx.beginPath();ctx.arc(0,-4,11,0,Math.PI);ctx.closePath();
    trapFinish('#ff9d16','#99411b',1.7);
    ctx.beginPath();ctx.arc(0,-4,9,0,Math.PI);ctx.closePath();
    ctx.fillStyle='#fff4c0';ctx.fill();
    for(let j=0;j<4;j++) {
      ctx.beginPath();ctx.moveTo(0,-3);
      ctx.arc(0,-3,7.05,j*Math.PI/4+.075,(j+1)*Math.PI/4-.075);
      ctx.closePath();ctx.fillStyle=j%2?'#ff7719':'#ffb522';ctx.fill();
    }
  } else if(id==='landFlour') {
    ctx.beginPath();ctx.moveTo(-6,6);
    ctx.bezierCurveTo(-13,6,-13,-3,-7,-4);
    ctx.bezierCurveTo(-6,-12,5,-12,6,-5);
    ctx.bezierCurveTo(13,-6,15,4,8,6);
    ctx.bezierCurveTo(5,9,-4,9,-6,6);
    trapFinish('#fffdf3','#9c7951',1.65);
    ctx.beginPath();ctx.moveTo(-7,1);ctx.quadraticCurveTo(-2,6,7,1);
    ctx.quadraticCurveTo(0,11,-7,1);ctx.fillStyle='#eddac0';ctx.fill();
  } else if(id==='landLeaf') {
    ctx.beginPath();ctx.moveTo(-7,7);
    ctx.quadraticCurveTo(-11,-6,9,-9);
    ctx.quadraticCurveTo(8,10,-7,7);ctx.closePath();
    trapFinish(i%2?'#9dda42':'#6dc760','#245b31',1.9);
    trapLine([[-9,9],[-4,3],[4,-4]],'#387434',1.8);
    biomeEllipse(-3,-2.9,3.9,1.1,'#e0ff9b',-.63);
  } else if(id==='landSugar') {
    rrect(-2.55,-6,5.1,12,2.55);
    trapFinish(SUGAR_COLORS[(i+(i>>1))%4],'#73322a',1.35);
    biomeEllipse(-.8,-2.2,.7,2.1,'#fff6dc');
  }
  ctx.restore();
}
