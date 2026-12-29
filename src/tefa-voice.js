'use strict';
// Wordless syllables share one vocal source. Each reaction has its own pitch contour and vowel movement.
const TEFA_VOWELS = {u:[390,900,2380], o:[520,1040,2460], a:[800,1460,2650], i:[390,2180,2890], m:[260,1100,2100]};
// start, length, first/last pitch in Hz, first/last vowel
const TEFA_LINES = {
  jump: [[0,.16,220,330,'u','a']],
  yum: [[0,.15,235,260,'a','m'],[.14,.20,263,211,'m','u']],
  hurt: [[0,.25,329,197,'a','i']],
  fall: [[0,.34,305,154,'o','u'],[.35,.17,160,119,'u','m']],
  power: [[0,.17,173,198,'m','o'],[.16,.27,202,359,'o','a']],
  win: [[0,.14,219,272,'u','i'],[.18,.25,285,366,'a','i']],
};
function renderTefaLine(ac,out,at,cue,pitchScale=1) {
  for (const [offset,duration,from,to,v0,v1] of TEFA_LINES[cue]) {
    const start=at+offset, end=start+duration, source=ac.createOscillator();
    source.type='sawtooth';
    source.frequency.setValueAtTime(from*pitchScale,start);
    source.frequency.exponentialRampToValueAtTime(to*pitchScale,start+duration*.78);
    source.frequency.exponentialRampToValueAtTime(to*pitchScale*.97,end);
    const mouth=envelope(ac,out,start,.021,duration,.49,false);
    for (const [index,amp] of [.95,.48,.18].entries()) {
      const filter=ac.createBiquadFilter(), level=ac.createGain();
      filter.type='bandpass'; filter.Q.value=[3.5,5,7][index]; level.gain.value=amp;
      filter.frequency.setValueAtTime(TEFA_VOWELS[v0][index],start);
      filter.frequency.exponentialRampToValueAtTime(TEFA_VOWELS[v1][index],start+duration*.8);
      source.connect(filter).connect(level).connect(mouth);
    }
    if (v0!=='m') noiseTap(ac,mouth,start,1250,.8,.046,.16);
    source.start(start);source.stop(end);
  }
}
let tefaSpeech=null, quietVoiceUntil=0, voiceTake=0;
const nextQuietCue={jump:0,yum:0};
function tefaVoice(cue) {
  const ac=audio(); if (!ac) return;
  const now=ac.currentTime, quiet=cue==='jump' || cue==='yum';
  if (quiet && (now<quietVoiceUntil || now<nextQuietCue[cue])) return;
  if (tefaSpeech && now<tefaSpeech.end) {
    tefaSpeech.bus.gain.setTargetAtTime(.00001,now,.009);
  }
  const bus=ac.createGain(); bus.connect(ac.destination);
  const line=TEFA_LINES[cue], last=line[line.length-1];
  renderTefaLine(ac,bus,now,cue,[1,.945,1.055,.98][voiceTake++ % 4]);
  tefaSpeech={bus,end:now+last[0]+last[1]};
  quietVoiceUntil=now+(quiet?.4:.8);
  if (quiet) {
    nextQuietCue[cue]=now+(cue==='jump'?2.8:2.1);
    duckMusic(.51,.15);
  } else duckMusic(.32,last[0]+last[1]);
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
