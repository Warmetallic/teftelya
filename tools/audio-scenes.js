// Loaded into an isolated copy of the game by render_audio.js. Schedule actions on
// the audio clock so trap warnings and music ducking match a real run.
async function renderSoundScene(name, rate) {
  let cues, seconds;
  if (name==='double-jump') {
    // This is the opening jump from tower-with-effects, isolated from the music.
    startTower(MOUSETRAP_TOWER); state='play';
    const jump=()=>{if (!jumpTo(ball.x+30,ball.y-135)) throw Error('Expected Tefa to jump');};
    cues=[[.20,jump],[.61,jump],[1.19,()=>landingSound('plate',515)]];
    seconds=1.65;
  } else if (name==='two-rooms') {
    // Match the action and impact speed to compare the sound of the two rooms.
    cues=[];
    for (const [offset,surface,hazard] of [[0,'shelf','icicle'],[4.4,'dough','flour']]) {
      cues.push([offset+.15,()=>sfx.jump(4)],
        [offset+.76,()=>landingSound(surface,530)],
        [offset+1.50,()=>biomeTell[hazard]()],
        [offset+1.50+TRAP_WARN[hazard]+.52,()=>trapSound[hazard]()]);
    }
    seconds=8.5;
  } else if (name==='tefa-and-effects') {
    const effects=[
      ()=>sfx.jump(4), ()=>sfx.jump(4,'air'), ()=>sfx.jump(4,'spring'), ()=>landingSound('plate',610), ()=>sfx.eat('ketchup'),
      sfx.hit, sfx.die, sfx.checkpoint, sfx.big, sfx.finish, sfx.examSkin,
      ()=>landingSound('shelf',600), ()=>landingSound('dough',600), ()=>sfx.crumble(),
      ()=>sfx.eat('pasta'), ()=>sfx.eat('meat'), pickupSound.sauce, pickupSound.parsley,
      trapSound.chain, trapSound.spring, trapSound.snap, biomeTell.knife, trapSound.knife,
      biomeTell.icicle, trapSound.icicle, biomeTell.steam, trapSound.steam, biomeTell.rat, trapSound.rat,
      trapSound.pepper, trapSound.flour, trapSound.brew, trapSound.smoke, trapSound.fly, trapSound.oil,
    ];
    cues=effects.map((play,i)=>[.1+i*.78,play]);
    seconds=cues.length*.78;
  } else if (name==='tower-with-effects') {
    // Keep the five jumps, impact and finish aligned with the selected fourth audition.
    startTower(MOUSETRAP_TOWER); state='play';
    const trap=tower.hazards.find(h=>h.type==='mousetrap');
    const shelf=platformById(tower.platforms,trap.host);
    const env={camY:shelf.y-worldView.height*.55,tp:tower.tp,invuln:0,berserk:false};
    const jump=()=>{if (!jumpTo(ball.x+30,ball.y-135)) throw Error('Expected Tefa to jump');};
    const land=speed=>{const p=tower.platforms[0]; landOn(p); onLand(p,speed);};
    cues=[
      [.50,jump],[.91,jump],[1.49,()=>land(515)],
      [2.13,()=>eat(tower.items.find(it=>it.kind==='pasta'))],
      [2.95,jump],[3.55,()=>land(570)],[4.29,jump],
      [4.96,()=>{ball.x=trap.x; landOn(shelf); onLand(shelf,565); tickMousetrap(trap,0,env);}],
      [4.96+MOUSETRAP_WARN,()=>{
        const event=tickMousetrap(trap,MOUSETRAP_WARN,env);
        if (!event || !damage(1,event.reason,event.x,event.y)) throw Error('Expected the spring to hit Tefa');
      }],
      [6.40,()=>collectPickup(tower.pickups.find(p=>p.kind==='sauce'))],
      [7.15,()=>{damage(1,'icicle',ball.x,ball.y); if (run.shield) throw Error('Shield did not break');}],
      [7.95,()=>reachCheckpoint(tower.platforms.find(p=>p.cp===1))],
      [8.79,sfx.big],[9.48,jump],[10.10,()=>land(520)],
      [10.82,()=>{finishTower(); updateMusic(null);}],
    ];
    seconds=12.25;
  } else throw Error('Unknown sound scene: '+name);
  const ctx=AC=new OfflineAudioContext(2,Math.round(seconds*rate),rate);
  if (name==='tower-with-effects') {
    const bus=musicBus(ctx,ctx.destination);
    playingMusic={bus,theme:tower.tp.theme};
    for (const e of arrangeMusic(tower.tp.theme).events) {
      if (e.time>=cues.at(-1)[0]) break;
      playScoreNote(ctx,bus,e.time,e);
    }
  }
  // The live audio helper tries to resume a suspended device. Keep the offline
  // clock parked until every layer of the current event has been scheduled.
  const resume=ctx.resume.bind(ctx);
  ctx.resume=()=>Promise.resolve();
  if (audioMuted || !soundEnabled) throw Error('Game audio disabled in audition');
  let previous=0;
  const actions=cues.map(([time,play])=>ctx.suspend(time).then(async()=>{
    try {
      if (name==='tower-with-effects') run.invuln=Math.max(0,run.invuln-(time-previous));
      previous=time;
      play();
    } finally { await resume(); }
  }));
  const [sound]=await Promise.all([ctx.startRendering(),...actions]);
  playingMusic=null;
  const left=sound.getChannelData(0);
  if (name!=='tower-with-effects') {
    for (const [time] of cues) {
      const window=left.subarray(Math.floor(time*rate),Math.floor((time+.25)*rate));
      if (!window.some(x=>Math.abs(x)>.004)) throw Error(name+' has a silent cue at '+time);
    }
  }
  return [left,sound.getChannelData(1)];
}
