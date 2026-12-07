'use strict';
// ---------- audio: синтез WebAudio, без файлов ----------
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
  if (AC.state === 'suspended') syncAudio();
  return AC;
}
function muteAudio() { audioMuted = true; syncAudio(); }
function unmuteAudio() { audioMuted = false; syncAudio(); }
function setSound(enabled) { soundEnabled = enabled; syncAudio(); }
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
function rustle(hz, duration, amount) {
  const ac=audio();
  if (ac) noiseTap(ac,ac.destination,ac.currentTime,hz,.8,duration,amount);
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
const sfx = {
  jump: m => { tone(170 - m * 4, 310 - m * 6, .11, 'sine', .13); tefaVoice('jump'); },
  eat: () => { rustle(1750,.075,.29); tone(390,180,.07,'sine',.10); tefaVoice('yum'); },
  big: () => { tone(150,82,.27,'triangle',.20); tone(350,830,.18,'triangle',.09); tefaVoice('power'); },
  checkpoint: () => { tone(587,587,.16,'sine',.13); tone(880,880,.29,'sine',.12,.11); },
  finish: () => { tone(392,392,.16,'triangle',.10); tone(494,494,.17,'triangle',.09,.12); tone(587,587,.35,'triangle',.10,.25); tefaVoice('win'); },
  crumble: () => { rustle(1450,.13,.32); tone(180,110,.07,'triangle',.07); },
  examSkin: () => {
    for (const [i,f] of [523.25,659.25,783.99,1046.5].entries()) tone(f,f*.998,i===3?.32:.16,'triangle',.13,i*.085);
    tefaVoice('win');
  },
  hit: () => { rustle(870,.10,.29); tone(145,62,.17,'triangle',.16); },
  die: () => { tone(213,73,.42,'triangle',.10); tefaVoice('fall'); },
  buy:  () => { tone(600, 900, 0.08, 'triangle', 0.18); tone(900, 1300, 0.1, 'triangle', 0.15); },
};
expose({ tone, muteAudio, unmuteAudio, setSound, get soundEnabled() { return soundEnabled; }, get audioMuted() { return audioMuted; } });
