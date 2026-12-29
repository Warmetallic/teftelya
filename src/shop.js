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
const TAILOR_PRICES = {
  sprout:50, bow:100, cherry:140,
  glasses:220, shades:270, mustache:340,
  beanie:450, pretzel:600, teacup:800,
};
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
function firstAffordableLook() {
  return Object.keys(TAILOR_PRICES).find(key=>!offerFor(key).full && TAILOR_PRICES[key]<=coins());
}
function openShop(tab) {
  const upgrade=firstAffordableUpgrade();
  const look=firstAffordableLook();
  shopTab=tab || (run.finished && !upgrade && look?'looks':'upgrades');
  if(shopTab==='upgrades') shopSelected=upgrade || 'meat';
  else if(!tab && look) shopSelected=look;
  else shopSelected=Object.hasOwn(TAILOR_PRICES,save.skin)?save.skin:'sprout';
  state='shop';
}
function shopExam() {
  const n=tower.tp.N;
  return run.finished && isExamTower(n) && save.skins.includes(examSkin(n)) ? n : Math.ceil(save.tower/5)*5;
}
// In a short portrait iframe the normal menu has spare room to either side.
// Use it for wider touch targets, keeping pointer coordinates in the same space.
function shopLayout() {
  const inset=18-Math.min(55,view.offX/view.scale);
  const width=W-inset*2;
  return {left:inset,right:W-inset,width,cell:(width-20)/3};
}
function shopBox(x,y,w,h,r,fill) {
  rrect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();
}
function shopText(text,x,y,width,size,color,weight=700,align='center') {
  ctx.font=weight+' '+size+'px system-ui, sans-serif';
  ctx.textAlign=align;ctx.fillStyle=color;
  ctx.fillText(text,x,y,width);
}
function shopCoin(x,y,r) {
  biomeEllipse(x,y+1,r,r,'#ae631e');
  biomeEllipse(x,y,r,r,'#ffca44');
  biomeEllipse(x,y,r*.76,r*.76,'#e18922');
  biomeEllipse(x,y+.9,r*.70,r*.68,'#ffb928');
  trapLine([[x-r*.55,y-r*.56],[x-r*.22,y-r*.78],[x+r*.1,y-r*.76]],'#fff4ad',r*.21);
  trapLine([[x-r*.08,y-r*.35],[x-r*.08,y+r*.35]],'#ffef88',r*.23);
}
function shopHeader(layout,wardrobe=false) {
  const {left,right,width}=layout;
  clearButtons(); dim(.94);
  shopText(T(wardrobe?'wardrobe':'shop'),left+3,64,width-172,36,'#ffefcf',850,'left');
  if (wardrobe) return;
  const balance=String(coins()), bw=Math.min(153,Math.max(95,balance.length*14+56));
  shopBox(right-bw,25,bw,48,24,'#514032');
  shopCoin(right-bw+26,49,13);
  shopText(balance,right-bw/2+17,57,bw-49,23,'#ffe9a7',800);
  const u=shopTab==='upgrades';
  shopBox(left,91,width,58,18,'#49362c');
  for(const [i,id,key] of [[0,'shopUp','upgrades'],[1,'shopLooks','looks']]){
    const x=left+width*(.25+i*.5), chosen=i===0?u:!u;
    if(chosen)shopBox(x-width/4+4,95,width/2-8,50,14,'#ffdf95');
    buttons.push({id,x,y:120,w:width/2-4,h:56,label:T(key)});
    shopText(T(key),x,127,width/2-21,22,chosen?'#382619':'#f9e9d3',800);
  }
}
// Display the actual in-game drawing on a small china plate. Never apply
// a preview by changing save.skin, even for an instant.
function shopPortrait(id,x,y,r) {
  biomeEllipse(x,y+r+9,r*1.41,12,'#c7a576');
  biomeEllipse(x,y+r+4,r*1.52,16,'#a8b8b2');
  biomeEllipse(x,y+r,r*1.52,16,'#fffdf0');
  biomeEllipse(x,y+r,r*1.30,11,'#7ca49f');
  biomeEllipse(x,y+r,r*1.25,10,'#eee4cd');
  biomeEllipse(x,y+r,r*.94,7,'#c5ad8d');
  drawTefa(ctx,x,y,r,{hp:{cur:4,max:4},t:tGame});
  drawWornSkin(id,x,y,r);
}
function shopBuyButton(center,y,w,price) {
  const verb=T('buy'), amount=String(price), label=verb+'  ● '+amount;
  const font='800 21px system-ui, sans-serif';
  ctx.font=font;
  const numW=Math.min(w*.44,ctx.measureText(amount)?.width || amount.length*14);
  const verbW=Math.min(w-numW-49,ctx.measureText(verb)?.width || 80);
  const coinX=center+(verbW-numW)/2;
  shopBox(center-w/2,y-26,w,52,14,'#ffc347');
  shopText(verb,coinX-20,y+7,verbW,21,'#36210d',800,'right');
  shopCoin(coinX,y-1,11);
  shopText(amount,coinX+20,y+7,numW,21,'#36210d',800,'left');
  buttons.push({id:'buy',x:center,y,w,h:52,label});
}
function shopPanel(layout,skin,title,detail,action,label) {
  const {left,width}=layout, center=left+width*.705, textW=width*.535;
  const bg=ctx.createLinearGradient(0,164,0,350);
  bg.addColorStop(0,'#fff3d4');bg.addColorStop(1,'#f2d5a5');
  shopBox(left,166,width,188,20,'#986239');
  shopBox(left,162,width,188,20,bg);
  shopPortrait(skin,left+width*.22,269,54);
  shopText(title,center,203,textW,25,'#392417',850);
  // Long upgrade descriptions can wrap without moving the purchase target.
  ctx.font='600 17px system-ui, sans-serif';
  const lines=[''];
  for(const word of detail.split(' ')) {
    const line=lines[lines.length-1], next=line?line+' '+word:word;
    if(line && ctx.measureText(next)?.width>textW && lines.length<3)lines.push(word);
    else lines[lines.length-1]=next;
  }
  lines.forEach((s,i)=>shopText(s,center,242+(i-(lines.length-1)/2)*19,textW,17,'#694c33',600));
  if(action){
    const w=Math.min(234,textW),y=305;
    shopBox(center-w/2,y-23,w,53,15,action==='unequipShop'?'#ad8b63':'#c27a1b');
    if(action==='buy') shopBuyButton(center,y,w,label);
    else button(action,center,y,w,52,label,'',false,action==='unequipShop'?'neutral':undefined,21);
  } else {
    shopBox(center-textW/2,280,textW,51,13,'#e0c397');
    shopText(label,center,312,textW-14,18,'#5b402a',750);
  }
}
function shopItem(layout,i,id,label,sub,selected) {
  const {left,cell}=layout, x=left+cell/2+(cell+10)*(i%3),y=449+Math.floor(i/3)*99;
  buttons.push({id,x,y,w:cell,h:90,label,sub});
  shopBox(x-cell/2,y-43,cell,90,14,selected?'#bf7921':'#9d8064');
  shopBox(x-cell/2,y-45,cell,89,14,selected?'#ffe19b':'#f6ead3');
  if(selected) {
    ctx.strokeStyle='#ffb52e';ctx.lineWidth=4;ctx.stroke();
  }
  return {x,y};
}
function shopPrice(x,y,price) {
  const text=String(price), w=Math.min(75,text.length*11.8);
  shopCoin(x-w/2-4,y-6,9);
  shopText(text,x+12,y,84,19,'#533923',800);
}
function shopRowTitle({left,right,width},heading,detail) {
  shopText(heading,left+2,386,width*.51,21,'#ffeac7',800,'left');
  shopText(detail,right-2,386,width*.47,17,'#f1dab9',650,'right');
}
function cosmeticsShelf(layout) {
  const selected=shopSelected,collection=ownedLooks(),owned=collection.includes(selected);
  const exam=shopExam(),reward=examSkin(exam),prize=selected===reward;
  const items=Object.keys(TAILOR_PRICES), price=TAILOR_PRICES[selected];
  const title=skinName(selected);
  if(selected==='none'){
    shopPanel(layout,selected,title,T('looksOnly'),null,T('previewing'));
  }else if(owned){
    const worn=selected===save.skin;
    shopPanel(layout,selected,title,T(worn?'equipped':'ownedLook'),worn?'unequipShop':'equipShop',T(worn?'takeOff':'equip'));
  }else if(prize){
    shopPanel(layout,selected,title,T('exam.goal',fmtTime(towerParams(exam).par)),null,T('exam.title',exam));
  }else{
    const canBuy=coins()>=price;
    shopPanel(layout,selected,title,T('looksOnly'),canBuy?'buy':null,canBuy?price:T('shortCoins',price-coins()));
  }
  shopRowTitle(layout,T('collection'),T('ownedCount',items.filter(id=>collection.includes(id)).length,items.length));
  items.forEach((id,i)=>{
    const has=collection.includes(id), on=save.skin===id;
    const status=has?T(on?'equipped':'ownedLook'):'● '+TAILOR_PRICES[id];
    const {x,y}=shopItem(layout,i,'offer_'+id,skinName(id),status,id===selected);
    drawSkin(id,x,y-5,1.22);
    if(has) shopText('✓ '+status,x,y+33,layout.cell-10,16,on?'#265c4d':'#526041',800);
    else shopPrice(x,y+33,TAILOR_PRICES[id]);
  });
  const {left,right,width}=layout;
  const status=collection.includes(reward)?T('exam.won'):T('rankForLook',exam);
  const prompt=T(prize?'previewing':'tryLook');
  shopBox(left,709,width,67,13,prize?'#ffe2a0':'#f6ead3');
  if(prize){ctx.strokeStyle='#ffb52e';ctx.lineWidth=4;ctx.stroke();}
  drawSkin(reward,left+38,751,.99);
  shopText(skinName(reward),left+78,737,width-194,19,'#402b1d',800,'left');
  shopText(status,left+78,760,width-194,16,'#6d4a2d',600,'left');
  shopText(prompt,right-57,749,99,16,'#83471a',800);
  buttons.push({id:'offer_'+reward,x:W/2,y:742,w:width,h:67,label:skinName(reward),sub:status});
}
function shopScreen() {
  const layout=shopLayout();
  ctx.save();
  shopHeader(layout);
  if(shopTab==='upgrades')drawUpgradeOffers(layout);else cosmeticsShelf(layout);
  const showWardrobe=shopTab==='looks' && ownedLooks().length>1;
  button(run.finished?'backFinish':'backTitle',showWardrobe?133:W/2,815,204,49,T('back'),'',false,'neutral',21);
  if(showWardrobe)button('wardrobe',347,815,204,49,T('wardrobe'),'',false,'neutral',21);
  ctx.restore();
}
function drawUpgradeOffers(layout) {
  const selected=shopSelected,offer=offerFor(selected),strength=tefaStrength();
  const available=!offer.full&&!offer.locked&&coins()>=offer.price;
  const message=offer.full?T('maxLevel'):offer.locked?T('afterTower',offer.locked):
    available?offer.price:T('shortCoins',offer.price-coins());
  shopPanel(layout,save.skin,T('up.'+selected),T('effect.'+selected),available?'buy':null,message);
  shopRowTitle(layout,T('strength',strength),offer.full?T('maxLevel'):T('afterUpgrade',strength+STRENGTH_WEIGHT[selected]));
  Object.keys(SHOP_BASE).forEach((key,i)=>{
    const offer=offerFor(key), label=T('up.'+key),level=save.up[key];
    const status=offer.full?'✓':offer.locked?T('afterTower',offer.locked):'● '+offer.price;
    const {x,y}=shopItem(layout,i,'offer_'+key,label+' · '+level,status,key===selected);
    drawUpgradeIcon(key,x,y-24,.81);
    if(level>0) shopText('+'+level,x+layout.cell/2-21,y-20,35,15,'#48624b',800);
    shopText(label,x,y+8,layout.cell-10,17,'#38241a',800);
    if(offer.full||offer.locked)shopText(status,x,y+33,layout.cell-10,16,'#745539');
    else shopPrice(x,y+33,offer.price);
  });
  shopText(T('up.'+selected)+' · '+T('level',save.up[selected]),W/2,733,layout.width,21,'#fff0d6',800);
  shopText(T('suggestedStrength',suggestedStrength(save.tower)),W/2,762,layout.width,18,'#d7e4c9',600);
}
expose({ tefaStrength, suggestedStrength });
