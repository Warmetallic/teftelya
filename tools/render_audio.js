// Render the in-game instruments and reactions with Chromium's offline Web Audio engine.
// Output is a listening copy; the game plays the same score directly, without downloads.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {spawnSync, execFileSync} = require('node:child_process');
const {profiles, root} = require('./mobile');
const output = path.join(root,'shots','audio','tavern');

function encode(name, pcm) {
  const result=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','s16le','-ar','44100',
    '-ac','2','-i','pipe:0','-c:a','libmp3lame','-q:a','3',path.join(output,name+'.mp3')],{input:pcm});
  if (result.status!==0) throw result.error || new Error(result.stderr.toString());
}
async function main() {
  fs.mkdirSync(output,{recursive:true});
  const browser=await profiles.android.engine.launch();
  try {
    const page=await browser.newPage();
    await page.addScriptTag({content:'function expose() {}'});
    await page.addScriptTag({path:path.join(root,'assets','music','tavern-samples.js')});
    for (const file of ['audio','music','tefa-voice']) await page.addScriptTag({path:path.join(root,'src',file+'.js')});
    const themes=await page.evaluate(()=>Object.keys(BIOME_SCORES));
    const excerpts=[], playlist=['#EXTM3U'];
    for (const theme of [...themes,'tefa-and-effects']) {
      const encoded=await page.evaluate(async theme=>{
        const rate=44100;
        let channels;
        if (theme==='tefa-and-effects') {
          const cues=[()=>sfx.jump(4),()=>landingSound('plate',610),()=>sfx.eat(),()=>{sfx.hit();tefaVoice('hurt');},
            ()=>sfx.die(),()=>sfx.checkpoint(),()=>sfx.big(),()=>sfx.finish(),
            ()=>landingSound('shelf',600),()=>landingSound('dough',600),()=>sfx.crumble(),()=>biomeTell.knife(),()=>biomeTell.steam(),()=>biomeTell.rat(),()=>biomeTell.brew()];
          const spacing=Math.round(.80*rate);
          channels=[new Float32Array(cues.length*spacing),new Float32Array(cues.length*spacing)];
          for (const [i,cue] of cues.entries()) {
            AC=new OfflineAudioContext(2,spacing,rate); tefaSpeech=null; quietVoiceUntil=0;
            cue();
            const sound=await AC.startRendering();
            for (let c=0;c<2;c++) channels[c].set(sound.getChannelData(c),i*spacing);
          }
        } else {
          const {events,duration}=arrangeMusic(theme), frames=Math.round(duration*rate);
          // Warm up the room and any ringing note from the tail before the cut at the loop seam.
          const preroll=2, ctx=new OfflineAudioContext(2,frames+rate*preroll,rate), mix=musicBus(ctx,ctx.destination);
          for (const e of events) {
            const tail=preroll+e.time-duration;
            if (tail>=0) playScoreNote(ctx,mix,tail,e);
            playScoreNote(ctx,mix,preroll+e.time,e);
          }
          const sound=await ctx.startRendering();
          channels=[sound.getChannelData(0).subarray(rate*preroll),sound.getChannelData(1).subarray(rate*preroll)];
        }
        const pcm=new Int16Array(channels[0].length*2);
        let peak=0, energy=0;
        for (let i=0;i<channels[0].length;i++) for (let c=0;c<2;c++) {
          const v=channels[c][i]; peak=Math.max(peak,Math.abs(v)); energy+=v*v;
          pcm[2*i+c]=Math.max(-32767,Math.min(32767,Math.round(v*32767*2.7)));
        }
        const bytes=new Uint8Array(pcm.buffer), chunks=[];
        for (let i=0;i<bytes.length;i+=0x6000) chunks.push(btoa(String.fromCharCode(...bytes.subarray(i,i+0x6000))));
        return {base64:chunks.join(''),title:BIOME_SCORES[theme]?.title,peak,rms:Math.sqrt(energy/pcm.length),seconds:pcm.length/(2*rate)};
      },theme);
      assert.ok(encoded.rms>.003 && encoded.peak*2.7<1,theme+' silence or clipping');
      const pcm=Buffer.from(encoded.base64,'base64');
      encode(theme,pcm);
      if (theme!=='tefa-and-effects') {
        playlist.push('#EXTINF:'+Math.round(encoded.seconds)+','+encoded.title,theme+'.mp3');
        const frames=44100*7, slice=Buffer.from(pcm.subarray(0,frames*4));
        for (let i=0;i<frames;i++) {
          const fade=Math.min(1,i/650,(frames-1-i)/5000);
          for (let c=0;c<2;c++) {const p=i*4+c*2;slice.writeInt16LE(Math.round(slice.readInt16LE(p)*fade),p);}
        }
        excerpts.push(slice,Buffer.alloc(4410*4));
      }
      console.log(theme,encoded.seconds.toFixed(1)+'s','RMS',encoded.rms.toFixed(3),'peak',encoded.peak.toFixed(3));
    }
    encode('eight-biomes',Buffer.concat(excerpts));
    fs.writeFileSync(path.join(output,'Тефтеля.m3u8'),playlist.join('\n')+'\n');
    execFileSync('zip',['-q','-j','teftelya-ost.zip','Тефтеля.m3u8',...themes.map(id=>id+'.mp3')],{cwd:output});
  } finally {await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
