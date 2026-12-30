// Run after audit_balance, audit_layouts --json and audit_exams --json. No game code is loaded.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const out = path.resolve(__dirname, '../shots/balance');
const load = name => JSON.parse(fs.readFileSync(path.join(out, name + '.json'), 'utf8'));
const write = (name, data) => fs.writeFileSync(path.join(out, name), data);
const modes = {
  touch:'Касания', upgraded:'Касания с прокачкой', keyboard:'Клавиатура', pause:'Пауза 0,3 с',
  timing:'Смена ритма при повторах', aim:'Расчёт прыжка',
  soft:'Без каждого 4-го ножа', softUp:'Без каждого 4-го + прокачка',
  fewer:'Без каждого 2-го ножа', combined:'Без каждого 2-го + прокачка'
};
const names = {kitchen:'Кухня',fridge:'Холодильник',oven:'Духовка',cellar:'Погреб',feast:'Зал',
  bakery:'Пекарня',tea:'Чайная',smokehouse:'Коптильня'};
const runs = Object.fromEntries(Object.keys(modes).map(k=>[k,load(k)]));
const layouts = load('layouts'), exams = load('exams');
const keys = rows => rows.map(r=>[r.n,r.seed,r.theme,r.total]);
const count = (rows,f) => rows.filter(f).length;
assert.equal(layouts.rows.length,3000);
assert.equal(layouts.summary.length,30);
assert.equal(exams.results.length,240);
assert.equal(new Set(exams.results.map(r=>[r.n,r.seed,r.foodFirst].join('/'))).size,240);
assert.equal(new Set(layouts.rows.map(r=>[r.n,r.seed].join('/'))).size,3000);
assert.deepEqual(layouts.summary.map(r=>r.n), Array.from({length:30},(_,i)=>i+1));
assert.equal(new Set(runs.touch.map(r=>r.seed)).size,20);
assert.equal(new Set(runs.touch.map(r=>r.n+'-'+r.seed)).size,600);
for (const [mode,rows] of Object.entries(runs)) {
  assert.equal(rows.length,600,mode);
  assert.deepEqual(keys(rows),keys(runs.touch),mode);
  const control = {soft:'touch',softUp:'upgraded',fewer:'touch',combined:'upgraded'}[mode];
  if (control) assert.deepEqual(rows.filter(r=>r.n<13),runs[control].filter(r=>r.n<13),mode);
}
function measure(rows) {
  assert.equal(rows.length,20);
  const finished = rows.filter(r=>r.status==='finish');
  const deaths = rows.flatMap(r=>r.deaths);
  const failed = rows.filter(r=>r.deaths.length);
  return {
    first: count(finished,r=>!r.deaths.length), finish:finished.length,
    failedFirst:failed.length, firstKnife:count(failed,r=>r.deaths[0][0]==='knife'),
    s: count(finished,r=>r.rank==='S'), fed:count(finished,r=>r.checks.food),
    fast:count(finished,r=>r.checks.time), deaths:deaths.length, knives:count(deaths,d=>d[0]==='knife')
  };
}
const towers = layouts.summary.map(({n,theme,idle2s})=>{
  assert.ok(names[theme]);
  const stats = {};
  for (const [k,rows] of Object.entries(runs)) {
    const group = rows.filter(r=>r.n===n);
    assert.ok(group.every(r=>r.theme===theme));
    stats[k] = measure(group);
  }
  return {n,name:names[theme],idle2s,stats};
});
const trials = exams.results.filter(r=>r.foodFirst&&r.finished&&r.withinTime).map(r=>[r.n,r.eaten,r.total]);
assert.equal(count(trials,([,a,b])=>100*a>=80*b),exams.summary.at(-1).S);
// The written observations in this edition describe a fixed build and sample.
// Guard against accidentally combining them with results from another economy.
const economy = load('economy');
const first = economy.runs.summary[0], eighth = economy.runs.summary[7], next = economy.upgraded[10];
assert.deepEqual([first.worlds,first.wallet[0],first.wallet[2]], [20,53,88]);
assert.deepEqual([eighth.worlds,eighth.early31,eighth.target,economy.plans.early31.strength], [19,19,8,31]);
assert.deepEqual([next.worlds,next.available[0],next.available[2]], [18,3486,4186]);
assert.deepEqual(['sprout','crust','looks'].map(k=>economy.plans[k].price), [50,45,2970]);
assert.deepEqual([exams.summary.at(-1).controlS,exams.summary.at(-1).S], [3,51]);
const data = {towers,modes,trials};
const template = fs.readFileSync(path.join(__dirname,'balance.html'),'utf8');
assert.equal(template.split('__MEASUREMENTS__').length,2);
write('index.html',template.replace('__MEASUREMENTS__',()=>JSON.stringify(data)));
const csv = [['Башня','Биом','Сценарий','Раскладок','С первого раза','Финиш','S','Вовремя','Хватило еды','Смертей за все попытки','Из них от ножей','Миров с гибелью','Первая смерть от ножа','Урон за 2 с из 100 стартов без ввода в исходной игре']];
for (const t of towers) for (const [mode,x] of Object.entries(t.stats))
  csv.push([t.n,t.name,modes[mode],20,x.first,x.finish,x.s,x.fast,x.fed,x.deaths,x.knives,x.failedFirst,x.firstKnife,t.idle2s]);
write('towers.csv','\uFEFF'+csv.map(row=>row.join(';')).join('\r\n')+'\r\n');
const table = [
  '# Сводка по 30 башням','',
  'На строку приходится 20 миров. Пара чисел показывает финиши с первой попытки и все финиши с учётом повторов. Звёздочкой отмечены экзамены. В столбцах с ножами указаны смерти за все попытки без покупок при управлении касаниями. Описание сценариев есть в [отчёте](README.md).','',
  '| Башня | Биом | Касания | С покупками | Клавиши | Ножи / все смерти | Убрали каждый 4-й | То же с покупками |',
  '|---:|---|---:|---:|---:|---:|---:|---:|'
];
const pair = m=>m.first+' / '+m.finish;
for (const {n,name,stats:s} of towers)
  table.push('| '+[n+(n%5?'':' ★'),name,pair(s.touch),pair(s.upgraded),pair(s.keyboard),s.touch.knives+' / '+s.touch.deaths,pair(s.soft),pair(s.softUp)].join(' | ')+' |');
fs.writeFileSync(path.resolve(__dirname,'../docs/balance/towers.md'),table.join('\n')+'\n');
console.log('Verified 6,000 tower runs, 3,000 layouts and 240 exam attempts. Report and CSV in shots/balance/.');
