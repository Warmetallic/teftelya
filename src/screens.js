'use strict';
// ---------- экраны и кнопки: титул, смерть, финиш, пауза, заглушка рекламы, загрузка ----------
const buttons = []; // кнопки текущего кадра: { id, x, y, w, h, label, sub, ad }
const RANK_COLOR = { S: '#ffe08a', A: '#8ff0a4', B: '#9ad0ff', C: '#e6e6e6', D: '#ff9a8a' };
function clearButtons() { buttons.length = 0; }
function hitButton(x, y) { for (const b of buttons) if (Math.abs(x - b.x) <= b.w / 2 && Math.abs(y - b.y) <= b.h / 2) return b; return null; }
function dim(alpha) { const b = fieldBounds(); ctx.fillStyle = `rgba(20,12,8,${alpha})`; ctx.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); }
// Show partial seconds on the exam so that 175.2 s and 175.3 s do not look identical.
// Round elapsed time upwards to avoid showing a missed deadline as an exact tie.
function fmtTime(s, precise=true) {
  const ticks=precise ? Math.ceil(Math.max(0,s)*10) : 10*Math.round(Math.max(0,s));
  const seconds=Math.floor(ticks/10), tenth=ticks%10;
  const fraction=tenth ? (LANG==='en'?'.':',')+tenth : '';
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+fraction;
}
// style: undefined — жёлтая основная; 'neutral' — светлая второстепенная; 'dim' — недоступная
function button(id, x, y, w, h, label, sub, ad, style, fontSize=24) {
  const b = { id, x, y, w, h, label, sub, ad }; buttons.push(b);
  ctx.save();
  ctx.fillStyle = ad ? '#2e7d32' : style === 'neutral' ? '#ece6da' : style === 'dim' ? 'rgba(71,62,53,.94)' : '#f6c343';
  rrect(x - w / 2, y - h / 2, w, h, 14); ctx.fill();
  ctx.fillStyle = ad ? '#fff' : style === 'dim' ? '#ede3d5' : '#1b1410'; ctx.textAlign = 'center';
  if (sub) { ctx.font = '800 22px system-ui, sans-serif'; ctx.fillText((ad ? '▶ ' : '') + label, x, y - 2); ctx.font = '500 13px system-ui, sans-serif'; ctx.globalAlpha = 0.85; ctx.fillText(sub, x, y + 17); }
  else { ctx.font = '800 '+fontSize+'px system-ui, sans-serif'; ctx.fillText(label, x, y + fontSize*.34, w-12); }
  ctx.restore();
  return b;
}
const JOURNAL_TOP=636, JOURNAL_ROWS=3;
let journalRows=[], journalOffset=0, wardrobeIndex=0;
const EXAMS_PER_PAGE = 4;
let missedExams=[], examPage=0;
function refreshJournal() {
  journalRows=Object.keys(save.log).map(Number).sort((a,b)=>b-a);
  missedExams=journalRows.filter(canRetakeExam);
  journalOffset=0;
}
function scrollJournal(delta) {
  journalOffset=clamp(journalOffset+delta,0,Math.max(0,journalRows.length-JOURNAL_ROWS));
}
function drawJournal() {
  if (!journalRows.length) return;
  const left=48, y=JOURNAL_TOP, width=W-left*2;
  ctx.fillStyle='rgba(40,31,25,.94)';rrect(left,y-10,width,140,12);ctx.fill();
  ctx.textAlign='left';ctx.fillStyle='#f2d39d';ctx.font='bold 18px system-ui';
  ctx.fillText(T('journal'),left+17,y+17);
  if (missedExams.length) {
    button('exams',W-left-121,y+11,157,36,T('replay.open')+' ('+missedExams.length+')','',false,undefined,16);
  }
  const visible=journalRows.slice(journalOffset,journalOffset+JOURNAL_ROWS);
  visible.forEach((n,i)=>{
    const entry=save.log[n],line=y+46+i*29;
    ctx.textAlign='center';ctx.fillStyle=RANK_COLOR[entry.r];ctx.font='900 19px system-ui';ctx.fillText(entry.r,left+26,line);
    ctx.textAlign='left';ctx.font='15px system-ui';ctx.fillStyle='#f3ebdb';ctx.fillText(T('tower')+' '+n+' · '+T('theme.'+themeFor(n).id),left+48,line,196);
    if (isExamTower(n) && entry.r==='S') drawSkin(examSkin(n),W-left-96,line-5,.41);
    ctx.textAlign='right';ctx.fillText(fmtTime(entry.t,false),W-left-49,line);
  });
  if (journalRows.length>JOURNAL_ROWS) {
    if(journalOffset>0) button('journalUp',W-left-20,y+38,32,38,'↑','',false,'dim');
    if(journalOffset+JOURNAL_ROWS<journalRows.length) button('journalDown',W-left-20,y+91,32,38,'↓','',false,'dim');
  }
  ctx.textAlign='center';
}
function examTicket(n, y, line, heading, actionWidth=0) {
  const skin=examSkin(n);
  ctx.fillStyle='#efe2c3';rrect(49,y,382,65,10);ctx.fill();
  ctx.strokeStyle='#b79a6e';ctx.lineWidth=1;ctx.setLineDash([3,4]);
  ctx.beginPath();ctx.moveTo(114,y+5);ctx.lineTo(114,y+60);ctx.stroke();ctx.setLineDash([]);
  drawSkin(skin,82,y+38,.96);
  ctx.textAlign='left';ctx.fillStyle='#483b32';ctx.font='bold 18px system-ui';
  ctx.fillText(heading || T('exam.title',n)+' · '+skinName(skin),128,y+26,289-actionWidth);
  ctx.fillStyle='#624e3c';ctx.font='15px system-ui';ctx.fillText(line,128,y+49,288-actionWidth);ctx.textAlign='center';
}
function examsScreen() {
  clearButtons(); dim(.81);
  const available=examOrigin?.target ? [examOrigin.target] : missedExams;
  const pages=Math.ceil(available.length/EXAMS_PER_PAGE), start=examPage*EXAMS_PER_PAGE;
  const list=available.slice(start,start+EXAMS_PER_PAGE);
  const top=H/2-(252+list.length*102+(pages>1?62:0))/2;
  const line=(y,text,size,color,weight=600)=>{
    ctx.textAlign='center';ctx.fillStyle=color;ctx.font=weight+' '+size+'px system-ui';
    ctx.fillText(text,W/2,y,W-56);
  };
  line(top+27,T('replay.title'),36,'#fff4e3',900);
  line(top+67,T('replay.goal'),22,'#ffda80',800);
  line(top+96,T('replay.rules'),18,'#f5ebdc');
  list.forEach((n,i)=>{
    const y=top+122+i*102, skin=examSkin(n);
    ctx.fillStyle='#efe2c3';rrect(32,y,416,90,14);ctx.fill();
    drawSkin(skin,78,y+55,1.16);
    ctx.strokeStyle='#bba27a';ctx.lineWidth=1;ctx.setLineDash([3,5]);
    ctx.beginPath();ctx.moveTo(119,y+9);ctx.lineTo(119,y+81);ctx.stroke();ctx.setLineDash([]);
    ctx.textAlign='left';ctx.fillStyle='#664b35';ctx.font='650 16px system-ui';
    ctx.fillText(T('tower')+' '+n+' · '+save.log[n].r,135,y+23,175);
    ctx.fillStyle='#322119';ctx.font='800 19px system-ui';ctx.fillText(skinName(skin),135,y+49,179);
    ctx.fillStyle='#644c35';ctx.font='600 15px system-ui';
    ctx.fillText(T('chk.time')+' ≤ '+fmtTime(towerParams(n).par),135,y+72,170);
    button('replay_'+n,378,y+45,112,50,T('play'),'',false,undefined,19);
  });
  let y=top+122+list.length*102;
  if (pages>1) {
    if (examPage>0) button('examsPrev',130,y+23,68,46,'←','',false,'dim');
    if (examPage+1<pages) button('examsNext',350,y+23,68,46,'→','',false,'dim');
    line(y+29,(examPage+1)+' / '+pages,18,'#fff4e3');
    y+=62;
  }
  line(y+21,T('replay.free'),17,'#f4dbac');
  line(y+48,T('replay.safe',save.tower),17,'#c7dfbb');
  button('examsBack',W/2,y+102,206,50,T('back'),'',false,'neutral',21);
}
function exitExamLabel() {
  return T(examOrigin?.screen==='shop' ? 'shop' : examOrigin?.screen==='finish' ? 'replay.result' : 'pauseMenu');
}
function ownedLooks() { return [...new Set(['none',...save.skins,save.skin])]; }
const LOOKS_PER_PAGE=6;
let wardrobeFromShop=false;
function openWardrobe() {
  wardrobeFromShop=state==='shop';
  if(!wardrobeFromShop)fittingPose=0;
  wardrobeIndex=Math.max(0,ownedLooks().indexOf(save.skin));
  state='wardrobe';
}
function moveWardrobe(direction) {
  const count=ownedLooks().length;
  const step=count>LOOKS_PER_PAGE?LOOKS_PER_PAGE:1;
  wardrobeIndex=clamp(wardrobeIndex+step*direction,0,count-1);
}
function wardrobeScreen() {
  const layout=shopLayout(), {left,width,cell}=layout;
  ctx.save();
  shopHeader(layout,true);
  const looks=ownedLooks(), id=looks[wardrobeIndex], equipped=id===save.skin;
  const page=Math.floor(wardrobeIndex/LOOKS_PER_PAGE), pages=Math.ceil(looks.length/LOOKS_PER_PAGE);
  const prev=pages>1 ? page>0 : wardrobeIndex>0;
  const next=pages>1 ? page+1<pages : wardrobeIndex+1<looks.length;
  if(prev) button('skinPrev',left+34,114,68,55,'‹','',false,'dim',32);
  if(next) button('skinNext',left+width-34,114,68,55,'›','',false,'dim',32);
  const location=pages>1?(page+1)+' / '+pages:(wardrobeIndex+1)+' / '+looks.length;
  shopText(T('collection')+'   '+location,W/2,121,width-160,21,'#ffeac7');
  const source=examNumber(id)? T('exam.title',examNumber(id))+' · S' : T('looksOnly');
  const action=equipped?null:'wear';
  const label=equipped?'✓ '+T('equipped'):T(id==='none'?'takeOff':'equip');
  shopPanel(layout,id,skinName(id),source,action,label);
  shopRowTitle(layout,T('ownedLook'),T('shelf.rewards')+'   S × '+looks.filter(examNumber).length);
  const start=page*LOOKS_PER_PAGE;
  looks.slice(start,start+LOOKS_PER_PAGE).forEach((item,i)=>{
    const exam=examNumber(item);
    const name=skinName(item), sub=exam?T('tower')+' '+exam+' · S':name;
    const {x,y}=shopItem(layout,i,'wearItem_'+(start+i),name,sub,item===id);
    if(item==='none')drawTefa(ctx,x,y-13,22,{hp:{cur:4,max:4},t:tGame});
    else drawSkin(item,x,y-6,1.16);
    shopText(sub,x,y+32,cell-12,16,'#4e372a',750);
    if(item===save.skin){
      biomeEllipse(x+cell/2-18,y-28,12,12,'#2c7260');
      shopText('✓',x+cell/2-18,y-22,19,16,'#fff9e8',900);
    }
  });
  drawWardrobePoses(layout,id);
  button(wardrobeFromShop?'backShop':'backTitle',W/2,805,213,55,T('back'),'',false,'neutral',22);
  ctx.restore();
}

// Render the selected outfit at play size, including a changing silhouette.
// These poses are cosmetic and never run gameplay or consume power.
function drawWardrobePoses({left,width},id) {
  shopBox(left,615,width,144,18,'#49362c');
  const t=performance.now()/1000;
  const lift=15*fittingSample(0,t).lift;
  const poses=[
    ['look.jump',26,686-lift,{sx:.94,sy:1.06,tilt:.14}],
    ['berserk',32,681,{berserk:true}],
    ['look.last',26,686,{hp:{cur:1,max:4}}],
  ];
  ctx.save();ctx.clip();
  poses.forEach(([label,r,y,pose],i)=>{
    const x=left+width*(i+.5)/3;
    buttons.push({id:'pose_'+i,x,y:687,w:width/3-4,h:140,label:T(label)});
    if(i===fittingPose)shopBox(x-width/6+4,619,width/3-8,136,14,'#2a6054');
    biomeEllipse(x,713,31,5,'#352219');
    drawTefa(ctx,x,y,r,{t,...pose});
    drawPosedSkin(id,x,y,r,pose);
    shopText(T(label),x,743,width/3-14,16,'#ffeac7');
  });
  ctx.restore();
}

function titleScreen() {
  clearButtons(); dim(0.6);
  const playY = H / 2, playHeight = 60;
  const debut = towerMilestones().find(u => u.tower === tower.tp.N);
  const hints = [T(touchHints?'thumbHint':'hint1'), T(touchHints?'hint2':'powerKeys'), T('hint.' + (debut ? debut.type : tower.tp.theme))];
  if (tower.tp.N<=4) hints.splice(1,0,T('jumpLesson'));
  const modifier = modifiersText(tower.tp);
  const lineHeight = 28;
  const lastHintY = playY - 66 - (modifier ? lineHeight : 0);
  const firstHintY = lastHintY - (hints.length - 1) * lineHeight;
  const titleY = firstHintY - 120;
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.font = '900 56px system-ui, sans-serif'; ctx.fillText(T('tower') + ' ' + tower.tp.N, W / 2, titleY);
  ctx.font = '600 22px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillText(T('theme.' + tower.tp.theme) + (tower.tp.exam ? ' · '+T('exam') : ''), W / 2, titleY + 36, W-30);
  if (save.cp) { ctx.fillStyle = '#8ff0a4'; ctx.font = '600 18px system-ui, sans-serif'; ctx.fillText(T('checkpoint', save.cp), W / 2, titleY + 64); }
  ctx.fillStyle='#d7e4c9';ctx.font='600 17px system-ui';
  ctx.fillText(T('strength',tefaStrength())+'   ·   '+T('suggestedStrength',suggestedStrength(tower.tp.N)),W/2,firstHintY-30,W-32);
  ctx.fillStyle='rgba(255,255,255,0.85)';ctx.font='500 19px system-ui';
  hints.forEach((line, i) => ctx.fillText(line, W / 2, firstHintY + i * lineHeight, W - 32));
  if (modifier) {
    const paragraphBottom = lastHintY + (ctx.measureText(hints[hints.length - 1])?.actualBoundingBoxDescent ?? 4);
    const gapCenter = (paragraphBottom + playY - playHeight / 2) / 2;
    ctx.fillStyle = '#ffe08a'; ctx.font = '700 16px system-ui';
    const ink = ctx.measureText(modifier);
    const baseline = gapCenter + ((ink?.actualBoundingBoxAscent ?? 12) - (ink?.actualBoundingBoxDescent ?? 3)) / 2;
    ctx.fillText(modifier, W / 2, baseline, W - 32);
  }
  button('play', W / 2, playY, 260, playHeight, T(runInMenu ? 'resumeTower' : 'play'), '', false);
  const upcoming = towerMilestones().find(u => u.tower > tower.tp.N);
  if (upcoming) {
    ctx.font = '600 17px system-ui'; ctx.fillStyle = '#ffe4a3';
    ctx.fillText(T('until.' + upcoming.type, upcoming.tower - tower.tp.N), W / 2, playY + 62, W - 32);
  }
  const examN = Math.ceil(tower.tp.N/5)*5;
  examTicket(examN,551,tower.tp.exam ? T('exam.goal',fmtTime(tower.tp.par)) : T('exam.rule'),
    tower.tp.exam ? T('exam.prize',skinName(examSkin(examN))) : undefined);
  drawJournal();
  const hasLooks=save.skins.length || save.skin!=='none';
  button('shop',hasLooks?143:W/2,806,184,43,T('shop'),'',false,'neutral',19);
  if (hasLooks) button('wardrobe',337,806,184,43,T('wardrobe'),'',false,'neutral',19);
  button('sound',83,41,134,37,T(soundEnabled?'soundOn':'soundOff'),'',false,'dim',15);
  button('language',W-62,41,100,37,({ru:'Русский',en:'English',tr:'Türkçe'})[LANG],'',false,'dim',15);
  if (!biomePreview()) {
    const account = YG.authorized === false ? T('cloud.guest')+' · ' : '';
    const status = T('cloud.'+(YG.isMock ? 'local' : cloudStatus));
    ctx.fillStyle = '#ece6da'; ctx.font = '600 16px system-ui';
    ctx.fillText(account+status, W/2, 94, W-30);
  }
}
function deadScreen(active) {
  clearButtons(); dim(0.72);
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.font = '900 64px system-ui, sans-serif'; ctx.fillText(T('fell'), W / 2, H * 0.28);
  ctx.font = '600 22px system-ui, sans-serif'; ctx.fillStyle = '#ff7a6b'; ctx.fillText(T('die.' + run.reason), W / 2, H * 0.28 + 44);
  ctx.font = '500 20px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.85)';
  if (run.replay) {
    ctx.fillText(T('replay.dead'),W/2,348,W-44);
    examTicket(tower.tp.N,388,T('replay.free'),skinName(examSkin(tower.tp.N)));
    if (active) {
      button('restart',W/2,528,290,58,T('replay.again'),'',false);
      button('exitExam',W/2,606,240,50,exitExamLabel(),'',false,'neutral',20);
    }
    return;
  }
  [T('runCoins') + ': ' + run.runCoins + (run.usedDouble ? '  ×2' : ''), T('total') + ': ' + coins()].forEach((l, i) => ctx.fillText(l, W / 2, H * 0.28 + 90 + i * 30));
  if (!active) return;
  let y = H * 0.56;
  if (!run.usedContinue) { button('continue', W / 2, y, 300, 60, T('continueAd'), T('forAd'), true); y += 76; }
  if (run.cp > 0) { button('cp', W / 2, y, 300, 60, T('fromCp'), T('checkpoint', run.cp), false); y += 76; }
  button('restart', W / 2, y, 300, 60, T('restart'), '', false, run.cp > 0 ? 'neutral' : undefined);
  button('home', W / 2, y + 71, 204, 48, T('pauseMenu'), '', false, 'dim', 20);
}
function finishScreen(active) {
  clearButtons(); dim(0.78);
  const N = tower.tp.N, rt = run.rating, tp = tower.tp;
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  const recovered=tp.exam && rt.letter!=='S' && save.skins.includes(examSkin(N));
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(T(recovered?'replay.first':run.replay?'exam.title':'towerDone',N),W/2,H*.11,W-36);
  const pop = Math.min(1, tGame * 3); ctx.save(); ctx.translate(W / 2, H * 0.24); ctx.scale(0.5 + pop * 0.5, 0.5 + pop * 0.5); // буква появляется с ударом
  ctx.fillStyle = RANK_COLOR[rt.letter]; ctx.font = '900 120px system-ui, sans-serif'; ctx.fillText(rt.letter, 0, 42); ctx.restore();
  if (run.usedContinue) {
    ctx.fillStyle='#f2c2ac';ctx.font='bold 15px system-ui';
    ctx.fillText(T('rankContinue'),W/2,266,W-36);
  }
  ctx.font = '500 19px system-ui, sans-serif';
  const foodLine=tp.exam ? T('chk.food')+' '+run.foodEaten+' / '+foodTarget(run)+' · S'
    : T('chk.food')+' '+run.foodEaten+' / '+run.foodTotal+' · '+T('foodGoal');
  const rows = [[rt.checks.noDeath, T('chk.noDeath')], [rt.checks.time, T('chk.time') + ' ' + fmtTime(run.time,tp.exam) + ' / ' + fmtTime(tp.par)],
    [rt.checks.food, foodLine]];
  rows.forEach(([ok, l], i) => { ctx.fillStyle = ok ? '#8ff0a4' : 'rgba(255,255,255,0.5)'; ctx.fillText((ok ? '✓ ' : '✗ ') + l, W / 2, H * 0.34 + i * 28); });
  if (run.replay) {
    const won=rt.letter==='S', skin=examSkin(N);
    ctx.font='600 18px system-ui';ctx.fillStyle='#ffe2ab';
    const short=Math.max(0,foodTarget(run)-run.foodEaten);
    ctx.fillText(won ? T('replay.prize') : short ? T('replay.food',short) : T('replay.free'),W/2,402,W-42);
    examTicket(N,443,won?T('exam.won'):T('exam.missed'),skinName(skin));
    if (active) {
      if (!won) button('restart',W/2,584,290,58,T('replay.again'),'',false);
      else if (save.skin!==skin) button('wearReward',W/2,584,290,58,T('equip'),'',false);
      else { ctx.fillStyle='#b5e3a9';ctx.font='bold 22px system-ui';ctx.fillText('✓ '+T('equipped'),W/2,591); }
      button('exitExam',W/2,666,246,52,exitExamLabel(),'',false,'neutral',21);
    }
    return;
  }
  const earnedBeforeDouble = run.usedDouble ? run.runCoins/2 : run.runCoins;
  ctx.fillStyle='#f1e1c9'; ctx.font='16px system-ui';
  ctx.fillText(T('loot')+' +'+(earnedBeforeDouble-run.bonus)+'    '+T('bonus')+(tp.exam?' ×3':'')+' +'+run.bonus,W/2,403,W-32);
  ctx.fillStyle='#ffe08a';ctx.font='bold 22px system-ui';
  ctx.fillText(T('credited')+'  ● '+run.runCoins+(run.usedDouble?'  (×2)':''),W/2,434);
  const unlocked = towerMilestones().find(u => u.tower === N + 1);
  if (unlocked) {
    const y = 482;
    ctx.fillStyle = '#3d3022'; rrect(W / 2 - 150, y - 25, 300, 50, 13); ctx.fill();
    ctx.save();
    if (unlocked.type==='tea' || unlocked.type==='smokehouse') {
      ctx.translate(W/2-117,y+1); ctx.scale(.52,.52);
      drawLatePlatform({type:unlocked.type==='tea'?'teaLift':'damper',w:94,y:0});
    } else if (unlocked.type==='bakery') {
      ctx.translate(W/2-117,y+6); ctx.scale(.8,.8); drawFlourSack({phase:'idle',drop:0,limit:150,y:0});
    } else if (unlocked.type==='choice') {
      ctx.translate(W/2-117,y); toolLine([[0,13],[0,2],[-13,-10]],'#b7ccab',3);
      toolLine([[0,2],[13,-10]],'#ffca76',3); biomeEllipse(13,-10,4,4,'#f2bb63');
    } else if (unlocked.type==='pair') {
      for (const dir of [-1,1]) {ctx.save();ctx.translate(W/2-117+dir*9,y-15);ctx.rotate(dir*.22);ctx.scale(.29,.29);drawCleaver();ctx.restore();}
    } else if (KITCHEN_ART[unlocked.type]) {
      ctx.translate(W/2-117,y); kitchenIcon(unlocked.type);
    } else if (unlocked.type === 'pendulum') {
      ctx.translate(W / 2 - 109, y - 17); ctx.rotate(0.64); ctx.scale(0.43, 0.43); drawCleaver();
    } else if (unlocked.type === 'mallet') {
      ctx.translate(W / 2 - 119, y + 19); ctx.rotate(.25); ctx.scale(.35,.35); drawMalletHead();
    } else if (unlocked.type === 'mousetrap') {
      ctx.translate(W / 2 - 118, y + 11); ctx.scale(0.62, 0.62); drawMousetrap({ phase: 'idle' });
    } else {
      ctx.translate(W / 2 - 116, y + 17); ctx.scale(.48,.48);
      TRAP_DRAW[unlocked.type]({ phase:'active', time:.062, dir:1 });
    }
    ctx.restore();
    ctx.fillStyle = '#ffe4a3'; ctx.font = '700 20px system-ui';
    ctx.fillText(T('unlock.' + unlocked.type), W / 2 + 12, y + 7, 214);
  }
  const ticketY=unlocked ? 522 : 465;
  if(tp.exam) {
    const won=rt.letter==='S' || recovered, skin=examSkin(N);
    examTicket(N,ticketY,T(recovered?'replay.prize':won?'exam.won':'exam.missed'),skinName(skin),110);
    if (!won && active && canRetakeExam(N)) button('exams',369,ticketY+32,105,43,T('replay.open'),'',false,undefined,16);
    if (won && active && save.skin!==skin) button('wearReward',373,ticketY+32,95,39,T('equip'),'',false,undefined,17);
    if (won && save.skin===skin) {
      ctx.fillStyle='#48603e';ctx.textAlign='center';ctx.font='bold 14px system-ui';ctx.fillText('✓ '+T('equipped'),376,ticketY+37,87);
    }
    if (!won) {
      const missing=foodTarget(run)-run.foodEaten;
      ctx.fillStyle='#f6deba';ctx.font='600 17px system-ui';
      ctx.fillText(missing>0 ? T('replay.food',missing) : T('exam.next',N+5),W/2,ticketY+88,W-42);
    }
  } else if(isExamTower(N+1)) {
    examTicket(N+1,ticketY,T('exam.goal',fmtTime(towerParams(N+1).par)),T('exam.next',N+1)+' · '+T('exam.prize',skinName(examSkin(N+1))));
  }
  if (!active) return;
  let y = tp.exam ? ticketY+(rt.letter==='S'?108:132) : (isExamTower(N+1) ? ticketY+108 : unlocked ? 557 : 525);
  if (!run.usedDouble && run.runCoins >= DOUBLE_MIN_COINS) { button('double', W / 2, y, 300, 53, T('doubleAd'), T('forAd'), true); y+=61; }
  button('next', W/2,y,300,52,T('next'),'',false);
  const canShop = firstAffordableUpgrade() || firstAffordableLook();
  if (canShop) button('shop',143,y+59,182,46,T('shop'),'',false,'neutral',20);
  button('home',canShop?337:W/2,y+59,182,46,T('home'),'',false,'dim',20);
}
function pausedScreen(tapToContinue) {
  clearButtons();
  dim(0.6); ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.font = '900 48px system-ui, sans-serif'; ctx.fillText(T('paused'), W / 2, H * 0.45);
  if (tapToContinue) { ctx.font = '800 24px system-ui, sans-serif'; ctx.fillStyle = '#ffe08a'; ctx.fillText(T('tapToContinue'), W / 2, H * 0.53); }
  if (tapToContinue && state === 'play' && tower.tp.exam) {
    const n = tower.tp.N;
    ctx.save();
    ctx.fillStyle = '#30271f'; rrect(49,570,382,107,12); ctx.fill();
    examTicket(n,518,T('exam.title',n),T('exam.prize',skinName(examSkin(n))));
    drawRankProgress(71,608,338);
    ctx.restore();
  }
  if (tapToContinue && state === 'play') {
    button('pauseMenu',W/2,tower.tp.exam?730:544,run.replay?270:220,54,T(run.replay?'replay.exit':'pauseMenu'),'',false,'neutral',run.replay?20:24);
  }
}
function adStubScreen() {
  if (!YG.adStub) return;
  dim(0.85); ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.font = '800 30px system-ui, sans-serif'; ctx.fillText(T('adStub'), W / 2, H * 0.48);
  ctx.font = '500 18px system-ui, sans-serif'; ctx.fillText(YG.adStub.kind, W / 2, H * 0.53);
}
function loadingScreen() {
  beginField(); dim(1); ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '600 22px system-ui, sans-serif'; ctx.fillText(T('loading'), W / 2, H * 0.5);
}
expose({ titleScreen, deadScreen, finishScreen, pausedScreen, adStubScreen, loadingScreen, fmtTime, get buttons() { return buttons; }, hitButton });
