'use strict';
// ---------- audio: эффекты Web Audio и короткие записи ----------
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
// The instruments, effects and jumps use mono PCM16 LE samples.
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
// The two-digit IDs match the listening catalogue. Each take is the complete cue.
const foleyContexts = new WeakMap();
function playFoley(id, volume = 1) {
  const ac = audio();
  if (!ac || volume <= 0) return;
  if (!foleyContexts.has(ac)) {
    foleyContexts.set(ac, { buffers: Object.create(null), alternate: {}, snapTime: -Infinity });
  }
  const state = foleyContexts.get(ac);
  if (FOLEY_SOUNDS[id + 'b']) {
    const second = state.alternate[id];
    state.alternate[id] = !second;
    if (second) id += 'b';
  }
  // Separate the bar striking the board from the hit triggered in the same frame.
  const now = ac.currentTime;
  if (id === '49') state.snapTime = now;
  const delay = id === '10' && now - state.snapTime < .02 ? .062 : 0;
  const source = ac.createBufferSource();
  source.buffer = state.buffers[id] ??= decodeMonoPCM(ac, FOLEY_SOUNDS[id], 44100);
  if (volume === 1) source.connect(ac.destination);
  else {
    const gain = ac.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(ac.destination);
  }
  source.start(now + delay);
}
// Short, distinct tells accompany the visible windup of each signature trap.
const biomeTell = {
  knife() { playFoley('30'); },
  icicle() { tone(1340,940,.075,'sine',.07); tone(1720,1330,.11,'sine',.035,.08); },
  steam() { playFoley('01'); },
  rat() { tone(860,1260,.075,'sine',.06); tone(1190,770,.07,'sine',.045,.09); },
  pepper() { tone(390,270,.055,'triangle',.08); tone(510,380,.045,'triangle',.07,.16); },
  flour() { playFoley('38'); },
  brew() { tone(660,654,.19,'sine',.10); tone(994,974,.11,'sine',.045); },
  smoke() { playFoley('42'); },
};
function foodSound(kind) {
  switch (kind) {
    case 'ketchup':
      tone(490,155,.085,'sine',.14); tone(610,290,.06,'sine',.09,.058);
      break;
    case 'pasta':
      playFoley('22');
      break;
    default:
      playFoley('23');
  }
}
const pickupSound = {
  sauce() { playFoley('24'); },
  parsley() { playFoley('26'); },
};
const trapSound = {
  chain() { playFoley('47'); },
  spring() { playFoley('48'); },
  snap() { playFoley('49'); },
  knife() { playFoley('31'); },
  icicle() { playFoley('33'); },
  steam() { playFoley('02'); },
  pepper() { playFoley('37'); },
  flour() { playFoley('39'); },
  brew() { playFoley('41'); },
  smoke() { playFoley('43'); },
  rat() { playFoley('35'); },
  fly() { tone(215,330,.18,'sawtooth',.047); tone(312,245,.13,'sawtooth',.039,.13); },
  oil() { tone(680,381,.074,'sine',.11); tone(510,285,.066,'sine',.08,.116); },
  mallet() { playFoley('52'); },
  roller() { playFoley('54'); },
  tape() { playFoley('51'); },
  hood() { playFoley('55'); },
  grater() { playFoley('58'); },
  fork() { tone(1140,1134,.16,'sine',.12); tone(1710,1700,.085,'sine',.06); },
};
const jumpBuffers=new WeakMap();
function jumpSound(mass, kind='ground') {
  if (kind==='spring') return playFoley('07');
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
  if (surface==='board') return playFoley('18',Math.min(1,speed/530));
  const ac=audio(); if (!ac) return;
  const at=ac.currentTime, out=ac.destination, impact=Math.min(1,speed/620);
  resonantTap(ac,out,at,118,53,.12,.17*impact);
  if (surface==='dough' || surface==='gum' || surface==='cheese') {
    resonantTap(ac,out,at+.018,310,149,.086,.12*impact);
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
  crumble: () => playFoley('20'),
  examSkin: () => {
    for (const [i,f] of [523.25,659.25,783.99,1046.5].entries()) tone(f,f*.998,i===3?.32:.16,'triangle',.13,i*.085);
  },
  hit: () => playFoley('10'),
  smash: () => playFoley('14'),
  die: () => { tone(213,73,.42,'triangle',.10); },
  select: () => { tone(530,295,.055,'sine',.10); tone(1040,760,.032,'sine',.035); },
  dress: () => playFoley('62'),
  buy:  () => { tone(600, 900, 0.08, 'triangle', 0.18); tone(900, 1300, 0.1, 'triangle', 0.15); },
};
expose({ tone, muteAudio, unmuteAudio, setSound, get soundEnabled() { return soundEnabled; }, get audioMuted() { return audioMuted; } });
