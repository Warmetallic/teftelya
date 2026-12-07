'use strict';
// Each melody is written in eighth notes. '-' holds a note, '.' leaves a rest.
// A bar pairs the melody with its bass and chord voicing, low to high.
const BIOME_SCORES = {
  kitchen: {
    title:'Ложки к завтраку', bpm:112, swing:.13, lead:'marimba', backing:'guitar', drum:'wood',
    bass:[0,4], comp:[2,5,7], beat:[0,3,6], bars:[
      ['C3 E4 G4 B4','E5 . G5 A5 . G5 E5 .'], ['A2 E4 G4 C5','C5 - E5 . G5 E5 . .'],
      ['D3 F4 A4 C5','F5 . A5 G5 . F5 D5 .'], ['G2 D4 F4 B4','B4 - D5 . G5 - . .'],
      ['F2 E4 A4 C5','A5 - G5 . E5 F5 . .'], ['E3 D4 G4 B4','G5 E5 . D5 E5 . B4 .'],
      ['G2 F4 A4 B4','D5 . F5 . E5 D5 B4 .'], ['C3 E4 G4 A4','C5 - . G4 C5 - . .']],
  },
  fridge: {
    title:'Свет за стеклом', bpm:83, swing:0, lead:'glass', backing:'felt', drum:'frost',
    bass:[0], comp:[1,4,6], beat:[2,7], bars:[
      ['D3 F4 A4 E5','A5 - - . . E5 F5 -'], ['Bb2 F4 A4 D5','D5 - . . F5 - . .'],
      ['F3 A4 C5 G5','. C6 - A5 . G5 - .'], ['C3 E4 G4 D5','G5 - - . E5 - . .'],
      ['G2 D4 F4 A4','D6 - . C6 A5 - . .'], ['D3 F4 A4 C5','F5 - A5 . E5 - . .'],
      ['A2 E4 G4 Bb4','E5 . . G5 Bb5 - A5 .'], ['D3 F4 A4 E5','F5 - E5 . D5 - - .']],
  },
  oven: {
    title:'На малом огне', bpm:126, swing:0, lead:'reed', backing:'marimba', drum:'skin',
    bass:[0,3,6], comp:[1,4,7], beat:[0,2,5,6], bars:[
      ['E3 B3 D4 G4','E5 . G5 E5 . B4 D5 .'], ['C3 G3 B3 E4','E5 - . G5 A5 . G5 .'],
      ['A2 G3 C4 E4','. C5 E5 . A5 G5 E5 .'], ['B2 A3 D#4 F#4','F#5 . D#5 - . B4 . .'],
      ['G2 B3 D4 G4','B5 . A5 G5 . D5 G5 .'], ['A2 G3 C4 E4','E5 G5 A5 . C6 - A5 .'],
      ['B2 A3 D#4 F#4','F#5 . E5 D#5 . B4 D#5 .'], ['E3 G3 B3 D4','E5 - . B4 E5 . . .']],
  },
  cellar: {
    title:'Шорох между банок', bpm:88, swing:.18, lead:'bassoon', backing:'pizz', drum:'wood',
    bass:[0,5], comp:[2,6], beat:[3,7], bars:[
      ['A2 E4 G4 C5','A3 . . C4 E4 - . .'], ['D3 F4 A4 C5','. F4 E4 . D4 - . .'],
      ['E3 E4 G#4 B4','B3 . D4 . G#3 . B3 .'], ['A2 E4 A4 C5','C4 - . . A3 - . .'],
      ['F2 E4 A4 C5','. C4 F4 . A4 - G4 .'], ['D3 D4 F4 A4','F4 . . E4 D4 . A3 .'],
      ['E3 D4 G#4 B4','B3 . D4 E4 . G#3 . .'], ['A2 E4 G4 C5','A3 - . E4 C4 . A3 .']],
  },
  feast: {
    title:'Вальс на троих', bpm:132, swing:0, lead:'concertina', backing:'pizz', drum:'brush',
    bass:[0], comp:[2,4], beat:[0,4], bars:[
      ['F3 A3 C4 F4','C5 - F5 A5 G5 -'], ['A2 E4 G4 C5','E5 - - C5 E5 -'],
      ['Bb2 D4 F4 A4','F5 - Bb5 A5 G5 F5'], ['C3 E4 G4 Bb4','E5 - G5 - . .'],
      ['D3 F4 A4 C5','A5 - D6 C6 A5 -'], ['G2 F4 G4 Bb4','Bb5 - A5 G5 D5 -'],
      ['C3 E4 G4 Bb4','G5 - E5 F5 G5 E5'], ['F3 A3 C4 F4','F5 - - - . .']],
  },
  bakery: {
    title:'Пока подходит тесто', bpm:91, swing:.08, lead:'guitar', backing:'concertina', drum:'brush',
    bass:[0,4], comp:[2,6], beat:[2,6,7], bars:[
      ['G2 D4 G4 B4','B4 D5 G5 - . D5 B4 .'], ['E3 D4 G4 B4','G4 B4 E5 - . D5 . .'],
      ['C3 E4 G4 B4','E5 - G5 E5 . D5 C5 .'], ['D3 F#4 A4 C5','A4 - D5 . F#5 - . .'],
      ['G2 D4 G4 B4','G5 - B5 A5 G5 . D5 .'], ['A2 E4 G4 C5','C5 E5 A5 - G5 E5 . .'],
      ['D3 F#4 A4 C5','D5 . A4 D5 F#5 E5 D5 .'], ['G2 D4 G4 B4','B4 - A4 . G4 - - .']],
  },
  tea: {
    title:'Фарфоровый сад', bpm:76, swing:0, lead:'flute', backing:'harp', drum:'china',
    bass:[0], comp:[0,3,5,7], beat:[4], bars:[
      ['D3 D4 F#4 A4','F#5 - A5 B5 - . A5 .'], ['B2 D4 F#4 A4','F#5 - . E5 D5 - - .'],
      ['G2 D4 G4 B4','. B4 D5 . A5 - B5 .'], ['A2 E4 A4 B4','E5 - - . . A5 . .'],
      ['D3 F#4 A4 B4','A5 B5 D6 - B5 A5 . .'], ['G2 D4 G4 B4','B5 - A5 . F#5 E5 . .'],
      ['A2 E4 A4 B4','E5 . F#5 A5 - . E5 .'], ['D3 D4 F#4 A4','D5 - - . . . A4 .']],
  },
  smokehouse: {
    title:'Копчёный блюз', bpm:96, swing:.28, lead:'harmonica', backing:'felt', drum:'skin',
    bass:[0,2,4,6], comp:[3,7], beat:[2,6,7], bars:[
      ['G2 F4 A4 B4','. D5 F5 - D5 Db5 C5 .'], ['C3 E4 G4 Bb4','G4 . Bb4 C5 . D5 C5 .'],
      ['G2 F4 B4 D5','B4 - . D5 F5 G5 . .'], ['G2 F4 A4 B4','F5 . D5 Db5 C5 Bb4 G4 .'],
      ['C3 E4 G4 Bb4','. G5 Bb5 G5 F5 E5 . .'], ['G2 F4 B4 D5','D5 - . Bb4 B4 D5 . .'],
      ['D3 F#4 A4 C5','A4 . C5 D5 . F5 E5 .'], ['G2 F4 A4 B4','D5 Bb4 B4 . G4 - . .']],
  },
};

const MUSIC_ORDER = [0,1,2,3,0,1,4,3,4,5,2,6,0,5,6,7];
const musicArrangements = new Map();
function noteNumber(note) {
  const [, letter, accidental, octave] = /^([A-G])([#b]?)(\d)$/.exec(note);
  return (Number(octave)+1)*12 + {C:0,D:2,E:4,F:5,G:7,A:9,B:11}[letter] + (accidental==='#'?1:accidental==='b'?-1:0);
}
function arrangeMusic(theme) {
  if (musicArrangements.has(theme)) return musicArrangements.get(theme);
  const score = BIOME_SCORES[theme], step = 30 / score.bpm;
  const events = [];
  let slot = 0;
  for (const [bar, index] of MUSIC_ORDER.entries()) {
    const [voicing, tune] = score.bars[index];
    const [bass, ...chord] = voicing.split(' ').map(noteNumber), notes = tune.split(' ');
    const at = i => (slot + i + (Math.floor(i) % 2 ? score.swing : 0)) * step;
    function add(i, instrument, pitch, length, volume) {
      events.push({time:at(i), instrument, pitch, duration:length*step, volume});
    }
    for (let i=0; i<notes.length; i++) {
      if (notes[i]==='.' || notes[i]==='-') continue;
      let end=i+1;
      while (notes[end]==='-') end++;
      add(i, score.lead, noteNumber(notes[i]), (end-i)*.91, i%2 ? .075 : .095);
    }
    for (const [j, i] of score.bass.entries()) {
      const walk = [0,7,12,7];
      add(i, 'bass', bass + walk[j], j===0 ? 1.65 : 1.42, j===0 ? .086 : .071);
    }
    for (const [j, i] of score.comp.entries()) {
      if (score.backing==='harp' || score.backing==='marimba' || score.backing==='felt' && theme==='fridge') {
        add(i, score.backing, chord[(j+bar)%chord.length], 1.6, .045);
      } else {
        for (const [k,pitch] of chord.entries()) add(i+k*.035, score.backing, pitch, theme==='bakery'?1.5:.85, .022);
      }
    }
    for (const i of score.beat) add(i, score.drum, 50 + (i%3)*3, .46, i%2 ? .020 : .032);
    if (bar===7 || bar===14) add(notes.length-1, score.drum, 63, .38, .043);
    slot += notes.length;
  }
  events.sort((a,b)=>a.time-b.time);
  const arrangement = {events, duration:slot*step};
  musicArrangements.set(theme, arrangement);
  return arrangement;
}

// Harmonic amplitudes, onset and release give the reed, free reed, plucks and flute different envelopes.
const TIMBRES = {
  marimba:    {partials:[1,.11,.08,.28], attack:.007, decay:.26},
  guitar:     {partials:[1,.45,.16,.12,.19,.04], attack:.009, decay:.37},
  pizz:       {partials:[1,.34,.25,.08,.11], attack:.008, decay:.18},
  harp:       {partials:[1,.40,.22,.07,.08], attack:.013, decay:.54},
  glass:      {partials:[1,.11,.05], attack:.012, decay:.63},
  felt:       {partials:[1,.32,.13,.025], attack:.019, decay:.48},
  bass:       {partials:[.8,1,.28,.13], attack:.014, decay:.33},
  reed:       {partials:[1,.12,.55,.09,.16,.06], attack:.032},
  bassoon:    {partials:[.68,.74,1,.26,.34,.10], attack:.043},
  concertina: {partials:[1,.42,.29,.19,.13,.07,.04], attack:.046},
  flute:      {partials:[1,.21,.08,.018], attack:.062},
  harmonica:  {partials:[1,.50,.44,.27,.11,.07], attack:.039},
};
const soundWaves = new WeakMap(), noiseBuffers = new WeakMap();
function pitchedWave(ac, name) {
  if (!soundWaves.has(ac)) soundWaves.set(ac, new Map());
  const waves = soundWaves.get(ac);
  if (!waves.has(name)) {
    const harmonics = Float32Array.from([0,...TIMBRES[name].partials]);
    waves.set(name, ac.createPeriodicWave(new Float32Array(harmonics.length), harmonics));
  }
  return waves.get(name);
}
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
function playScoreNote(ac,out,at,event) {
  const {instrument, pitch, volume, duration} = event;
  const hz=440*2**((pitch-69)/12), spec=TIMBRES[instrument];
  if (!spec) {
    if (instrument==='skin') resonantTap(ac,out,at,158,73,.14,volume*1.7);
    else if (instrument==='wood') {resonantTap(ac,out,at,610+pitch*3,410,.055,volume);noiseTap(ac,out,at,1100,.9,.047,volume);}
    else if (instrument==='china') resonantTap(ac,out,at,1490,1483,.16,volume*.8);
    else noiseTap(ac,out,at,instrument==='frost'?4800:2400,.75,instrument==='frost'?.075:.16,volume*2.4);
    return;
  }
  const o=ac.createOscillator(); o.setPeriodicWave(pitchedWave(ac,instrument));
  const end=spec.decay ? Math.min(duration+.14,spec.decay*1.9) : duration+.045;
  const attack=Math.min(spec.attack,end*.25);
  o.frequency.setValueAtTime(hz*(instrument==='harmonica'?.969:1),at);
  o.frequency.exponentialRampToValueAtTime(hz,at+attack);
  const g=envelope(ac,out,at,attack,end,volume,!!spec.decay);
  o.connect(g); o.start(at); o.stop(at+end);
  if (instrument==='glass' || instrument==='marimba') {
    const ratio=instrument==='glass'?2.71:3.96;
    resonantTap(ac,out,at,hz*ratio,hz*ratio*.998,end*.60,volume*.29);
  } else if (instrument==='concertina' || instrument==='harmonica') {
    const twin=ac.createOscillator(), blend=ac.createGain();
    twin.type='triangle'; twin.frequency.value=hz*1.004; blend.gain.value=.28;
    twin.connect(blend).connect(g); twin.start(at); twin.stop(at+end);
  } else if (instrument==='flute') noiseTap(ac,out,at,1850,.65,.085,volume*.75);
}
function musicBus(ac, destination) {
  const input=ac.createGain(), output=ac.createGain(); output.gain.value=.74;
  input.connect(output).connect(destination);
  // Two quiet early reflections leave the middle clear for the character and warnings.
  for (const [seconds,level,pan] of [[.087,.14,-.55],[.137,.10,.55]]) {
    const delay=ac.createDelay(.2), gain=ac.createGain(); delay.delayTime.value=seconds; gain.gain.value=level;
    input.connect(delay).connect(gain);
    if (ac.createStereoPanner) {const side=ac.createStereoPanner(); side.pan.value=pan; gain.connect(side).connect(output);}
    else gain.connect(output);
  }
  return {input,output};
}
let playingMusic = null;
function duckMusic() {
  if (!playingMusic || audioMuted || !soundEnabled) return;
  const gain=playingMusic.bus.output.gain, now=AC.currentTime;
  gain.cancelScheduledValues(now);
  gain.setTargetAtTime(.32,now,.018);
  gain.setTargetAtTime(.74,now+.20,.12);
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
  const now=AC.currentTime;
  if (!playingMusic) playingMusic={theme, score:arrangeMusic(theme), bus:musicBus(AC, AC.destination), start:now+.025, index:0};
  const track=playingMusic, {events,duration}=track.score;
  if (now-track.start>=duration) {track.start+=Math.floor((now-track.start)/duration)*duration;track.index=0;}
  while (track.start + events[track.index].time < now+.18) {
    const event=events[track.index++], at=track.start+event.time;
    if (at>=now-.01) playScoreNote(AC,track.bus.input,Math.max(now,at),event);
    if (track.index===events.length) {track.index=0;track.start+=duration;}
  }
}
