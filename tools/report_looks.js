'use strict';
// node tools/report_looks.js > shots/retake/final/looks.md
// Input can be regenerated with TEFT_AUDIT_DIR=shots/retake/final node tools/audit_balance.js upgraded
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const noop = () => {};
const ctx = new Proxy({}, {get: (_,key) => /Gradient$/.test(key) ? () => ({addColorStop: noop}) : noop});
const d = require('./_env')(ctx, {
  instrument: src => src + '\nexpose({offerFor,TAILOR_PRICES,skinName});',
}).dbg();
d.setLang('ru');

const old = {sprout:50,bow:100,cherry:140,glasses:220,shades:270,mustache:340,beanie:450,pretzel:600,teacup:800};
const prices = d.TAILOR_PRICES;
const sum = list => list.reduce((a,b) => a+b,0);
const original = sum(Object.values(old));
const repriced = sum(Object.keys(old).map(key => prices[key]));
const total = sum(Object.values(prices));
const extra = total-repriced;
assert.deepEqual([Object.keys(prices).length, original, repriced, extra, total], [12,2970,5620,11000,16620],
  'Проверьте цены и контрольную сумму каталога');

const file = process.argv[2] || path.join(__dirname,'../shots/retake/final/upgraded.json');
const campaigns = Object.values(Object.groupBy(JSON.parse(fs.readFileSync(file,'utf8')), r => r.seed));
assert.equal(campaigns.length,20);
const runs = campaigns.map(rows => {
  assert.equal(rows.length,30);
  Object.assign(d.save,d.migrate(null));
  const chain=[];
  let free=0;
  for (const r of rows) {
    assert.equal(r.n,chain.length+1);
    assert.ok(r.uninterrupted);
    assert.equal(r.wallet,free+r.gain);
    assert.deepEqual(r.up,d.save.up);
    if (r.status==='limit') break;
    assert.equal(r.status,'finish');
    free=r.wallet;
    d.save.tower=r.n+1;
    // The audit stores the wallet before purchases and stops shopping after tower 29.
    for (const key of r.n===30 ? [] : r.bought) {
      assert.ok(Object.hasOwn(r.up,key));
      const {price,full,locked}=d.offerFor(key);
      assert.ok(!full && !locked && free>=price);
      free-=price;
      d.save.up[key]++;
    }
    chain.push({n:r.n,free});
  }
  // Spending this cumulative amount leaves every later recorded upgrade affordable.
  let safe=Infinity;
  for (let i=chain.length-1;i>=0;i--) chain[i].safe=safe=Math.min(safe,chain[i].free);
  return chain;
});

const fmt = x => x.toLocaleString('ru-RU');
const print = console.log;
function milestone(name,price,cost) {
  const ns=runs.map(run => run.find(r => r.safe>=cost)?.n).filter(Boolean).sort((a,b)=>a-b);
  const mid=Math.floor(ns.length/2);
  const median=ns.length ? fmt((ns[mid]+ns[Math.floor((ns.length-1)/2)])/2) : '—';
  const range=ns.length ? ns[0]===ns.at(-1) ? ns[0] : ns[0]+'–'+ns.at(-1) : '—';
  print('| '+[name,price ? fmt(price) : '—',fmt(cost),median,range,ns.length+'/'+runs.length].join(' | ')+' |');
}
print('# Когда хватает монет на гардероб\n');
print('30 декабря 2026 года. По решению владельца сохранены цены первых четырёх вещей. Тёмные очки подорожали с 270 до 360, усы с 340 до 600, снежная шапка с 450 до 900, крендель с 600 до 1 350, чашка чая с 800 до 1 900. К прежним девяти добавлены шляпа шерифа, шлем пилота и дракончик. За ранее купленные вещи доплата не нужна.\n');
print('20 сенсорных автопрохождений из upgraded.json. Учитываем финиши до первого исчерпания попыток, максимум до башни 30. Доход включает повторы, без рекламы и удвоений.\n');
print('Сначала оплачиваем записанные улучшения по ценам игры. Для косметики берём минимальный остаток от текущего финиша до конца непрерывной серии. Так хватает на все последующие покупки прокачки в записи. После обрыва серии расходы неизвестны.\n');
print('Первые три строки сравнивают отдельные сценарии. Ниже покупаем вещи по возрастанию цены. Медиана и диапазон показывают первый доступный финиш только среди накопивших нужную сумму. В игре можно купить любую вещь сразу, как только на неё хватит монет.\n');
print('| Что куплено | Цена вещи | Потрачено всего | Медиана | Разброс | Накопили |');
print('|---|---:|---:|---:|---:|---:|');
milestone('Прежние 9 по старым ценам',null,original);
milestone('Прежние 9 по новым ценам',null,repriced);
milestone('Все 12, если 9 уже куплены по старым ценам',null,original+extra);
let spent=0;
for (const [id,price] of Object.entries(prices).sort((a,b)=>a[1]-b[1])) {
  spent+=price;
  milestone(d.skinName(id),price,spent);
}
print('\nПроверка суммы для нового игрока — '+fmt(repriced)+' + '+fmt(extra)+' = '+fmt(total)+'. Владельцу прежних девяти остаётся заплатить '+fmt(extra)+'. Экзаменационные награды в расчёт не входят.\n');
print('| Финиш | Дошли | Доступны прежние 9 по старым ценам | Доступны все 12 по новым ценам |');
print('|---:|---:|---:|---:|');
for (const n of [1,5,10,15,19,20,21,25,30]) {
  const here=runs.map(run=>run[n-1]).filter(Boolean);
  const count=cost=>here.filter(r=>r.safe>=cost).length;
  print('| '+[n,here.length,count(original),count(total)].join(' | ')+' |');
}

print('\nДля повторного расчёта см. [сценарий с прокачкой](retake.md#воспроизведение). Из корня проекта выполните `node tools/report_looks.js`. Скрипт читает `shots/retake/final/upgraded.json` или путь из первого аргумента и берёт текущие цены из игры.');
