'use strict';
// ---------- audio: эффекты Web Audio и записи прыжков ----------
let AC = null, audioMuted = false, soundEnabled = true;
function syncAudio() {
  if (!AC) return;
  try {
    const pending = audioMuted || !soundEnabled ? AC.suspend() : AC.resume();
    pending?.catch(()=>{});
  } catch {}
}
function audio() {
  if (audioMuted || !soundEnabled) return null;
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (AC.state === 'suspended' || AC.state === 'interrupted') syncAudio();
  return AC;
}
function muteAudio() { audioMuted = true; syncAudio(); }
function unmuteAudio() { audioMuted = false; syncAudio(); }
function setSound(enabled) { soundEnabled = enabled; syncAudio(); }
// The instruments and jumps use mono PCM16 LE samples.
function decodeMonoPCM(ac, encoded, rate) {
  const bytes=atob(encoded), buffer=ac.createBuffer(1,bytes.length/2,rate);
  const channel=buffer.getChannelData(0);
  for (let i=0;i<channel.length;i++) {
    const value=bytes.charCodeAt(2*i) | (bytes.charCodeAt(2*i+1)<<8);
    channel[i]=(value>=32768?value-65536:value)/32768;
  }
  return buffer;
}
function tone(f0, f1, dur, type = 'sine', vol = 0.25, delay = 0) {
  if (audioMuted) return;
  const ac = audio(); if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain();
  const start=ac.currentTime+delay;
  o.type = type; o.frequency.setValueAtTime(f0, start);
  o.frequency.exponentialRampToValueAtTime(f1, start + dur);
  g.gain.setValueAtTime(.001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + Math.min(.005, dur/4));
  g.gain.exponentialRampToValueAtTime(0.001, start + dur);
  o.connect(g).connect(ac.destination); o.start(start); o.stop(start + dur);
}
function rustle(hz, duration, amount, delay = 0) {
  const ac=audio();
  if (ac) noiseTap(ac,ac.destination,ac.currentTime+delay,hz,.8,duration,amount);
}
// Short, distinct tells accompany the visible windup of each signature trap.
const biomeTell = {
  knife() { rustle(1960,.13,.25); tone(1420,1090,.15,'sine',.075); },
  icicle() { tone(1340,940,.075,'sine',.07); tone(1720,1330,.11,'sine',.035,.08); },
  steam() { rustle(2650,.25,.30); tone(320,720,.2,'triangle',.045); },
  rat() { tone(860,1260,.075,'sine',.06); tone(1190,770,.07,'sine',.045,.09); },
  pepper() { tone(390,270,.055,'triangle',.08); tone(510,380,.045,'triangle',.07,.16); },
  flour() { rustle(760,.19,.27); tone(156,95,.095,'triangle',.1); tone(120,76,.09,'triangle',.07,.12); },
  brew() { tone(660,654,.19,'sine',.10); tone(994,974,.11,'sine',.045); },
  smoke() { rustle(1080,.33,.23); tone(200,145,.12,'triangle',.08); tone(124,85,.19,'triangle',.07,.10); },
};
function foodSound(kind) {
  switch (kind) {
    case 'ketchup':
      tone(490,155,.085,'sine',.14); tone(610,290,.06,'sine',.09,.058);
      break;
    case 'pasta':
      rustle(1850,.075,.34); rustle(2730,.055,.25,.064);
      break;
    default:
      rustle(1120,.10,.27); tone(295,125,.09,'triangle',.14);
  }
}
const pickupSound = {
  sauce() {
    rustle(1580,.085,.20); tone(305,560,.10,'sine',.14);
    tone(760,775,.20,'sine',.105,.075);
  },
  parsley() {
    rustle(2600,.11,.31); rustle(1870,.095,.23,.09);
    tone(680,1060,.14,'sine',.102,.045);
  },
};
const trapSound = {
  chain() {
    tone(1040,825,.085,'triangle',.095); rustle(1680,.09,.18);
    tone(1370,1030,.11,'sine',.072,.09);
  },
  spring() { rustle(2150,.052,.25); tone(710,980,.12,'triangle',.077,.018); },
  snap() {
    rustle(2100,.047,.51); tone(290,85,.068,'triangle',.20);
    tone(1150,860,.105,'sine',.072,.018);
  },
  knife() { rustle(2760,.06,.25); tone(390,136,.094,'triangle',.14,.026); },
  icicle() {
    rustle(3200,.08,.28); tone(1890,1620,.105,'sine',.105);
    tone(2420,1950,.08,'sine',.078,.047);
  },
  steam() { rustle(2450,.34,.36); rustle(1570,.19,.24,.082); },
  pepper() { tone(235,78,.15,'triangle',.20); rustle(1840,.15,.38); },
  flour() { rustle(920,.21,.37); tone(198,72,.125,'sine',.17); },
  brew() {
    rustle(1150,.27,.25); tone(545,288,.08,'sine',.10);
    tone(440,230,.09,'sine',.085,.105); tone(600,280,.07,'sine',.07,.20);
  },
  smoke() { rustle(670,.36,.33); rustle(1330,.19,.17,.085); },
  rat() { tone(1420,860,.078,'sine',.095); rustle(1330,.09,.20,.10); },
  fly() { tone(215,330,.18,'sawtooth',.047); tone(312,245,.13,'sawtooth',.039,.13); },
  oil() { tone(680,381,.074,'sine',.11); tone(510,285,.066,'sine',.08,.116); },
  mallet() { tone(193,76,.15,'triangle',.18); rustle(925,.10,.27); },
  roller() { tone(165,90,.16,'triangle',.12); rustle(790,.14,.23,.032); },
  tape() { rustle(1550,.17,.32); tone(340,145,.105,'triangle',.10); },
  hood() { rustle(1020,.31,.26); },
  grater() { rustle(2250,.14,.27); rustle(1520,.08,.19,.08); },
  fork() { tone(1140,1134,.16,'sine',.12); tone(1710,1700,.085,'sine',.06); },
};
const jumpBuffers=new WeakMap();
function jumpSound(mass, kind='ground') {
  if (kind==='spring') {
    rustle(820,.065,.22);
    tone(185-mass*4,365,.14,'sine',.12);
    return;
  }
  const ac=audio();
  if (!ac) return;
  if (!jumpBuffers.has(ac)) jumpBuffers.set(ac,{});
  const buffers=jumpBuffers.get(ac);
  const source=ac.createBufferSource();
  source.buffer=buffers[kind] ??= decodeMonoPCM(ac,DOUGH_JUMPS[kind],44100);
  source.connect(ac.destination);
  source.start();
}
function landingSound(surface, speed) {
  const ac=audio(); if (!ac) return;
  const at=ac.currentTime, out=ac.destination, impact=Math.min(1,speed/620);
  resonantTap(ac,out,at,118,53,.12,.17*impact);
  if (surface==='dough' || surface==='gum' || surface==='cheese') {
    resonantTap(ac,out,at+.018,310,149,.086,.12*impact);
  } else if (surface==='board') {
    noiseTap(ac,out,at,870,1.1,.07,.29*impact);
  } else {
    const glass=surface==='shelf', metal=['tray','pan','toaster','spatula','damper'].includes(surface);
    const ring=glass?1340:metal?660:970;
    resonantTap(ac,out,at,ring,ring*.994,metal?.18:.12,.080*impact);
    resonantTap(ac,out,at,ring*2.37,ring*2.36,.065,.028*impact);
  }
}
const sfx = {
  jump: jumpSound,
  eat: foodSound,
  big: () => { tone(150,82,.27,'triangle',.20); tone(350,830,.18,'triangle',.09); },
  checkpoint: () => { tone(587,587,.16,'sine',.13); tone(880,880,.29,'sine',.12,.11); },
  finish: () => { tone(392,392,.16,'triangle',.10); tone(494,494,.17,'triangle',.09,.12); tone(587,587,.35,'triangle',.10,.25); },
  crumble: () => { rustle(1450,.13,.32); tone(180,110,.07,'triangle',.07); },
  examSkin: () => {
    for (const [i,f] of [523.25,659.25,783.99,1046.5].entries()) tone(f,f*.998,i===3?.32:.16,'triangle',.13,i*.085);
  },
  hit: () => { rustle(940,.095,.32); tone(182,66,.15,'triangle',.18); },
  smash: () => { trapSound.snap(); rustle(1240,.17,.24,.055); },
  die: () => { tone(213,73,.42,'triangle',.10); },
  select: () => { tone(530,295,.055,'sine',.10); tone(1040,760,.032,'sine',.035); },
  dress: () => { rustle(1850,.12,.19); tone(315,580,.09,'sine',.095,.035); },
  buy:  () => { tone(600, 900, 0.08, 'triangle', 0.18); tone(900, 1300, 0.1, 'triangle', 0.15); },
};
expose({ tone, muteAudio, unmuteAudio, setSound, get soundEnabled() { return soundEnabled; }, get audioMuted() { return audioMuted; } });
