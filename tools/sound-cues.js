// Injected into a private copy of the release by sound-catalog.js. No runtime game changes.
const entries=[];
let group='Духовка';
function add(key,title,fn,note='',type='effect') {
  if(typeof fn!=='function') throw Error('Missing sound '+key);
  entries.push({key,title,group,fn,note,type});
}
add('steam-warning','Пар · предупреждение',biomeTell.steam,'Клапан за 0,95 с до выброса');
add('steam','Пар · выброс',trapSound.steam,'Тот же звук у конфорки');
add('oven-idle','Два цикла с музыкой',()=>ovenScene(true),'Башня 3 · Тефа стоит на месте','scene');
add('valve','Клапан без музыки',()=>ovenScene(false),'Те же два цикла отдельно','scene');
group='Тефа';
add('jump','Прыжок с опоры',()=>sfx.jump(4),'Тесто · первый прыжок');
add('air','Прыжок в воздухе',()=>sfx.jump(4,'air'),'Тесто · второй и последующие прыжки');
add('springboard','Подброс',()=>sfx.jump(4,'spring'),'Тостер и лопатка');
add('empty','Не осталось зарядов',()=>tone(160,90,.12,'sine',.12));
add('unstick','Отрыв от липкой миски',()=>tone(220,330,.1,'triangle',.12));
add('hit','Потеря кусочка',sfx.hit,'В том числе от перегрева и лопастей');
add('die','Конец попытки',sfx.die,'Падение или потеря последнего кусочка');
add('power-ready','Берсерк готов',()=>tone(520,880,.18,'triangle',.16));
add('power','Включение берсерка',sfx.big);
add('smash','Разрушение ловушки',sfx.smash,'Разрушение в берсерке');
group='Посадки';
for(const [surface,title,note] of [
  ['plate','Тарелка','Также блюдце в Чайной и обычные опоры'],
  ['shelf','Стеклянная полка','Холодильник'],
  ['tray','Металл','Поднос, сковорода, тостер, лопатка и заслонка'],
  ['board','Разделочная доска','Кухня'],
  ['dough','Мягкая поверхность','Тесто, сыр и липкая миска'],
]) add('land-'+surface,title,()=>landingSound(surface,530),note);
add('crumble','Сыр крошится',sfx.crumble);
group='Еда и бонусы';
add('tomato','Помидор',()=>sfx.eat('ketchup'));
add('pasta','Макароны',()=>sfx.eat('pasta'),'Подбор макарон');
add('meat','Мясо',()=>sfx.eat('meat'),'Также муха и капля масла в берсерке');
add('sauce','Соус · получение щита',pickupSound.sauce);
add('shield','Соус · щит разбит',()=>tone(860,340,.14,'triangle',.12));
add('parsley','Петрушка',pickupSound.parsley,'Дополнительный заряд');
add('checkpoint','Чекпоинт',sfx.checkpoint);
add('finish','Финиш башни',sfx.finish);
add('exam','Награда за S',sfx.examSkin,'Экзамен в каждой пятой башне');
group='Биомы';
for(const [k,theme,tell,trigger] of [
  ['knife','Кухня','Замах ножа','Удар ножа'],
  ['icicle','Холодильник','Сосулька дрожит','Сосулька разбивается'],
  ['rat','Погреб','Крыса готовится к броску','Укус крысы'],
  ['pepper','Зал','Перчик загорается','Взрыв перчика'],
  ['flour','Пекарня','Мешок муки качается','Мешок падает'],
  ['brew','Чайная','Чайник наклоняется','Льётся чай'],
  ['smoke','Коптильня','Предупреждение о дыме','Облако дыма']
]) {
  add(k+'-warning',tell,biomeTell[k],theme+' · предупреждение');
  const extra=k==='brew'?' · также брызги из кастрюли':k==='rat'?' · в игре вместе с уроном':'';
  add(k,trigger,trapSound[k],theme+extra);
}
add('damper','Заслонка закрыта',()=>tone(390,590,.14,'triangle',.06),'Коптильня · остановка дыма');
group='Ловушки';
add('fly','Подлёт мухи',trapSound.fly);
add('oil','Начало налива масла',trapSound.oil);
add('chain','Звон цепи',trapSound.chain,'Маятник и замах молотка');
add('trap-spring','Мышеловка · взвод',trapSound.spring);
add('snap','Мышеловка · удар скобы',trapSound.snap);
add('burner','Конфорка · предупреждение',()=>tone(210,480,.17,'triangle',.08),'Вспышка звучит как выброс пара №02');
add('tape','Липкая лента',trapSound.tape);
add('mallet','Удар молотка',trapSound.mallet);
add('roller-warning','Скалка · предупреждение',()=>tone(205,100,.19,'triangle',.07));
add('roller','Скалка катится',trapSound.roller);
add('hood','Вытяжка',trapSound.hood,'Начало воздушного потока');
add('fork','Вилка',trapSound.fork,'При касании перед уроном или потерей щита');
add('pot-warning','Кастрюля · предупреждение',()=>tone(340,520,.19,'triangle',.07),'Брызги звучат как струя чая');
add('grater','Тёрка на стене',trapSound.grater);
group='Меню и магазин';
add('sound-on','Звук включён',()=>tone(660,760,.07,'sine',.1));
add('select','Выбор вещи или вкладки',sfx.select);
add('buy','Покупка',sfx.buy);
add('dress','Смена аксессуара',sfx.dress,'Надеть или снять');
group='Музыка';
const rooms={kitchen:'Кухня',fridge:'Холодильник',oven:'Духовка',cellar:'Погреб',feast:'Зал',bakery:'Пекарня',tea:'Чайная',smokehouse:'Коптильня'};
for(const [key,score] of Object.entries(BIOME_SCORES))
  add('theme-'+key,rooms[key],()=>musicLoop(key,GAME_MUSIC_LEVEL),score.title,'music');
add('theme-shop','Магазин и гардероб',()=>musicLoop('kitchen',.46),'Тема Кухни на громкости магазина','music');
group='Сцены';
for(const [key,title,note] of [
  ['double-jump','Двойной прыжок','Отрыв, толчок в воздухе и посадка'],
  ['tower-with-effects','Башня 7','Музыка, прыжки, еда, мышеловка и финиш'],
  ['two-rooms','Две комнаты','Холодильник и Пекарня'],
]) add(key,title,()=>renderSoundScene(key,44100),note,'scene');
group='Инструменты';
const instruments={strings:'Страмстик',harp:'Народная арфа',pipe:'Блокфлейта',bow:'Смычковый псалтерий',drum:'Рамочный барабан',rim:'Край барабана'};
for(const [instrument,takes] of Object.entries(TAVERN_SAMPLES)){
  for(const [pitch,encoded] of takes){
    const note=['До','До♯','Ре','Ре♯','Ми','Фа','Фа♯','Соль','Соль♯','Ля','Ля♯','Си'][pitch%12]+(Math.floor(pitch/12)-1);
    const title=instruments[instrument]+(takes.length>1?' · '+note:'');
    add('instrument-'+instrument+'-'+pitch,title,async()=>{
      const ctx=new OfflineAudioContext(1,1,22050);
      return [decodeMonoPCM(ctx,encoded,22050).getChannelData(0)];
    },'Отдельная запись из музыкальной темы','instrument');
  }
}
async function musicLoop(key,level){
  const rate=44100,{events,duration}=arrangeMusic(key),pad=2;
  const ctx=new OfflineAudioContext(2,Math.round(duration*rate)+pad*rate,rate);
  const bus=musicBus(ctx,ctx.destination,level);
  for(const event of events){
    const tail=pad+event.time-duration;
    if(tail>=0)playScoreNote(ctx,bus,tail,event);
    playScoreNote(ctx,bus,event.time+pad,event);
  }
  const mix=await ctx.startRendering();
  return [0,1].map(n=>mix.getChannelData(n).subarray(pad*rate));
}
// Run the real valve on a stationary checkpoint. Schedule only the two phase transitions per cycle.
async function ovenScene(music){
  save.worldSeed=42;startTower(3,1);state='play';
  const env={camY,tp:tower.tp,invuln:0,berserk:false};
  const h=tower.hazards.find(h=>h.type==='steam' && Math.abs(h.y-ball.y)<255);
  if(!h)throw Error('No valve at checkpoint');
  const rate=44100,secs=6.4,dt=1/60;
  const ctx=AC=new OfflineAudioContext(2,Math.round(rate*secs),rate);
  const resume=ctx.resume.bind(ctx);ctx.resume=()=>Promise.resolve();
  if (music){
    const bus=musicBus(ctx,ctx.destination);
    playingMusic={bus,theme:'oven'};
    for(const ev of arrangeMusic('oven').events)if(ev.time<secs-.35)playScoreNote(ctx,bus,ev.time,ev);
  }
  // Step the trap through the full cycle without skipping its warning or cooldown.
  let frame=0;
  const actions=[0,57,270,327].map(n=>ctx.suspend(.16+n*dt).then(async()=>{
    try{while(frame<=n){tickBiomeTrap(h,dt,env);frame++}}finally{await resume()}
  }));
  const [mix]=await Promise.all([ctx.startRendering(),...actions]);
  playingMusic=null;
  return [0,1].map(n=>{
    const a=mix.getChannelData(n);
    for(let i=0;i<12000;i++)a[a.length-1-i]*=(i+1)/12000;
    return a;
  });
}
async function effect(fn){
  const ctx=AC=new OfflineAudioContext(1,44100,44100);
  fn();
  const data=(await ctx.startRendering()).getChannelData(0);
  let stop=data.length;
  while(stop>1 && Math.abs(data[stop-1])<.000001)stop--;
  return [data.subarray(0,Math.min(data.length,stop+Math.round(.16*44100)))];
}
window.soundInventory=entries.map(({fn,...entry})=>entry);
window.renderCatalogItem=async index=>{
  const {type,fn}=entries[index];
  // The earlier release still has a separate noise generator.
  const oldNoise=typeof noiseTap==='function'?noiseTap:null;
  let noiseLayers=0;
  if(oldNoise)noiseTap=(...args)=>{noiseLayers++;return oldNoise(...args)};
  try{
    const ch=type==='effect'?await effect(fn):await fn();
    const rate=type==='instrument'?22050:44100;
    const gain=type==='instrument'?.32:1.65;
    const samples=new Int16Array(ch.length*ch[0].length);
    let peak=0;
    for(let i=0;i<ch[0].length;i++)for(let n=0;n<ch.length;n++){
      const v=ch[n][i]*gain;
      peak=Math.max(peak,Math.abs(v));
      samples[i*ch.length+n]=Math.round(v*32767);
    }
    if(!Number.isFinite(peak)||peak<.0001||peak>=1)throw Error('Invalid level '+entries[index].key+' '+peak);
    const bytes=new Uint8Array(samples.buffer),pieces=[];
    for(let i=0;i<bytes.length;i+=0x6000)pieces.push(btoa(String.fromCharCode(...bytes.subarray(i,i+0x6000))));
    return {pcm:pieces.join(''),rate,channels:ch.length,noiseLayers};
  }finally{if(oldNoise)noiseTap=oldNoise;AC=null;playingMusic=null;}
};
