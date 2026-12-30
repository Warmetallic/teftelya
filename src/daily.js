'use strict';
// The daily lobby never owns the campaign. Only an actual attempt suspends it.
// Keep trusted submissions separate from local saves and preview builds.
const dailyGifts = AWARDS.filter(a=>a.key.startsWith('daily'));
let dailyOrigin=null, dailyView=null, dailyPending=null;
function refreshDailyBoard(view) {
  const request = ++view.request;
  const pending = dailyPending?.day===view.course.day ? dailyPending : null;
  view.board={status:'loading',rows:[],mine:null};
  dailyLeaderboard(view.course.day,pending?.cs || 0).then(result=>{
    if (pending && dailyPending===pending && result.status==='ok') dailyPending=null;
    if (view.request===request) {
      view.board=result;
      view.refreshAt=performance.now()+(['ok','guest'].includes(result.status)?15000:3000);
    }
  });
}
function prepareDaily(clock) {
  if (dailyPending && dailyPending.day!==clock.day) dailyPending=null;
  dailyView={course:dailyCourse(clock.day),request:0};
  refreshDailyBoard(dailyView);
}
function openDaily() {
  if (state!=='title') return;
  state='daily';
  prepareDaily(dailyClock());
}
function playDaily() {
  const clock=dailyClock();
  if (!dailyView || dailyView.course.day!==clock.day) {
    returnToDaily(); // show the new course before taking the first jump
    return;
  }
  if (!dailyOrigin) {
    dailyOrigin={restore:suspendTower(),inMenu:runInMenu,offset:journalOffset};
    runInMenu=false;
  }
  startDailyTower(dailyView.course);
  run.dailyTrusted=clock.trusted;
  enterRun('start');
  YG.gameplayStart();
}
function returnToDaily() {
  if (dailyOrigin) {
    dailyOrigin.restore();
    runInMenu=dailyOrigin.inMenu;
    journalOffset=dailyOrigin.offset;
    dailyOrigin=null;
    artPrepare(tower.tp.theme,0).then(artWarmLoop);
  }
  const clock=dailyClock();
  if (dailyView?.course.day!==clock.day) prepareDaily(clock);
  else if (dailyView.board.status!=='loading') refreshDailyBoard(dailyView);
  state='daily';
}
function dailyTap(id) {
  if (id==='daily') return openDaily();
  const result=run.daily && (state==='finish' || state==='dead');
  if (id==='dailyPlay' && (state==='daily' || result)) return playDaily();
  if (id==='dailyHome' && result) return returnToDaily();
  if (id==='dailyWear' && state==='finish' && run.daily && run.awards?.length) return equipSkin(run.awards[0]);
  if (state!=='daily') return;
  if (id==='dailyBack') state='title';
  else if (id==='dailyRefresh') refreshDailyBoard(dailyView);
  else if (id.startsWith('dailyGift_')) openWardrobe(true,id.slice(10));
}

// Competition uses the same fixed physics ticks on slow and fast screens.
// At most 0.25s of catch-up per frame. Longer stalls still count on the clock.
// A pause restarts the sampling interval on the tap to resume, never on focus.
function dailyReady() {
  const clock=dailyClock();
  if (clock.day===run.daily.day) return true;
  clearMovement();
  YG.gameplayStop();
  returnToDaily();
  return false;
}
function advanceDaily(now) {
  if (!run.dailyStarted) { dailyReady(); return; }
  const tick=1/120, dt=Math.max(0,(now-run.dailyTick)/1000);
  run.dailyTick=Math.max(now,run.dailyTick);
  run.dailyLag=(run.dailyLag||0)+Math.max(0,dt-.25);
  run.dailyAccumulator=(run.dailyAccumulator||0)+Math.min(.25,dt);
  while (run.dailyAccumulator+1e-10>=tick && state==='play') {
    run.dailyAccumulator-=tick;
    update(tick);
  }
}
function dailyElapsed() {
  return Math.ceil((run.time+(run.dailyLag||0))*100-1e-7);
}
function completeDailyRun() {
  const clock=dailyClock(), day=run.daily.day, cs=dailyElapsed();
  const ranked=clock.trusted && run.dailyTrusted;
  run.dailyCs=cs;
  run.dailyExpired=clock.day!==day;
  run.dailyPractice=!ranked && !localGame;
  run.awards=[];
  if (!run.dailyExpired && !run.dailyPractice && cs>0) {
    const prev=save.daily[day];
    run.dailyRecord=!prev || cs<prev;
    if (run.dailyRecord) {
      const before=earnedAwards;
      save.daily[day]=cs;
      refreshAwards();
      run.awards=earnedAwards.filter(id=>!before.includes(id));
      persist();
    }
    if (ranked && cs<100000 && dailyView?.course.day===day && !biomePreview()) {
      // Retry an earlier failed write if this attempt was slower.
      dailyPending={day,cs:Math.min(dailyPending?.cs ?? Infinity,cs)};
      refreshDailyBoard(dailyView);
    }
  }
  state='finish';tGame=0;camShake=8;
  if (run.awards.length) sfx.examSkin(); else sfx.finish();
  YG.gameplayStop();
}
function dailyTime(cs) {
  if (cs==null) return '—';
  const mm=Math.floor(cs/6000), ss=String(Math.floor(cs/100)%60).padStart(2,'0');
  return mm+':'+ss+(LANG==='en'?'.':',')+String(cs%100).padStart(2,'0');
}
function dailyRemaining(clock) {
  const seconds=Math.ceil(((clock.day+1)*86400000-clock.now)/1000);
  return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
}
function drawDailyButton() {
  const done=!!save.daily[dailyClock().day];
  shopBox(158,782,164,52,14,'#21655b');
  // Small tear-off calendar with a golden star, or a check after a finish.
  shopBox(171,796,25,26,4,'#ffecb9');
  shopBox(171,794,25,8,3,'#ea7650');
  for(const x of [177,190])shopBox(x,792,3,7,1,'#ffedc8');
  shopText(done?'✓':'★',183.5,818,21,17,done?'#126051':'#b95820',900);
  shopText(T('daily.title'),256,814,112,18,'#fff2d6',850);
  buttons.push({id:'daily',label:T('daily.title'),x:240,y:808,w:164,h:52});
}
function dailyHeader({left,right,width},clock,course) {
  const {x0,y0,x1,y1}=fieldBounds();
  const wall=ctx.createLinearGradient(0,0,0,H);
  wall.addColorStop(0,'#214e48');wall.addColorStop(.42,'#193834');wall.addColorStop(1,'#102321');
  ctx.fillStyle=wall;ctx.fillRect(x0,y0,x1-x0,y1-y0);
  shopText(T('daily.title'),left+2,57,width-172,34,'#fff3d4',900,'left');
  shopText(T('daily.reset'),right-2,33,164,15,'#c1dfcf',600,'right');
  shopText(dailyRemaining(clock),right-2,59,164,23,'#ffd880',850,'right');
  const img=ART_IMG[course.theme], scene=img?.scene || img?.back;
  ctx.save();
  shopBox(left,80,width,149,20,'#414038');ctx.clip();
  if(scene) {
    const h=scene.width*149/width;
    ctx.drawImage(scene,0,(scene.height-h)*.46,scene.width,h,left,80,width,149);
  }
  const fade=ctx.createLinearGradient(left,0,right,0);
  fade.addColorStop(0,'#211613f7');fade.addColorStop(.55,'#231514da');fade.addColorStop(1,'#24130e15');
  ctx.fillStyle=fade;ctx.fillRect(left,80,width,149);
  const x=right-73,t=performance.now()/1000,pose={t,tilt:.04*Math.sin(t*2.7)};
  biomeEllipse(x,203,62,11,'#664c3d');biomeEllipse(x,199,62,11,'#f9ebce');
  biomeEllipse(x,199,47,7,'#bea47a');
  drawTefa(ctx,x,162,36,pose);drawOutfit(save.outfit,x,162,36,pose);
  ctx.restore();
  const tx=left+19;
  shopText(T('theme.'+course.theme),tx,124,width-155,31,'#fff1cf',900,'left');
  shopText(T('daily.equal'),tx,157,width-157,17,'#fde8c9',650,'left');
  shopText(T('daily.best')+'   '+dailyTime(save.daily[course.day]),tx,201,width-156,20,'#ffe18a',850,'left');
}
function drawDailyGifts({left,width,right,cell}) {
  const days=Object.keys(save.daily).length;
  shopText(T('daily.gifts'),left+2,274,width-102,23,'#fff0d4',850,'left');
  shopText(T('daily.days',days),right-2,273,102,17,'#b1e2c9',750,'right');
  for (const [i,a] of dailyGifts.entries()) {
    const px=left+i*(cell+10),x=px+cell/2,won=earnedAwards.includes(a.id);
    shopBox(px,291,cell,114,15,won?'#ffde87':'#ffedd1');
    drawLookIcon(a.id,x,326,1.22);
    if(won)smallCheck(px+cell-17,308);else tinyLock(px+cell-17,308);
    shopText(skinName(a.id),x,368,cell-14,16,'#4e2c20',800);
    shopText(T('daily.goal'+a.goal),x,391,cell-14,16,won?'#185c46':'#845338',750);
    buttons.push({id:'dailyGift_'+a.id,x,y:348,w:cell,h:114,label:skinName(a.id)});
  }
  shopText(T('daily.unique'),W/2,431,width-6,16,'#c0dfd1',600);
}
function drawDailyBoard({left,right,width},board) {
  const {rows,mine,status}=board;
  shopBox(left,453,width,262,17,'#102d2b');
  goldCup(left+30,483,.88);
  shopText(T('daily.leaders'),left+54,490,width-171,21,'#ffe099',850,'left');
  if (status!=='loading' && !(localGame && status==='offline')) {
    const wait=Math.ceil((dailyView.refreshAt-performance.now())/1000);
    if (wait>0) shopText('↻  '+wait,right-18,489,76,17,'#b5dccc',700,'right');
    else button('dailyRefresh',right-60,482,101,40,T('daily.refresh'),'',false,'dim',16);
  }
  if (!rows.length) {
    const key=status==='ok'||status==='guest'?'empty':status==='offline'&&!localGame?'error':status;
    shopText(T('daily.'+key),W/2,578,width-28,19,'#ffefd1',750);
    shopText(T(status==='offline'&&!localGame&&!dailyClock().trusted?'daily.practice':'daily.rule'),W/2,613,width-28,16,'#b5dccc',600);
  }
  rows.forEach(({rank,me,name,cs},i)=>{
    const y=529+i*34;
    if (me) shopBox(left+9,y-23,width-18,32,8,'#2a6054');
    const ink=me?'#aaf4cd':'#fff3da';
    shopText(String(rank),left+30,y,41,17,rank===1?'#ffda79':ink,850);
    const label=me?T('daily.you'):name||T('daily.player');
    shopText(label,left+54,y,width-177,18,ink,me?850:600,'left');
    shopText(dailyTime(cs),right-19,y,105,19,ink,800,'right');
  });
  const foot=mine ? T('daily.place',mine.rank)+'   ·   '+dailyTime(mine.cs)
    : status==='guest' ? T('daily.guest') : status==='offline' && localGame ? T('daily.local') : '';
  if (foot) shopText(foot,W/2,699,width-16,16,'#ffda91',750);
}
function dailyScreen() {
  clearButtons();ctx.save();
  const layout=shopLayout(),clock=dailyClock();
  if (dailyView?.course.day!==clock.day) prepareDaily(clock);
  dailyHeader(layout,clock,dailyView.course);
  drawDailyGifts(layout);
  drawDailyBoard(layout,dailyView.board);
  button('dailyBack',layout.left+67,782,134,58,T('back'),'',false,'neutral',21);
  const width=layout.width-146;
  button('dailyPlay',layout.right-width/2,782,width,58,
    T(save.daily[clock.day]?'daily.again':'daily.start'),'',false,undefined,23);
  ctx.restore();
}
function dailyResultScreen(active,won) {
  clearButtons();ctx.save();dim(.77);
  const {day,theme}=run.daily;
  const expired=run.dailyExpired || dailyClock().day!==day;
  const gift=run.awards?.[0],earned=won && !run.dailyPractice && !run.dailyExpired;
  const time=won?run.dailyCs:dailyElapsed();
  const line=(y,text,size,color='#ffefd5')=>shopText(text,W/2,y,W-48,size,color,800);
  line(123,T('daily.title')+' · '+T('theme.'+theme),24);
  line(197,T(won?(run.dailyRecord?'daily.record':'daily.done'):'fell'),41,won?'#ffda79':'#ffab86');
  line(278,dailyTime(time),62,'#fff');
  if(!won) line(321,T('die.'+run.reason),22);
  else if (!run.dailyRecord) line(321,T('daily.best')+'   '+dailyTime(save.daily[day]),22);
  else line(321,T('daily.days',Object.keys(save.daily).length),19,'#bce3d0');
  if(gift) {
    shopBox(45,355,390,110,18,'#ffe6b4');
    drawLookIcon(gift,103,410,1.65);
    shopText(T('look.new'),164,398,245,17,'#8a4727',750,'left');
    shopText(skinName(gift),164,431,252,23,'#522b19',850,'left');
    if (active && !isWorn(gift)) button('dailyWear',W/2,507,218,49,T(lookSlot(gift)==='head'?'equip':'look.use'),'',false,'neutral',20);
    if (isWorn(gift)) line(514,'✓ '+T(lookSlot(gift)==='head'?'equipped':'look.active'),21,'#b7efce');
  } else {
    const label=expired?'daily.expired':run.dailyPractice?'daily.practice':earned?'daily.counted':'daily.retry';
    line(425,T(label),20,'#ffe29e');
  }
  const data=dailyView?.board;
  if(earned && !expired && data) {
    const text=time>=100000?T('daily.limit'):data.mine?T('daily.place',data.mine.rank):
      T('daily.'+(data.status==='ok'?'leaders':data.status==='offline'&&!localGame?'error':data.status));
    line(580,text,18,'#bce3d0');
  }
  if(active) {
    if(!expired)button('dailyPlay',W/2,644,285,58,T('daily.again'),'',false);
    button('dailyHome',W/2,719,264,50,T(expired?'daily.new':'daily.leaders'),'',false,'neutral',21);
  }
  ctx.restore();
}
expose({dailyTime, get dailyView(){return dailyView;}});
