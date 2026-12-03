'use strict';
// Цель относительно низа Тефы. Нейтральный прыжок поднимает на один ряд.
const NEUTRAL_RISE = 120;
const AIM_KEYS = { ArrowLeft:[-1,0], KeyA:[-1,0], ArrowRight:[1,0], KeyD:[1,0],
  ArrowUp:[0,1], KeyW:[0,1], ArrowDown:[0,-1], KeyS:[0,-1] };
let thumb = null, keyboardAim = null;
const heldAimKeys = new Set();
function clearAim() { thumb=null; keyboardAim=null; heldAimKeys.clear(); }
function adjustAim(aim,dx,dy) {
  aim.dx=clamp(aim.dx+dx,-W,W);
  aim.rise=clamp(aim.rise+dy,-120,JUMP_MAX_H-AIM_MARGIN);
}
function aimPoint(aim) {
  return {x:clamp(ball.x+aim.dx,ball.r,W-ball.r),y:ball.y+ball.r-aim.rise};
}
function shootAim(aim) {
  const target=aimPoint(aim);
  jumpTo(target.x,target.y);
}
function moveThumb(x,y) {
  const dx=x-thumb.x, dy=thumb.y-y;
  thumb.fingerX=x; thumb.fingerY=y;
  const moved=Math.hypot(dx,dy)>8;
  thumb.dragged ||= moved;
  thumb.cancelled=thumb.dragged && !moved;
  thumb.dx=0; thumb.rise=NEUTRAL_RISE;
  adjustAim(thumb,dx*4,dy*3);
}
function startThumb(e,x,y) {
  if (e.pointerType!=='touch' || y<H*.64 || state!=='play' || !booted ||
      paused || awaitTap || adBusy || !ball.alive || isBoltTap(x,y)) return false;
  clearAim(); audio();
  thumb={id:e.pointerId,x,y,fingerX:x,fingerY:y,dx:0,rise:NEUTRAL_RISE,run};
  cv.setPointerCapture?.(e.pointerId);
  return true;
}
function finishThumb(e) {
  if (!thumb || thumb.id!==e.pointerId) return;
  if (e.type==='pointerup' && state==='play' && thumb.run===run && ball.alive && !paused && !awaitTap && !adBusy) {
    moveThumb(...toGame(e));
    if (!thumb.cancelled) shootAim(thumb);
  }
  thumb=null;
}
function pressAimKey(code) {
  thumb=null;
  keyboardAim ||= {dx:0,rise:NEUTRAL_RISE};
  if (heldAimKeys.has(code)) return;
  heldAimKeys.add(code);
  const [x,y]=AIM_KEYS[code];
  adjustAim(keyboardAim,x*10,y*10);
}
function advanceAim(dt) {
  if (state!=='play' || !ball.alive) { clearAim(); return; }
  if (!keyboardAim || !heldAimKeys.size) return;
  let dx=0, dy=0;
  for (const key of heldAimKeys) { dx+=AIM_KEYS[key][0]; dy+=AIM_KEYS[key][1]; }
  adjustAim(keyboardAim,Math.sign(dx)*350*dt,Math.sign(dy)*280*dt);
}
function drawAimControls() {
  const aim=thumb || keyboardAim;
  const touchDevice=navigator.maxTouchPoints>0;
  if (!aim && !touchDevice) return;
  ctx.save();
  if (touchDevice) {
    ctx.fillStyle='rgba(33,26,21,.85)'; rrect(W/2-98,H-44,196,31,15); ctx.fill();
    ctx.fillStyle='#ffedc5'; ctx.textAlign='center'; ctx.font='600 15px system-ui';
    ctx.fillText(T('thumbZone'),W/2,H-23,182);
  }
  if (thumb) {
    ctx.strokeStyle='#ffedc5'; ctx.lineWidth=2;
    ctx.beginPath(); ctx.arc(thumb.x,thumb.y,11,0,Math.PI*2); ctx.stroke();
    if (thumb.dragged && !thumb.cancelled) {
      ctx.beginPath(); ctx.moveTo(thumb.x,thumb.y); ctx.lineTo(thumb.fingerX,thumb.fingerY); ctx.stroke();
      ctx.fillStyle='#ffedc5'; ctx.beginPath(); ctx.arc(thumb.fingerX,thumb.fingerY,5,0,Math.PI*2); ctx.fill();
    }
  }
  if (aim && !aim.cancelled && (ball.charges>0 || ball.tape) && !ball.stuck) {
    const target=aimPoint(aim);
    const arc=aimJump(ball.x,ball.y,ball.r,target.x,target.y);
    // Показываем только свободную дугу до высоты цели. Стены и ловушки меняют полёт.
    for (let i=1;i<=13;i++) {
      const t=arc.t*i/13, x=ball.x+arc.vx*t;
      if (x<ball.r || x>W-ball.r) break;
      const feet=ball.y+ball.r+arc.vy*t+GRAV*t*t/2-camY;
      ctx.beginPath(); ctx.arc(x,feet,i===13?6:3,0,2*Math.PI);
      ctx.strokeStyle='#47331f'; ctx.lineWidth=3; ctx.stroke();
      ctx.fillStyle='#ffe49b'; ctx.fill();
    }
  }
  ctx.restore();
}
