'use strict';
// Separate performances for physical effort, appetite, surprise and relief.
const voiceBuffers=new WeakMap();
const nextQuietCue={jump:0,yum:0};
let tefaSpeech=null, quietVoiceUntil=0, nextBite=false;
function tefaVoice(cue, jumpKind='ground') {
  const ac=audio();
  if (!ac) return;
  const now=ac.currentTime, quiet=cue==='jump' || cue==='yum';
  if (quiet && (now<quietVoiceUntil || now<nextQuietCue[cue])) return;

  let take=cue;
  if (cue==='jump') take=jumpKind==='ground' ? 'hop' : 'effort';
  if (cue==='yum') { take=nextBite ? 'bite' : 'savour'; nextBite=!nextBite; }
  if (!voiceBuffers.has(ac)) voiceBuffers.set(ac,new Map());
  const buffers=voiceBuffers.get(ac);
  if (!buffers.has(take)) buffers.set(take,decodeMonoPCM(ac,TEFA_TAKES[take],24000));
  const source=ac.createBufferSource(), bus=ac.createGain();
  source.buffer=buffers.get(take);
  // A yelp cuts through a quieter reaction immediately, with a short de-click.
  if (tefaSpeech && now<tefaSpeech.end) {
    tefaSpeech.bus.gain.setTargetAtTime(.00001,now,.008);
  }
  bus.gain.value=quiet ? .30 : .43;
  source.connect(bus).connect(ac.destination);
  source.start(now);
  tefaSpeech={bus,end:now+source.buffer.duration};
  quietVoiceUntil=tefaSpeech.end+.12;
  if (quiet) {
    nextQuietCue[cue]=now+(cue==='jump'?4.2:3.1);
    duckMusic(.56,.18);
  } else duckMusic(.32,source.buffer.duration);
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
