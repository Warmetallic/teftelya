'use strict';
// Prices in tower coins. Each additional level costs 30% more.
const SHOP_BASE = {meat:60,crust:45,appetite:65,spice:55,nerve:110,grit:95,repel:60,charge:150,fury:180};
// A level is worth 1–3 points according to its effect on a run. Cosmetic purchases carry no points.
const STRENGTH_WEIGHT = {meat:2, crust:1, appetite:1, spice:1, nerve:2, grit:2, repel:1, charge:3, fury:3};
function tefaStrength() {
  return Object.entries(STRENGTH_WEIGHT).reduce((sum,[key,weight])=>sum+save.up[key]*weight,0);
}
function suggestedStrength(n) {
  return Math.min(n-1,29) + (isExamTower(n) ? 2 : 0);
}
const CHARGE_EXAMS = [3,10,25];
const TAILOR_PRICES = {bow:100,glasses:220,mustache:340};
let shopTab='upgrades', shopSelected='meat';

function offerFor(key) {
  if (Object.hasOwn(SHOP_BASE,key)) {
    const level=save.up[key];
    const full=UP_MAX[key]!==null && level>=UP_MAX[key];
    const gate=key==='charge' && !full ? CHARGE_EXAMS[level] : 0;
    const price=Math.ceil(SHOP_BASE[key]*1.3**level);
    return {price,full,locked:gate && save.tower<=gate ? gate : 0};
  }
  return {price:TAILOR_PRICES[key],full:save.skins.includes(key) || save.skin===key,locked:0};
}
function buyOffer(key) {
  if (!Object.hasOwn(SHOP_BASE,key) && !Object.hasOwn(TAILOR_PRICES,key)) return false;
  const {price,full,locked}=offerFor(key);
  if (full || locked || price>coins()) return false;
  save.spent+=price;
  if (Object.hasOwn(SHOP_BASE,key)) {
    save.up[key]++;
    if(key==='meat' && !run.finished) {
      const feet=ball.y+ball.r;
      ball.mass=massMax();ball.r=radiusFor(ball.mass);ball.y=feet-ball.r;
    }
    if(key==='charge' && !run.finished) ball.charges=chargesMax();
  } else save.skins.push(key);
  persist();sfx.buy();return true;
}
function firstAffordableUpgrade() {
  return Object.keys(SHOP_BASE).find(key => {
    const offer = offerFor(key);
    return !offer.full && !offer.locked && offer.price <= coins();
  });
}
function openShop(tab='upgrades') {
  shopTab=tab;
  shopSelected=tab==='upgrades' ? (firstAffordableUpgrade() || 'meat') : 'bow';
  state='shop';
}
function cosmeticsShelf() {
  const selected = shopSelected, collection = ownedLooks(), owned = collection.includes(selected);
  const completed = tower.tp.N;
  const exam = run.finished && isExamTower(completed) && save.skins.includes(examSkin(completed))
    ? completed : Math.ceil(save.tower/5)*5;
  const reward = examSkin(exam), rewardSelected = selected === reward;

  ctx.fillStyle = '#e5d2ab'; rrect(36,193,W-72,210,21); ctx.fill();
  biomeEllipse(W/2,334,62,7,'#c7af88');
  drawTefa(ctx,W/2,286,59,{hp:{cur:ball.mass,max:massMax()},t:tGame});
  drawWornSkin(selected,W/2,286,59);
  ctx.fillStyle='#463124'; ctx.font='bold 23px system-ui'; ctx.textAlign='center';
  ctx.fillText(skinName(selected),W/2,378,W-90);

  Object.keys(TAILOR_PRICES).forEach((key,i)=>{
    const x=89+i*151, active=key===selected;
    const label=skinName(key);
    const status=key===save.skin ? '✓ '+T('equipped') :
      collection.includes(key) ? T('ownedLook') : '● '+TAILOR_PRICES[key];
    buttons.push({id:'offer_'+key,x,y:474,w:138,h:103,label,sub:status});
    ctx.fillStyle=active?'#ffebc1':'#d6c6ab'; rrect(x-69,423,138,103,13); ctx.fill();
    if (active) { ctx.strokeStyle='#eab149'; ctx.lineWidth=3; ctx.stroke(); }
    drawSkin(key,x,447,.87);
    ctx.fillStyle='#30251d'; ctx.font='bold 17px system-ui'; ctx.fillText(label,x,482,126);
    ctx.fillStyle='#604933'; ctx.font='600 15px system-ui'; ctx.fillText(status,x,510,126);
  });

  examTicket(exam,546,T('rankForLook',exam),skinName(reward),87);
  if (rewardSelected) {
    ctx.strokeStyle='#eab149'; ctx.lineWidth=3; rrect(49,546,382,65,10); ctx.stroke();
  }
  ctx.fillStyle='#57432f'; ctx.font='bold 14px system-ui';
  ctx.fillText(T(rewardSelected?'previewing':'tryLook'),382,584,84);
  buttons.push({id:'offer_'+reward,x:240,y:578,w:382,h:65,label:skinName(reward)});

  if (owned && selected!==save.skin) button('equipShop',W/2,672,235,54,T('equip'),'',false);
  else if (!owned && !rewardSelected && coins()>=TAILOR_PRICES[selected])
    button('buy',W/2,672,252,54,T('buy')+'  ● '+TAILOR_PRICES[selected],'',false);
  else if (!rewardSelected || owned) {
    ctx.fillStyle='#f0d7ab'; ctx.font='bold 19px system-ui';
    ctx.fillText(owned?'✓ '+T('equipped'):T('shortCoins',TAILOR_PRICES[selected]-coins()),W/2,679,W-40);
  }
}
function shopScreen() {
  clearButtons();dim(.89);
  ctx.textAlign='center';ctx.fillStyle='#f8e7cb';ctx.font='bold 33px system-ui';
  ctx.fillText(T('shop'),W/2,80);
  ctx.font='bold 19px system-ui';ctx.fillStyle='#ffdc86';ctx.fillText('● '+coins()+'     ·     '+T('strength',tefaStrength()),W/2,110,W-36);
  const upgrades=shopTab==='upgrades';
  button('shopUp',137,154,186,43,T('upgrades'),'',false,upgrades?'neutral':'dim');
  button('shopLooks',343,154,186,43,T('looks'),'',false,upgrades?'dim':'neutral');
  if (upgrades) drawUpgradeOffers(); else cosmeticsShelf();
  button(run.finished?'backFinish':'backTitle',W/2,754,200,48,T('back'),'',false,'neutral');
}
function drawUpgradeOffers() {
  const r=clamp(radiusFor(massMax())*1.27,46,74);
  drawTefa(ctx,W/2,252,r,{hp:{cur:ball.mass,max:massMax()},t:tGame});
  drawWornSkin(save.skin,W/2,252,r);
  Object.keys(SHOP_BASE).forEach((key,i)=>{
    const selected=key===shopSelected;
    const level=' · '+save.up[key];
    button('offer_'+key,88+(i%3)*152,342+Math.floor(i/3)*58,142,49,T('up.'+key)+level,'',false,selected?'neutral':'dim',17);
  });
  const offer=offerFor(shopSelected);
  const heading=T('up.'+shopSelected)+' · '+T('level',save.up[shopSelected]);
  ctx.fillStyle='#f7e9d2';ctx.textAlign='center';ctx.font='bold 23px system-ui';ctx.fillText(heading,W/2,544);
  ctx.font='17px system-ui';ctx.fillStyle='#ddceba';
  ctx.fillText(T('effect.'+shopSelected),W/2,577,W-40);
  if (!offer.full) {
    ctx.fillStyle='#c8dfb4';ctx.font='bold 17px system-ui';
    ctx.fillText(T('afterUpgrade',tefaStrength()+STRENGTH_WEIGHT[shopSelected]),W/2,607,W-40);
  }
  if(!offer.full && !offer.locked && coins()>=offer.price) button('buy',W/2,645,255,53,T('buy')+'  ● '+offer.price,'',false);
  else {
    ctx.fillStyle='#e5cd9e';ctx.font='bold 18px system-ui';
    const label=offer.full ? T('maxLevel') : offer.locked ? T('afterTower',offer.locked) : T('shortCoins',offer.price-coins());
    ctx.fillText(label,W/2,651,W-40);
  }
}

expose({ tefaStrength, suggestedStrength });
