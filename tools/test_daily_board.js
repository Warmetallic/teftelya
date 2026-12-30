// node tools/test_daily_board.js — только тестовый SDK, без отправки игровых данных.
const assert = require('node:assert/strict');
const env = require('./_env');
const midnight = Date.UTC(2026,11,30), day = midnight / 86400000;
const score = (cs,d=day) => (d - 20454 + 1) * 100000 + (100000 - cs);
const entry = (rank,cs,name,d) => ({rank,score:score(cs,d),player:{publicName:name}});
async function setup({auth=true,own=null,entries=[]}={}) {
  const state = {now:midnight,elapsed:0,auth,own,entries,read:0,check:0,writes:[],available:[]};
  const sdk = {
    serverTime:() => state.now,
    getStorage:async () => global.localStorage,
    getPlayer:async () => ({isAuthorized:() => state.auth}),
    isAvailableMethod:async name => { state.available.push(name); return state.auth; },
    leaderboards:{
      async getPlayerEntry(name) {
        assert.equal(name,'tefaDaily');
        state.check++;
        if (!state.own) throw {code:'LEADERBOARD_PLAYER_NOT_PRESENT'};
        return state.own;
      },
      async setScore(name,value) {
        assert.equal(name,'tefaDaily');
        state.writes.push(value);
        state.own = {rank:1,score:value,player:{publicName:'Я'}};
      },
      async getEntries(name,options) {
        assert.equal(name,'tefaDaily');
        assert.deepEqual(options,{quantityTop:5,quantityAround:1,includeUser:state.auth});
        state.read++;
        return {entries:[...state.entries,...(state.own ? [state.own] : [])],userRank:state.own?.rank || 0};
      },
    },
  };
  const g = env({}, {YaGames:{init:async () => sdk}, cfg:{dailyTimeoutMs:30}});
  const {YG,dailyClock,dailyLeaderboard} = g.dbg();
  await YG.init();
  global.performance.now = () => state.elapsed;
  return {state,sdk,clock:dailyClock,board:dailyLeaderboard};
}

(async () => {
  {
    const {state,sdk,clock,board} = await setup();
    assert.deepEqual(clock(),{day,now:midnight,trusted:true});
    state.now--;
    assert.equal(clock().day,day-1);
    assert.equal((await board(day,1234)).status,'expired');
    for (state.now of [null,NaN,Infinity,'12345',0]) assert.equal(clock().trusted,false);
    sdk.serverTime = () => { throw Error('Clock unavailable'); };
    assert.equal(clock().day,Math.floor(Date.now()/86400000));
    assert.deepEqual(await board(day,1234),{status:'offline',rows:[],mine:null});
    assert.equal(state.check,0);
    assert.equal(state.read,0);
  }
  {
    const {state,board} = await setup({auth:false,entries:[
      entry(4,4444,{}),entry(1,1111,' A\u202E\n  B '),entry(2,2222,'🧀'.repeat(50)),entry(3,3333,''),
      entry(5,5555,'Вчера',day-1),entry(6,6666,'Сосед'),entry(7,7777,'Завтра',day+1),
      null,{rank:5,score:score(0)},{rank:5,score:String(score(9999))},
    ]});
    const result = await board(day,2345);
    assert.equal(result.status,'guest');
    assert.equal(result.mine,null);
    assert.deepEqual(result.rows.map(r => [r.rank,r.name,r.cs,r.me]),
      [[1,'A B',1111,false],[2,'🧀'.repeat(28),2222,false],[3,'',3333,false],[4,'',4444,false]]);
    assert.equal(state.check,0);
    assert.deepEqual(state.writes,[]);
    state.auth = true;
    assert.equal((await board(day)).status,'ok');
    assert.equal(state.read,2);
  }
  {
    const {state,board} = await setup({own:entry(42,4321,'С другого устройства'),entries:[entry(1,1111,'A')]});
    const {mine,rows} = await board(day,5555);
    assert.deepEqual(mine,{rank:42,name:'С другого устройства',cs:4321,me:true});
    assert.deepEqual(rows,[{rank:1,cs:1111,name:'A',me:false}]);
    assert.deepEqual(state.writes,[]);
    await board(day,4321);
    assert.equal(state.check,1);
    assert.equal(state.read,1);
    state.elapsed += 15001;
    state.own = entry(1,2222,'С другого устройства');
    await board(day,3333);
    assert.deepEqual(state.writes,[]);
    assert.equal(state.check,2);
  }
  {
    const {state,board} = await setup();
    for (const cs of [100000,100001,-1,NaN,Infinity,'1',1.5]) assert.equal((await board(day,cs)).status,'error');
    assert.equal(state.check,0);
    const results = await Promise.all(Array.from({length:12}, () => board(day,99999)));
    assert.ok(results.every(r => r.status === 'ok' && r.mine.cs === 99999 && r.rows[0].me));
    assert.equal(state.read,1);
    assert.deepEqual(state.available,['leaderboards.getPlayerEntry','leaderboards.setScore']);
    assert.deepEqual(state.writes,[score(99999)]);
    state.elapsed += 3000;
    await Promise.all([board(day,1),board(day,2000),board(day)]);
    assert.deepEqual(state.writes,[score(99999),score(1)]);
    assert.equal(state.read,2);
    state.now += 86400000;
    assert.equal((await board(day,123)).status,'expired');
    assert.deepEqual(await board(day+1),{status:'ok',rows:[],mine:null});
    state.elapsed += 3000;
    await board(day+1,99999);
    assert.ok(state.writes[2] > state.writes[1]);
  }
  {
    const {state,sdk,board} = await setup();
    sdk.isAvailableMethod = async name => name !== 'leaderboards.setScore';
    assert.equal((await board(day,900)).status,'error');
    state.elapsed += 3001;
    sdk.isAvailableMethod = async () => true;
    sdk.leaderboards.getPlayerEntry = async () => { throw Error('Network failed'); };
    assert.equal((await board(day,900)).status,'error');
    state.elapsed += 3001;
    let late;
    sdk.leaderboards.getPlayerEntry = () => new Promise(resolve => { late = resolve; });
    assert.equal((await board(day,900)).status,'error');
    late(entry(1,999,'Прежний рекорд'));
    state.elapsed += 3001;
    sdk.leaderboards.getPlayerEntry = async () => { state.now += 86400000; return entry(1,999,'Вчера'); };
    assert.equal((await board(day,900)).status,'expired');
    assert.deepEqual(state.writes,[]);
    sdk.leaderboards.getEntries = async () => { state.now += 86400000; return {entries:[entry(1,999,'Вчера',day+1)]}; };
    assert.deepEqual(await board(day+1),{status:'expired',rows:[],mine:null});
  }
  {
    const {state,sdk,board} = await setup();
    navigator.onLine = false;
    assert.equal((await board(day,123)).status,'offline');
    navigator.onLine = true;
    sdk.leaderboards.getEntries = async () => { state.read++; throw Error('404'); };
    for (let i=0;i<30;i++) assert.equal((await board(day)).status,'error');
    assert.equal(state.read,1);
    for (let i=0;i<30;i++) {
      state.elapsed += 3001;
      assert.equal((await board(day)).status,'error');
    }
    assert.equal(state.read,20);
    state.elapsed += 300001;
    await board(day);
    assert.equal(state.read,21);
  }
  console.log('test_daily_board ok');
})().catch(err => { console.error(err); process.exitCode = 1; });
