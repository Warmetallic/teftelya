'use strict';
// The same fitting panel is used for owned items, awards and the shop.
// A temporary selection changes one slot in the portrait, never the saved outfit.
const LOOKS_PER_PAGE=6;
let collectionOrigin=null, collectionSlot='head', wardrobePick=null, awardPick=null;
let awardTab=false, fittingActive=false;
function ownedLooks(){return [...new Set([...save.skins,...earnedAwards,...Object.values(save.outfit)])].filter(id=>id!=='none');}
function slotLooks(slot){
  const owned=ownedLooks().filter(id=>lookSlot(id)===slot);
  const locked=AWARDS.filter(a=>a.slot===slot && !earnedAwards.includes(a.id)).map(a=>a.id);
  return owned.concat(locked);
}
function slotPageSize(items) {
  // Balance short final pages instead of isolating the last hat.
  return Math.ceil(items.length/Math.ceil(items.length/LOOKS_PER_PAGE));
}
function pickLook(id){
  fittingActive=true;
  if(awardTab)awardPick=id;
  else wardrobePick=id;
  if(['trail','landing'].includes(lookSlot(id)))fittingPose=0;
}
function pickSlot(slot,preferred){
  collectionSlot=slot;
  const items=slotLooks(slot);
  const active=wornLook(slot);
  pickLook(items.includes(preferred)?preferred:active!=='none'?active:items[0]);
}
function showAwards(target) {
  awardTab=true;
  const fallback=AWARDS.find(a=>!earnedAwards.includes(a.id)) || AWARDS[0];
  const id=target || unseenAwards[0] || awardPick || fallback.id;
  pickLook(id);
  // All rewards are visible together. A single write acknowledges them.
  if(unseenAwards.length){
    save.seenAwards=earnedAwards.slice();
    refreshAwards();
    persist();
  }
}
function openWardrobe(awards=false,selectedAward=null) {
  collectionOrigin={screen:state,pose:fittingPose};
  state='wardrobe';fittingPose=0;
  refreshAwards();
  awardTab=false;awardPick=null;
  const start=save.skin!=='none'?save.skin:ownedLooks()[0]||AWARDS[0].id;
  pickSlot(lookSlot(start),start);
  if(awards) {
    const fresh=collectionOrigin.screen==='finish' ? run.awards?.find(id=>unseenAwards.includes(id)) : null;
    showAwards(AWARD_BY_ID.has(selectedAward)?selectedAward:fresh);
  }
}
function closeWardrobe() {
  state=collectionOrigin?.screen||'title';
  fittingPose=collectionOrigin?.pose||0;
  collectionOrigin=null;
}
function collectionTap(id) {
  const active=awardTab?awardPick:wardrobePick;
  if(id==='outfitTab') {
    if(awardTab) {
      awardTab=false;
      pickSlot(lookSlot(awardPick),awardPick);
    }
  } else if(id==='awardTab')showAwards();
  else if(id==='whyLocked')showAwards(active);
  else if(id==='clearOutfit') {equipSkin('none');fittingActive=false;}
  else if(id==='wear') {equipSkin(active);fittingActive=true;}
  else if(id==='removeItem') {removeLook(active);fittingActive=false;}
  else if(id==='skinPrev' || id==='skinNext'){
    const items=slotLooks(collectionSlot);
    const size=slotPageSize(items), page=Math.floor(items.indexOf(wardrobePick)/size);
    pickLook(items[(page+(id==='skinPrev'?-1:1))*size]);
  } else if(id.startsWith('wearItem_'))pickLook(id.slice(9));
  else if(id.startsWith('award_'))pickLook(id.slice(6));
  else if(id.startsWith('slot_'))pickSlot(id.slice(5));
  else if(id==='backShop' || id==='backTitle' || id==='backFinish')closeWardrobe();
  else if(id==='tryPose') fittingPose=(fittingPose+1)%FIT_POSES.length;
  else if(id.startsWith('pose_'))fittingPose=Number(id.slice(5));
}
function drawLookIcon(id,x,y,scale) {
  const slot=lookSlot(id);
  if(slot==='trail'||slot==='landing')drawFxIcon(id,x,y,scale);
  else drawSkin(id,x,y+(slot==='head'?7:0)*scale,scale);
}
function goldCup(x,y,s=1) {
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  const edge='#73381c';
  for(const sign of [-1,1]){
    ctx.beginPath();ctx.moveTo(sign*8,-8);ctx.lineTo(sign*15,-8);
    ctx.quadraticCurveTo(sign*15,2,sign*6,2);
    ctx.strokeStyle=edge;ctx.lineWidth=5;ctx.stroke();
    ctx.strokeStyle='#ffcb53';ctx.lineWidth=2.6;ctx.stroke();
  }
  ctx.beginPath();ctx.moveTo(-10,-11);ctx.lineTo(10,-11);
  ctx.quadraticCurveTo(10,4,2,5);ctx.lineTo(2,9);ctx.lineTo(8,10);
  ctx.lineTo(8,13);ctx.lineTo(-8,13);ctx.lineTo(-8,10);ctx.lineTo(-2,9);
  ctx.lineTo(-2,5);ctx.quadraticCurveTo(-10,4,-10,-11);ctx.closePath();
  trapFinish(trapGradient(-11,10,['#fff1a7','#ffc041','#ed8022']),edge,1.6);
  trapLine([[-7,-8],[-6,-4],[-5,-2]],'#fffcd7',2);
  ctx.restore();
}
function awardButton() {
  const count=unseenAwards.length;
  shopBox(161,20,196,42,14,'#553c2c');
  goldCup(185,41,.85);
  shopText(T('awards'),count?265:274,47,count?115:140,17,'#ffe7b0',800);
  if(count)numberBadge(340,41,count);
  buttons.push({id:'awards',x:259,y:41,w:196,h:42,label:T('awards')});
}
function numberBadge(x,y,count) {
  biomeEllipse(x,y,13,13,'#c7442b');
  shopText(String(count),x,y+5,20,15,'#fff8e6',900);
}
function awardNotice(active) {
  const ids=run.awards?.filter(id=>unseenAwards.includes(id));
  if(!ids?.length)return;
  shopBox(43,9,394,48,15,'#ffdea0');
  drawLookIcon(ids[0],76,33,.86);
  const more=ids.length>1?'  +'+(ids.length-1):'';
  const label=T('look.new')+' · '+skinName(ids[0])+more;
  shopText(label,250,39,276,18,'#4d2818',800);
  shopText('›',416,41,20,27,'#85502a');
  if(active)buttons.push({id:'awards',x:W/2,y:33,w:394,h:48,label});
}
function smallCheck(x,y) {
  biomeEllipse(x,y,11,11,'#246856');
  shopText('✓',x,y+5,16,15,'#fff7dd',900);
}
function tinyLock(x,y) {
  ctx.beginPath();ctx.arc(x,y-2,4.4,Math.PI,0);ctx.lineWidth=2.3;ctx.strokeStyle='#875537';ctx.stroke();
  shopBox(x-6.5,y-2,13,10,3,'#875537');
  biomeEllipse(x,y+2,1.5,1.5,'#fff0c8');
}
function wardrobeScreen(){
  const layout=shopLayout(),{left,right,width}=layout;
  ctx.save();shopHeader(layout,true);
  shopTabs(layout,117,[['outfitTab','wardrobe'],['awardTab','awards']],awardTab?1:0);
  if(!awardTab && unseenAwards.length)numberBadge(right-13,99,unseenAwards.length);
  const id=awardTab?awardPick:wardrobePick, a=AWARD_BY_ID.get(id);
  const owned=!a || earnedAwards.includes(id),on=isWorn(id);
  const fx=['trail','landing'].includes(lookSlot(id));
  const progress=awardStats;
  const info=a ? (awardTab || !owned ? T('goal.'+a.key) : T('awards')+' · '+T('award.'+a.key)) : examNumber(id)?T('exam.title',examNumber(id))+' · S':T(on?'equipped':'ownedLook');
  const action=owned?(on?'removeItem':'wear'):awardTab?null:'whyLocked';
  const label=owned ? T(fx?(on?'look.stop':'look.use'):(on?'takeOff':'equip')) :
    awardTab ? Math.min(a.goal,progress[a.key])+' / '+a.goal : T('look.locked');
  shopPanel(layout,fittingActive?id:null,skinName(id),info,action,label);
  if(awardTab)drawAchievements(layout,progress);
  else drawSlots(layout);
  const back=collectionOrigin?.screen==='shop'?'backShop':collectionOrigin?.screen==='finish'?'backFinish':'backTitle';
  button(back,W/2,814,193,52,T('back'),'',false,'neutral',21);
  ctx.restore();
}
function drawSlots(layout) {
  const {left,width,right,cell}=layout,sw=(width-24)/5;
  SLOTS.forEach((slot,i)=>{
    const x=left+sw/2+i*(sw+6),id=wornLook(slot),active=slot===collectionSlot;
    shopBox(x-sw/2,380,sw,78,13,active?'#317468':'#54382d');
    if(active){ctx.strokeStyle='#6fcbb6';ctx.lineWidth=2;ctx.stroke();}
    if(id==='none'){
      biomeEllipse(x,404,15,15,active?'#275b50':'#412a22');
      shopText('+',x,411,22,22,'#fde1b4');
    }else{
      shopBox(x-31,385,62,38,10,'#fff1da');
      drawLookIcon(id,x,404,.75);
    }
    shopText(T('slot.'+slot),x,446,sw-6,16,'#fff2d6',750);
    buttons.push({id:'slot_'+slot,x,y:419,w:sw,h:78,label:T('slot.'+slot)});
  });
  const list=slotLooks(collectionSlot),size=slotPageSize(list);
  const page=Math.floor(list.indexOf(wardrobePick)/size),pages=Math.ceil(list.length/size);
  const items=list.slice(page*size,(page+1)*size);
  items.forEach((id,i)=>{
    const row=Math.floor(i/3), columns=Math.min(3,items.length-row*3);
    const x=W/2+((i%3)-(columns-1)/2)*(cell+10),y=items.length>3 ? 513+row*94 : 560;
    const h=items.length>3 ? 85:130;
    const picked=wardrobePick===id, has=!AWARD_BY_ID.has(id)||earnedAwards.includes(id);
    collectionCard(x,y,cell,h,picked);
    drawLookIcon(id,x,y-(h>90?12:9),h>90?1.32:1.04);
    shopText(skinName(id),x,y+(h>90?39:33),cell-12,16,'#492d1d',750);
    if(isWorn(id))smallCheck(x+cell/2-16,y-h/2+16);
    if(!has)tinyLock(x+cell/2-16,y-h/2+16);
    buttons.push({id:'wearItem_'+id,x,y,w:cell,h,label:skinName(id)});
  });
  drawWardrobePoses(layout,fittingActive?wardrobePick:null);
  if(pages>1) {
    if(page>0)button('skinPrev',left+27,814,54,52,'‹','',false,'dim',28);
    if(page+1<pages)button('skinNext',right-27,814,54,52,'›','',false,'dim',28);
    shopText((page+1)+'/'+pages,right-86,820,55,17,'#ffe2b0');
  }
}
function collectionCard(x,y,w,h,selected) {
  shopBox(x-w/2,y-h/2+3,w,h,14,selected?'#164b42':'#865539');
  shopBox(x-w/2,y-h/2,w,h,14,selected?'#fff1c8':'#ffefd8');
  if(selected){ctx.strokeStyle='#52b7a3';ctx.lineWidth=3.5;ctx.stroke();}
}
function drawAchievements({left,width,cell},stats){
  shopText(T('award.'+AWARD_BY_ID.get(awardPick).key),left,398,width*.56,20,'#ffe3bd',800,'left');
  shopText(T('category.'+lookSlot(awardPick)),left+width,398,width*.42,17,'#ffdda0',700,'right');
  AWARDS.forEach((a,i)=>{
    const x=left+cell/2+(cell+10)*(i%3),y=451+Math.floor(i/3)*94;
    const done=earnedAwards.includes(a.id),value=Math.min(a.goal,stats[a.key]);
    collectionCard(x,y,cell,84,awardPick===a.id);
    drawLookIcon(a.id,x,y-20,.89);
    if(done)smallCheck(x+cell/2-16,y-26);
    else tinyLock(x+cell/2-16,y-26);
    shopText(T('award.'+a.key),x,y+12,cell-12,17,'#48291a',800);
    const activeLabel=['trail','landing'].includes(a.slot)?'look.active':'equipped';
    if(done)shopText(T(isWorn(a.id)?activeLabel:'look.unlocked'),x,y+32,cell-15,16,'#1d604c',750);
    else {
      const w=cell-71,px=x-cell/2+11;
      shopBox(px,y+23,w,8,4,'#dfc39a');
      if(value)shopBox(px,y+23,w*value/a.goal,8,4,'#36836d');
      shopText(value+'/'+a.goal,x+cell/2-9,y+32,47,15,'#6a4328',800,'right');
    }
    buttons.push({id:'award_'+a.id,x,y,w:cell,h:84,label:T('award.'+a.key),sub:skinName(a.id)});
  });
}
