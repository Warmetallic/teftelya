'use strict';
// Под большим пальцем — только горизонтальная ось. Расстояния в CSS-пикселях
// одинаковы при разном масштабе поля, а центр следует за длинным движением.
const STEER_RANGE = 30, STEER_DEAD_ZONE = 3;
// Удержание берёт один ряд с запасом. На два ряда подряд нужен воздушный прыжок.
const GROUND_JUMP_SPEED = Math.sqrt(2 * GRAV * (2 * ROW_H - 8));
const AIR_JUMP_SPEED = Math.sqrt(2 * GRAV * JUMP_MAX_H);
const SHORT_JUMP_SPEED = Math.sqrt(2 * GRAV * 155);
const MOVE_KEYS = { ArrowLeft:-1, KeyA:-1, ArrowRight:1, KeyD:1 };
const JUMP_KEYS = new Set(['Space','ArrowUp','KeyW','Enter']);
const POWER_KEYS = new Set(['KeyE','ShiftLeft','ShiftRight']);
const heldMoveKeys = new Set();
let touchHints = navigator.maxTouchPoints > 0 && !window.matchMedia?.('(pointer: fine)').matches;
let steeringTouch = null, touchAxis = 0, directMovement = false, jumpOwner = null;

function clearMovement() {
  steeringTouch = null;
  touchAxis = 0;
  directMovement = false;
  jumpOwner = null;
  heldMoveKeys.clear();
}
function moveFinger(screenX) {
  steeringTouch.origin = clamp(steeringTouch.origin, screenX-STEER_RANGE, screenX+STEER_RANGE);
  const delta = screenX-steeringTouch.origin;
  touchAxis = Math.sign(delta)*Math.max(0,Math.abs(delta)-STEER_DEAD_ZONE)/(STEER_RANGE-STEER_DEAD_ZONE);
}
function startControlledJump(owner) {
  audio();
  directMovement = true;
  const speed = ball.onPlatform === null ? AIR_JUMP_SPEED : GROUND_JUMP_SPEED;
  if (launchJump(ball.vx, -speed) && ball.onPlatform === null) jumpOwner = owner;
}
function releaseJump(owner) {
  if (jumpOwner !== owner) return;
  jumpOwner = null;
  if (ball.vy < -SHORT_JUMP_SPEED) ball.vy = -SHORT_JUMP_SPEED;
}
function movePlayer(dt) {
  if (!directMovement || ball.tape || ball.stuck) return;
  // Направление можно зажать заранее. На опоре двигают только лёд и сама платформа.
  if (ball.onPlatform === null) {
    let axis = touchAxis;
    for (const key of heldMoveKeys) axis += MOVE_KEYS[key];
    const speed = clamp(axis,-1,1) * VX_MAX;
    const maxChange = 3400*dt;
    ball.vx += clamp(speed-ball.vx,-maxChange,maxChange);
  }
  if (!steeringTouch && !heldMoveKeys.size && !jumpOwner && ball.vx === 0) directMovement = false;
}
