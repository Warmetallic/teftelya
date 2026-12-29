// node tools/test_foley.js — 30 событий, 32 утверждённых дубля, без браузера и аудиоустройства.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {createHash} = require('node:crypto');
const env = vm.createContext({atob, expose() {}});
const run = (code, filename) => vm.runInContext(code, env, {filename, displayErrors:false});
for (const name of ['foley-samples.js', 'audio.js']) {
  run(fs.readFileSync(path.join(__dirname, '..', 'src', name), 'utf8'), name);
}
const bank = run('FOLEY_SOUNDS');
const cues = run(`({
  '01':biomeTell.steam, '02':trapSound.steam, '07':()=>sfx.jump(4,'spring'),
  '10':sfx.hit, '14':sfx.smash, '18':(speed=530)=>landingSound('board',speed), '20':sfx.crumble,
  '22':()=>sfx.eat('pasta'), '23':()=>sfx.eat('meat'), '24':pickupSound.sauce, '26':pickupSound.parsley,
  '30':biomeTell.knife, '31':trapSound.knife, '33':trapSound.icicle, '35':trapSound.rat, '37':trapSound.pepper,
  '38':biomeTell.flour, '39':trapSound.flour, '41':trapSound.brew, '42':biomeTell.smoke, '43':trapSound.smoke,
  '47':trapSound.chain, '48':trapSound.spring, '49':trapSound.snap, '51':trapSound.tape,
  '52':trapSound.mallet, '54':trapSound.roller, '55':trapSound.hood, '58':trapSound.grater, '62':sfx.dress
})`);
assert.deepEqual(Object.keys(bank).sort(), [...Object.keys(cues), '18b', '22b'].sort());
// Fingerprint the approved PCM by catalogue number, independent of source formatting.
const hash = createHash('sha256');
for (const id of Object.keys(bank).sort()) hash.update(id).update(Buffer.from(bank[id], 'base64'));
assert.equal(hash.digest('hex'), '747982df609a94e7c14c3fdcef4f5acae4264b577f7dc085ae0ca80e7872229b');

const played = [];
function resetContext() {
  env.ctx = {
    currentTime: 3, destination: {}, state: 'running',
    suspend() { this.state = 'suspended'; }, resume() { this.state = 'running'; },
    createBuffer(channels, frames, rate) {
      assert.equal(channels, 1);
      assert.equal(rate, 44100);
      const pcm = new Float32Array(frames);
      return {getChannelData() { return pcm; }};
    },
    createBufferSource() {
      return {
        connect(node) { this.output = node; return node; },
        start(when) {
          assert.ok(!this.loop);
          const gain = this.output.gain?.value ?? 1;
          assert.equal(this.output.output ?? this.output, env.ctx.destination);
          played.push({buffer:this.buffer, gain, when});
        }
      };
    },
    createGain() { return {gain:{}, connect(node) { this.output = node; return node; }}; }
  };
  run('AC=ctx');
}
function check(id, {delay=0, gain=1, speed}={}) {
  cues[id.slice(0,2)](speed);
  assert.equal(played.length, 1, id);
  const event = played.pop();
  assert.equal(event.when, env.ctx.currentTime + delay, id);
  assert.equal(event.gain, gain, id);
  const pcm = event.buffer.getChannelData(0), bytes = Buffer.from(bank[id], 'base64');
  assert.equal(pcm.length*2, bytes.length, id);
  for (let i=0; i<pcm.length; i++) assert.equal(pcm[i], bytes.readInt16LE(2*i)/32768, id);
  return event.buffer;
}
for (const [id, play] of Object.entries(cues)) {
  resetContext();
  run('setSound(false)'); play();
  run('muteAudio(); setSound(true)'); play();
  assert.equal(played.length, 0, id);
  run('unmuteAudio()');
  const first = check(id);
  if (id+'b' in bank) check(id+'b');
  assert.equal(check(id), first, id);
  resetContext();
  assert.notEqual(check(id), first, id);
}
resetContext();
check('18', {speed:265, gain:.5}); check('22');
check('18b', {speed:850}); check('22b');
check('48'); check('10');
check('49'); check('10', {delay:.062});
env.ctx.currentTime += .1;
check('10');
check('49'); resetContext(); check('10');
console.log('PASS 30 sound cues, 32 PCM takes, mute, alternation, gain and trap timing');
