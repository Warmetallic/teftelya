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
let shopTab='upgrades', shopSelected='meat';
const SHOP_LOOKS = Object.keys(TAILOR_PRICES);
const FIT_POSES = ['look.jump','berserk','look.last'];
let shopShelf=0, prizePage=0, fittingPose=0;
function selectShelf(index, page=0) {
  shopShelf=index;
  prizePage=page;
  shopSelected=index===2 ? examSkin((page*LOOKS_PER_PAGE+1)*5) : SHOP_LOOKS[index*LOOKS_PER_PAGE];
}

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
  refreshAwards();persist();sfx.buy();return true;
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
  else shopSelected=[save.skin,...Object.values(save.outfit)].find(id=>Object.hasOwn(TAILOR_PRICES,id)) || 'sprout';
  fittingPose=0;
  shopShelf=SHOP_LOOKS.indexOf(shopSelected)>=LOOKS_PER_PAGE ? 1 : 0;
  state='shop';
}
function shopExam() {
  const n=tower.tp.N;
  return run.finished && isExamTower(n) ? n : Math.ceil(save.tower/5)*5;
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
  clearButtons();
  const {x0,y0,x1,y1}=fieldBounds();
  const wall=ctx.createLinearGradient(0,0,0,H);
  wall.addColorStop(0,'#49241f');wall.addColorStop(.52,'#341d1a');wall.addColorStop(1,'#211513');
  ctx.fillStyle=wall;ctx.fillRect(x0,y0,x1-x0,y1-y0);
  // Scalloped shop awning, centred on the counter even in a short iframe.
  const stripe=width/12, canopy=Math.max(-23,y0);
  for(let i=Math.floor((x0-left)/stripe);i<(x1-left)/stripe;i++){
    const x=left+i*stripe;
    shopBox(x,canopy-20,stripe+.5,42-canopy,11,i%2?'#a23229':'#c88650');
    shopBox(x,canopy-24,stripe+.5,42-canopy,11,i%2?'#da5840':'#ffe1a3');
  }
  shopText(T(wardrobe?'look.all':'shop'),left+3,68,width-172,34,'#fff1d2',850,'left');
  if(wardrobe) {
    if(awardTab) {
      goldCup(right-94,55,1.08);
      shopText(earnedAwards.length+' / '+AWARDS.length,right-38,63,69,22,'#ffdf95',800);
    }else if(save.skin!=='none') button('clearOutfit',right-74,55,148,45,T('look.reset'),'',false,'dim',17);
    return;
  }
  const balance=String(coins()), bw=Math.min(153,Math.max(95,balance.length*14+56));
  if(unseenAwards.length) {
    const x=right-bw-42;
    shopBox(x-29,32,58,46,17,'#684431');
    goldCup(x-3,55,.91);numberBadge(x+20,37,unseenAwards.length);
    buttons.push({id:'awards',x,y:55,w:58,h:46,label:T('awards')});
  }
  shopBox(right-bw,32,bw,46,23,'#2d1714');
  shopCoin(right-bw+26,54,13);
  shopText(balance,right-bw/2+17,62,bw-49,23,'#ffe9a7',800);
  shopTabs(layout,117,[['shopUp','upgrades'],['shopLooks','looks']],shopTab==='upgrades'?0:1);
}
function shopTabs({left,width},y,choices,selected) {
  const main=choices.length===2, h=main?56:52, w=width/choices.length;
  shopBox(left,y-h/2,width,h,16,'#231312');
  choices.forEach(([id,key],i)=>{
    const x=left+w*(i+.5),active=i===selected;
    if(active)shopBox(x-w/2+3,y-h/2+3,w-6,h-6,13,main?'#ffde95':'#317468');
    buttons.push({id,x,y,w:w-4,h,label:T(key)});
    shopText(T(key),x,y+7,w-19,main?22:19,active&&main?'#462618':'#fff0d6',800);
  });
}
// A separate menu clock keeps the fitting room alive while a run is suspended.
function fittingSample(index,t) {
  const pose={t,hp:{cur:4,max:4}};
  let lift=0;
  if(index===0) {
    const u=Math.min(1,t%1.85/1.26);
    lift=4*u*(1-u);
    const squash=.10*Math.max(0,1-lift*4)*Math.max(0,1-Math.abs(t%1.85-1.26)*7)-.055*lift;
    pose.sx=1+squash;pose.sy=1-squash;pose.tilt=.115*Math.sin(2*Math.PI*u);
  } else if(index===1)pose.berserk=true;
  else if(index===2)pose.hp.cur=1;
  return {pose,lift};
}
function shopPortrait(id,x,interactive) {
  const mode=interactive?fittingPose:-1,t=performance.now()/1000;
  const {pose,lift}=fittingSample(mode,t);
  const feet=interactive?299:321;
  const r=interactive?[44,43,38][mode]:53;
  const y=feet-r-lift*21;
  biomeEllipse(x,feet+8,78,13,'#c7a576');
  biomeEllipse(x,feet+4,78,15,'#99b6b1');
  biomeEllipse(x,feet,78,15,'#fffdf0');
  biomeEllipse(x,feet,68,11,'#61978e');
  biomeEllipse(x,feet,65,9,'#ede2c9');
  biomeEllipse(x,feet,r*(.96-.3*lift),6,'#c5ad8d');
  const outfit=previewOutfit(id);
  if(mode===0)drawFittingFx(outfit,x,feet,r,lift,t);
  drawTefa(ctx,x,y,r,pose);
  drawOutfit(outfit,x,y,r,pose);
  if(!interactive)return;
  shopBox(x-76,322,152,34,17,'#77442f');
  const label=T(FIT_POSES[mode]);
  shopText(label,x-7,345,114,17,'#fff5dc',750);
  shopText('›',x+60,346,15,23,'#ffda82',850);
  buttons.push({id:'tryPose',x,y:260,w:170,h:200,label});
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
function shopPanel(layout,skin,title,detail,action,label,interactive=true) {
  const {left,width}=layout, center=left+width*.705, textW=width*.535;
  const bg=ctx.createLinearGradient(0,154,0,364);
  bg.addColorStop(0,'#fff3d4');bg.addColorStop(1,'#f2d5a5');
  shopBox(left,158,width,210,20,'#986239');
  shopBox(left,154,width,210,20,bg);
  ctx.save();ctx.clip();
  shopPortrait(skin,left+width*.219,interactive);
  ctx.restore();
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
    const w=Math.min(234,textW),y=311;
    shopBox(center-w/2,y-23,w,53,15,action==='unequipShop'?'#ad8b63':'#c27a1b');
    if(action==='buy') shopBuyButton(center,y,w,label);
    else button(action,center,y,w,52,label,'',false,action==='unequipShop'?'neutral':undefined,21);
  } else {
    shopBox(center-textW/2,285,textW,51,13,'#e0c397');
    shopText(label,center,317,textW-14,18,'#5b402a',750);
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
  shopText(heading,left+2,393,width*.51,21,'#ffeac7',800,'left');
  shopText(detail,right-2,393,width*.47,17,'#f1dab9',650,'right');
}
function lookCard(layout,i,id,selected,has) {
  const {left,cell}=layout, x=left+cell/2+(cell+10)*(i%3),y=500+Math.floor(i/3)*130;
  const n=examNumber(id), on=isWorn(id), name=skinName(id);
  const status=has?T(on?'equipped':'ownedLook'):n?T('tower')+' '+n+' · S':'● '+TAILOR_PRICES[id];
  buttons.push({id:'offer_'+id,x,y,w:cell,h:119,label:name,sub:status});
  shopBox(x-cell/2,y-56,cell,119,15,selected?'#164b42':'#865539');
  shopBox(x-cell/2,y-59,cell,118,15,selected?'#fff1c8':'#ffefd8');
  if(selected){ctx.strokeStyle='#52b7a3';ctx.lineWidth=4;ctx.stroke();}
  // Give the silhouette its own clear space above the name and price.
  drawSkin(id,x,y-17,1.18);
  shopText(name,x,y+21,cell-14,17,'#48291a',800);
  if(has) shopText('✓ '+status,x,y+46,cell-13,16,on?'#176354':'#54603b',800);
  else if(n) shopText(status,x,y+46,cell-13,16,'#874822',750);
  else shopPrice(x,y+47,TAILOR_PRICES[id]);
}
function examShortcut({left,right,width},id,selected,owned) {
  const status=owned?T('exam.won'):T('rankForLook',examNumber(id));
  shopBox(left,708,width,66,15,selected?'#ffde95':'#f6ead3');
  drawSkin(id,left+38,750,.95);
  shopText(skinName(id),left+78,735,width-194,19,'#402b1d',800,'left');
  shopText(status,left+78,758,width-194,16,'#6d4a2d',600,'left');
  shopText(T(selected?'previewing':'tryLook'),right-57,748,100,16,'#83471a',800);
  buttons.push({id:'offer_'+id,x:W/2,y:741,w:width,h:66,label:skinName(id),sub:status});
}
function cosmeticsShelf(layout) {
  const selected=shopSelected,collection=ownedLooks(),owned=collection.includes(selected);
  const n=examNumber(selected),price=TAILOR_PRICES[selected],title=skinName(selected);
  if(selected==='none'){
    shopPanel(layout,selected,save.skin==='none'?title:T('look.all'),T('looksOnly'),null,T('previewing'));
  }else if(owned){
    const worn=isWorn(selected);
    shopPanel(layout,selected,title,T(worn?'equipped':'ownedLook'),worn?'unequipShop':'equipShop',T(worn?'takeOff':'equip'));
  }else if(n){
    shopPanel(layout,selected,title,T('exam.goal',fmtTime(towerParams(n).par)),
      canRetakeExam(n)?'shopRetake':null,canRetakeExam(n)?T('replay.open'):T('exam.title',n));
  }else{
    const canBuy=coins()>=price;
    shopPanel(layout,selected,title,T('looksOnly'),canBuy?'buy':null,canBuy?price:T('shortCoins',price-coins()));
  }
  shopTabs(layout,404,[['looksBasic','shelf.basic'],['looksSpecial','shelf.special'],['looksPrizes','shelf.prizes']],shopShelf);
  if(shopShelf<2) {
    const start=shopShelf*LOOKS_PER_PAGE;
    SHOP_LOOKS.slice(start,start+LOOKS_PER_PAGE).forEach((id,i)=>lookCard(layout,i,id,id===selected,collection.includes(id)));
    const reward=examSkin(shopExam());
    examShortcut(layout,reward,selected===reward,collection.includes(reward));
  } else {
    // All unique styles, then successive editions as the player progresses.
    const count=Math.max(EXAM_STYLES.length,Math.ceil(save.tower/5)),pages=Math.ceil(count/LOOKS_PER_PAGE);
    const start=prizePage*LOOKS_PER_PAGE;
    for(let i=0;i<LOOKS_PER_PAGE && i+start<count;i++){
      const id=examSkin(5*(start+i+1));
      lookCard(layout,i,id,id===selected,collection.includes(id));
    }
    if(prizePage>0)button('prizesPrev',layout.left+40,741,80,56,'‹','',false,'dim',32);
    if(prizePage+1<pages)button('prizesNext',layout.right-40,741,80,56,'›','',false,'dim',32);
    shopText(T('shelf.rewards')+'   '+(prizePage+1)+' / '+pages,W/2,748,layout.width-180,20,'#ffefcc',750);
  }
}
function shopScreen() {
  const layout=shopLayout();
  ctx.save();
  shopHeader(layout);
  if(shopTab==='upgrades')drawUpgradeOffers(layout);else cosmeticsShelf(layout);
  const showWardrobe=shopTab==='looks';
  const half=(layout.width-12)/2;
  button(run.finished?'backFinish':'backTitle',showWardrobe?layout.left+half/2:W/2,814,half,53,T('back'),'',false,'neutral',21);
  if(showWardrobe)button('wardrobe',layout.right-half/2,814,half,53,T('wardrobe'),'',false,'neutral',21);
  ctx.restore();
}
function drawUpgradeOffers(layout) {
  const selected=shopSelected,offer=offerFor(selected),strength=tefaStrength();
  const available=!offer.full&&!offer.locked&&coins()>=offer.price;
  const message=offer.full?T('maxLevel'):offer.locked?T('afterTower',offer.locked):
    available?offer.price:T('shortCoins',offer.price-coins());
  shopPanel(layout,save.skin,T('up.'+selected),T('effect.'+selected),available?'buy':null,message,false);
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
  const level=T('level',save.up[selected])+(offer.full?'':' → '+(save.up[selected]+1));
  shopText(T('up.'+selected)+' · '+level,W/2,733,layout.width,21,'#fff0d6',800);
  shopText(T('suggestedStrength',suggestedStrength(save.tower)),W/2,762,layout.width,18,'#d7e4c9',600);
}
expose({ tefaStrength, suggestedStrength });
