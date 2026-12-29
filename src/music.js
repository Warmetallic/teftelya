'use strict';
// Each row is one bar: bass, three notes for the picking hand, and a melody in eighths.
// A dash lets a note ring. A dot leaves the space open for the other player.
const BIOME_SCORES = {
  kitchen: {
    title:'У тёплого стола', meter:'6/8', bpm:66, lead:'strings', answer:'pipe', backing:'harp',
    pick:[[1,0],[2,1],[4,2],[5,1]], pulse:[0,3], drums:[3], bars:[
      ['D3 A3 D4 F#4','D4 - F#4 A4 - G4'], ['G2 B3 D4 G4','F#4 E4 D4 B3 - .'],
      ['C3 G3 C4 E4','E4 - G4 A4 G4 E4'], ['D3 A3 D4 F#4','D4 - - . E4 F#4'],
      ['G2 D4 G4 B4','B4 - A4 G4 - D4'], ['D3 A3 D4 F#4','F#4 - A4 D5 - A4'],
      ['A2 E4 A4 C#5','B4 A4 G4 E4 - C#4'], ['D3 A3 D4 F#4','D4 - - . . .']],
  },
  fridge: {
    title:'За морозным стеклом', meter:'3/4', bpm:82, lead:'harp', answer:'pipe', backing:'strings',
    pick:[[2,1],[4,2]], pulse:[0], drums:[], bars:[
      ['E3 B3 E4 G4','G4 - - . B4 -'], ['C3 G3 C4 E4','E5 - D5 B4 - .'],
      ['G2 D4 G4 B4','. . A4 G4 D4 -'], ['D3 A3 D4 F#4','F#4 - - E4 - .'],
      ['C3 G3 C4 E4','E4 - G4 . B4 -'], ['G2 D4 G4 B4','D5 - - B4 A4 .'],
      ['B2 F#3 B3 D4','F#4 - . A4 F#4 D4'], ['E3 B3 E4 G4','E4 - - - . .']],
  },
  oven: {
    title:'Угольки пляшут', meter:'6/8', bpm:82, lead:'strings', answer:'pipe', backing:'strings',
    pick:[[2,0],[3,1,2],[5,0]], pulse:[0,3], drums:[0,4], bars:[
      ['A2 E4 A4 C5','A4 E4 A4 C5 - A4'], ['G2 D4 G4 B4','B4 A4 G4 D4 - .'],
      ['D3 A3 D4 F#4','F#4 - A4 D5 C5 A4'], ['E3 B3 E4 G4','G4 E4 . E4 G4 -'],
      ['C3 G3 C4 E4','C5 - E5 D5 C5 G4'], ['D3 A3 D4 F#4','A4 D5 . F#4 A4 -'],
      ['G2 D4 G4 B4','B4 D5 B4 A4 G4 E4'], ['A2 E4 A4 C5','A4 - E4 A4 - .']],
  },
  cellar: {
    title:'Две кружки в погребе', meter:'4/4', bpm:79, lead:'strings', answer:'harp', backing:'harp',
    pick:[[2,0],[5,1],[7,0]], pulse:[0], drums:[4], bars:[
      ['D3 A3 D4 F4','. D4 F4 - E4 . D4 -'], ['C3 G3 C4 E4','C4 - . G3 . . C4 E4'],
      ['Bb2 F3 Bb3 D4','F4 - D4 . Bb3 - . .'], ['A2 E3 A3 C#4','A3 - . E4 C#4 - . .'],
      ['G2 D3 G3 Bb3','G3 - Bb3 D4 . F4 - .'], ['F2 C4 F4 A4','A4 G4 F4 - C4 - . .'],
      ['A2 E3 A3 C#4','E4 . G4 E4 C#4 - A3 .'], ['D3 A3 D4 F4','D4 - . A3 D4 - - .']],
  },
  feast: {
    title:'Вальс после ужина', meter:'3/4', bpm:108, lead:'bow', answer:'pipe', backing:'strings',
    pick:[[2,0,1],[4,1,2]], pulse:[0], drums:[4], bars:[
      ['G2 D4 G4 B4','B4 - D5 - B4 A4'], ['C3 G3 C4 E4','G4 - - E4 G4 -'],
      ['A2 E4 A4 C5','A4 - C5 B4 A4 G4'], ['D3 A3 D4 F#4','F#4 - - . A4 -'],
      ['E3 B3 E4 G4','G4 B4 E5 - D5 B4'], ['C3 G3 C4 E4','C5 - E5 - D5 C5'],
      ['D3 A3 D4 F#4','A4 - F#4 A4 C5 A4'], ['G2 D4 G4 B4','G4 - - - . .']],
  },
  bakery: {
    title:'Хлеб под полотенцем', meter:'6/8', bpm:58, lead:'harp', answer:'strings', backing:'strings',
    pick:[[1,0],[2,1],[4,2],[5,0]], pulse:[0,3], drums:[], bars:[
      ['F2 C4 F4 A4','A4 - G4 F4 - C4'], ['C3 G3 C4 E4','E4 G4 . G4 - .'],
      ['Bb2 F3 Bb3 D4','F4 - D4 Bb3 D4 F4'], ['C3 G3 C4 E4','G4 - - E4 - .'],
      ['D3 A3 D4 F4','F4 A4 D5 C5 - A4'], ['Bb2 F3 Bb3 D4','Bb4 - A4 F4 - D4'],
      ['C3 G3 C4 E4','C4 E4 G4 Bb4 G4 E4'], ['F2 C4 F4 A4','F4 - - . . C4']],
  },
  tea: {
    title:'Пока чай горячий', meter:'4/4', bpm:74, lead:'pipe', answer:'harp', backing:'harp',
    pick:[[1,0],[3,1],[5,2]], pulse:[0], drums:[], bars:[
      ['C3 G3 C4 E4','. . E4 G4 A4 - G4 .'], ['A2 E4 A4 C5','E4 - - . C4 - . .'],
      ['F2 C4 F4 A4','. F4 A4 - C5 - A4 .'], ['G2 D4 G4 B4','G4 - . . D4 E4 G4 .'],
      ['D3 A3 D4 F4','A4 - . C5 D5 - C5 A4'], ['F2 C4 F4 A4','F4 - A4 G4 F4 - . .'],
      ['G2 D4 G4 B4','. D4 G4 A4 B4 - G4 .'], ['C3 G3 C4 E4','E4 - D4 . C4 - - .']],
  },
  smokehouse: {
    title:'У догорающих углей', meter:'6/8', bpm:59, lead:'strings', answer:'bow', backing:'strings',
    pick:[[2,0],[4,1,2]], pulse:[0,3], drums:[0], bars:[
      ['E3 B3 E4 G4','E4 - . B3 D4 E4'], ['D3 A3 D4 F#4','F#4 - E4 D4 - .'],
      ['A2 E3 A3 C4','A3 C4 E4 G4 - E4'], ['B2 F#3 B3 D4','D4 - - B3 . .'],
      ['G2 D4 G4 B4','B4 - G4 D4 E4 G4'], ['C3 G3 C4 E4','E4 - G4 A4 G4 .'],
      ['D3 A3 D4 F#4','F#4 - A4 G4 F#4 D4'], ['E3 B3 E4 G4','E4 - - . B3 .']],
  },
};

const MUSIC_ORDER = [0,1,2,3, 0,1,2,7, 4,5,6,3, 0,5,6,7];
const musicArrangements = new Map();
function noteNumber(note) {
  const [, letter, accidental, octave] = /^([A-G])([#b]?)(\d)$/.exec(note);
  return (Number(octave)+1)*12 + {C:0,D:2,E:4,F:5,G:7,A:9,B:11}[letter] + (accidental==='#'?1:accidental==='b'?-1:0);
}
function arrangeMusic(theme) {
  if (musicArrangements.has(theme)) return musicArrangements.get(theme);
  const score=BIOME_SCORES[theme], compound=score.meter==='6/8';
  const step=60/score.bpm/(compound?3:2);
  const events=[];
  let slot=0;
  for (const [bar, index] of MUSIC_ORDER.entries()) {
    const [voicing, tune]=score.bars[index];
    const [bass,...chord]=voicing.split(' ').map(noteNumber), notes=tune.split(' ');
    const phraseEnd=bar%4===3, middle=bar>=8 && bar<12;
    function add(i, instrument, pitch, length, volume, seat) {
      // Small, repeatable differences between the three players. The underlying pulse stays steady.
      const sway=compound && i%3===2 ? .016 : 0;
      const touch=Math.sin(bar*19.1 + i*7.3 + pitch*.23);
      const time=Math.max(0,(slot+i+sway)*step + touch*.007 + (seat==='picking'?.009:0));
      events.push({time,instrument,pitch,duration:length*step,volume:volume*(1+.085*touch),seat});
    }
    const lead=phraseEnd && bar!==15 ? score.answer : score.lead;
    for (let i=0;i<notes.length;i++) {
      if (notes[i]==='.' || notes[i]==='-') continue;
      let end=i+1;
      while (notes[end]==='-') end++;
      const pitch=noteNumber(notes[i]);
      const hold=(end-i)*(lead==='pipe' || lead==='bow'?.87:1.04);
      add(i,lead,pitch,hold,i%3===0?.178:.150,'melody');
    }
    for (const [j,i] of score.pulse.entries()) {
      if (phraseEnd && j>0) continue;
      add(i,'harp',bass+(j?7:0),j?2:3.3,j?.099:.154,'bass');
    }
    for (const [i,...voices] of score.pick) {
      if (phraseEnd && i>=notes.length-2 || (bar===0 && i<2)) continue;
      for (const [finger,voice] of voices.entries()) {
        add(i+finger*.093,score.backing,chord[voice],2.25,voices.length>1?.045:.067,'picking');
      }
    }
    // The recorder or bowed psaltery sustains a harmony under the middle strain.
    if (middle && !phraseEnd && (score.lead==='strings' || score.lead==='harp')) {
      const instrument=theme==='cellar'||theme==='smokehouse'?'bow':'pipe';
      add(compound?3:2,instrument,chord[1],compound?2.45:3.1,.051,'answer');
    }
    for (const [j,i] of score.drums.entries()) {
      if (bar<2 || phraseEnd || (theme==='cellar' && bar%2===0)) continue;
      add(i,j || i!==0?'rim':'drum',48,1.05,.075,'drum');
    }
    slot+=notes.length;
  }
  events.sort((a,b)=>a.time-b.time);
  const arrangement={events,duration:slot*step};
  musicArrangements.set(theme,arrangement);
  return arrangement;
}
const noiseBuffers = new WeakMap();
function noiseSource(ac) {
  if (!noiseBuffers.has(ac)) {
    const buf=ac.createBuffer(1,Math.ceil(ac.sampleRate*.59),ac.sampleRate), data=buf.getChannelData(0);
    let seed=81271;
    for (let i=0;i<data.length;i++) {seed=(Math.imul(seed,1664525)+1013904223)>>>0; data[i]=seed/2147483648-1;}
    noiseBuffers.set(ac,buf);
  }
  const s=ac.createBufferSource(); s.buffer=noiseBuffers.get(ac); s.loop=true; return s;
}
function envelope(ac, out, when, attack, duration, level, pluck) {
  const g=ac.createGain(), end=when+duration;
  g.gain.setValueAtTime(.00001,when);
  g.gain.linearRampToValueAtTime(level,when+attack);
  if (pluck) g.gain.exponentialRampToValueAtTime(level*.15,when+attack+(duration-attack)*.62);
  else g.gain.exponentialRampToValueAtTime(level*.70,Math.max(when+attack,end-.045));
  g.gain.exponentialRampToValueAtTime(.00001,end);
  g.connect(out); return g;
}
function noiseTap(ac,out,at,hz,q,length,vol) {
  const s=noiseSource(ac), f=ac.createBiquadFilter(); f.type='bandpass'; f.frequency.value=hz; f.Q.value=q;
  s.connect(f).connect(envelope(ac,out,at,.006,length,vol,true)); s.start(at); s.stop(at+length);
}
function resonantTap(ac,out,at,hz,endHz,length,vol) {
  const o=ac.createOscillator(); o.frequency.setValueAtTime(hz,at); o.frequency.exponentialRampToValueAtTime(endHz,at+length);
  o.connect(envelope(ac,out,at,.004,length,vol,true)); o.start(at); o.stop(at+length);
}
const musicBuffers=new WeakMap();
function recordedNote(ac, instrument, pitch) {
  const choices=TAVERN_SAMPLES[instrument];
  const sample=choices.reduce((a,b)=>Math.abs(a[0]-pitch)<=Math.abs(b[0]-pitch)?a:b);
  if (!musicBuffers.has(ac)) musicBuffers.set(ac,new Map());
  const cache=musicBuffers.get(ac);
  if (!cache.has(sample)) {
    const bytes=atob(sample[1]), buffer=ac.createBuffer(1,bytes.length/2,22050);
    const channel=buffer.getChannelData(0);
    for (let i=0;i<channel.length;i++) {
      const value=bytes.charCodeAt(2*i) | (bytes.charCodeAt(2*i+1)<<8);
      channel[i]=(value>=32768?value-65536:value)/32768;
    }
    cache.set(sample,buffer);
  }
  return {buffer:cache.get(sample),rate:2**((pitch-sample[0])/12)};
}
function playScoreNote(ac,bus,at,{instrument,pitch,volume,duration,seat}) {
  const {buffer,rate}=recordedNote(ac,instrument,pitch);
  const source=ac.createBufferSource(), gain=ac.createGain();
  source.buffer=buffer; source.playbackRate.value=rate;
  const sustained=instrument==='bow' || instrument==='pipe';
  const release=sustained?.105:seat==='bass'?.48:.31;
  const end=at+Math.min(buffer.duration/rate,duration+release);
  gain.gain.setValueAtTime(volume,at);
  gain.gain.setValueAtTime(volume,Math.max(at,end-release));
  gain.gain.exponentialRampToValueAtTime(.00001,end);
  source.connect(gain).connect(bus.seats[seat]);
  source.start(at); source.stop(end);
}
function musicBus(ac, destination) {
  const input=ac.createGain(), output=ac.createGain(), seats={}; output.gain.value=.74;
  input.connect(output).connect(destination);
  for (const [name,pan] of Object.entries({bass:0,melody:.07,picking:-.25,answer:.27,drum:-.12})) {
    if (ac.createStereoPanner) {
      const side=ac.createStereoPanner(); side.pan.value=pan; side.connect(input); seats[name]=side;
    } else seats[name]=input;
  }
  // Short, damped reflections, as if the players sat around one table.
  const walls=ac.createBiquadFilter(); walls.type='lowpass'; walls.frequency.value=2200;
  input.connect(walls);
  for (const [seconds,level] of [[.031,.13],[.064,.09],[.103,.045]]) {
    const delay=ac.createDelay(.15), gain=ac.createGain();
    delay.delayTime.value=seconds; gain.gain.value=level;
    walls.connect(delay).connect(gain).connect(output);
  }
  return {seats,output};
}
let playingMusic = null;
function duckMusic(level = .32, hold = .20) {
  if (!playingMusic || audioMuted || !soundEnabled) return;
  const gain=playingMusic.bus.output.gain, now=AC.currentTime;
  if (now<playingMusic.duckUntil) {
    level=Math.min(level,playingMusic.duckLevel);
    hold=Math.max(hold,playingMusic.duckUntil-now);
  }
  playingMusic.duckLevel=level;
  playingMusic.duckUntil=now+hold;
  gain.cancelScheduledValues(now);
  gain.setTargetAtTime(level,now,.018);
  gain.setTargetAtTime(.74,playingMusic.duckUntil,.12);
}
function updateMusic(theme) {
  if (playingMusic && playingMusic.theme !== theme) {
    const output=playingMusic.bus.output;
    if (AC.state==='running') {
      output.gain.cancelScheduledValues(AC.currentTime);
      output.gain.setTargetAtTime(.00001,AC.currentTime,.009);
      setTimeout(()=>output.disconnect(),60);
    } else output.disconnect();
    playingMusic=null;
  }
  if (!theme || !AC || !soundEnabled || audioMuted || AC.state!=='running') return;
  if (typeof TAVERN_SAMPLES==='undefined') return;
  const now=AC.currentTime;
  if (!playingMusic) playingMusic={theme, score:arrangeMusic(theme), bus:musicBus(AC, AC.destination), start:now+.025, index:0};
  const track=playingMusic, {events,duration}=track.score;
  if (now-track.start>=duration) {track.start+=Math.floor((now-track.start)/duration)*duration;track.index=0;}
  while (track.start + events[track.index].time < now+.18) {
    const event=events[track.index++], at=track.start+event.time;
    if (at>=now-.01) playScoreNote(AC,track.bus,Math.max(now,at),event);
    if (track.index===events.length) {track.index=0;track.start+=duration;}
  }
}
