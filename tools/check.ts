// 빠른 자기 점검: npm run check
import assert from 'node:assert/strict';
import { DELIVER_MIN, EAT_MIN, ORDER, PLAYER_CLEAN_MIN, SERVICE } from '../src/engine/config.ts';
import { orderable, runDay, simulateDay } from '../src/engine/day.ts';
import type { Action, Customer, Plan } from '../src/engine/day.ts';
import { applyMath, makeQuestions, grade } from '../src/math.ts';
import { layout } from '../src/service/layout.ts';
import { ShiftGame } from '../src/service/shift.ts';

const plan: Plan = { prices: { basic: 4000, cheese: 4500 }, qty: { basic: 80, cheese: 40 }, albas: [], staff: [], ads: [{ type: 'flyer', at: 11 }], buy: [], tables: 6, predict: 100 };
const state = { day: 3, cash: 1_500_000, owned: [] };

// 1) 행동이 없는 날 = '아무것도 안 하는' 습관
assert.deepEqual(simulateDay(state, plan, []), simulateDay(state, plan, 'idle'));

// 2) 영업 화면처럼 한 분씩 진행하며 행동을 덧붙인 결과 = 저장된 행동 기록으로 다시 계산한 결과
const log: Action[] = [];
const g = runDay(state, plan, log);
let live = g.next();
while (!live.done) {
  const v = live.value;
  const t = v.t + 1;
  const dirty = v.seats.findIndex((s) => s.state === 'dirty');
  if (dirty >= 0 && t % 7 === 0) log.push({ t, type: 'clean', seat: dirty });
  const hungry = v.seats.findIndex((s) => s.state === 'ready');
  if (v.carrying != null) log.push({ t, type: 'serve', seat: v.carrying });
  else if (hungry >= 0 && t % 5 === 0) log.push({ t, type: 'pick', seat: hungry });
  if (v.queue.some((c) => !c.ordered) && t % 2 === 0) log.push({ t, type: 'order' });
  live = g.next();
}
assert.ok(log.length > 10);
assert.deepEqual(simulateDay(state, plan, [...log]), live.value);
assert.notDeepEqual(live.value, simulateDay(state, plan, 'idle')); // 행동이 결과를 바꾼다

// 직접 서빙은 전달할 때만 한 번 결제된다.
const firstDay = { day: 1, cash: 0, owned: [] };
const ordered = ORDER.walkMin + 1;
const ready = ordered + ORDER.prepMin;
const pick = ready + DELIVER_MIN + 1;
const serve = pick + DELIVER_MIN + 1;
const clean = serve + EAT_MIN + 1;
const service: Action[] = [
  { t: ordered, type: 'order' }, { t: pick, type: 'pick', seat: 0 },
  { t: serve, type: 'serve', seat: 0 }, { t: clean, type: 'clean', seat: 0 },
];
for (const v of runDay(firstDay, plan, service)) {
  if (v.t < ordered) {
    assert.equal(v.revenue, 0);
    assert.equal(!!orderable(v.queue, v.seats, v.t), v.t >= ORDER.walkMin);
  } else if (v.t < ready) assert.equal(v.seats[0].state, 'wait');
  else if (v.t < serve) {
    assert.equal(v.seats[0].state, 'ready');
    if (v.t === ready) assert.equal(v.revenue, 0);
  }
  else if (v.t < serve + EAT_MIN) assert.equal(v.seats[0].state, 'eating');
  else if (v.t < clean) assert.equal(v.seats[0].state, 'dirty');
  else if (v.t < clean + PLAYER_CLEAN_MIN) assert.equal(v.seats[0].state, 'cleaning');
  else {
    assert.equal(v.seats[0].state, 'clean');
    break;
  }
}

// 직접 접수하지 않으면 주방이나 알바가 주문을 대신 받지 않는다.
for (const day of [1,4,15]) {
  const r = simulateDay({...state,day}, {...plan, albas:[{from:10,to:20}]}, []);
  assert.equal(r.revenue,0);
  assert.equal(r.burgersSold,0);
}
const openPlan:Plan={...plan,prices:{basic:4000,soda:1500},qty:{basic:50,soda:30}};
const opening = new ShiftGame(firstDay,openPlan);
for (let t=0;t<5;t++) opening.tick();
assert.ok(opening.customer);
const initial={x:opening.me.x,y:opening.me.y};
opening.go({kind:'order'});
opening.space();
opening.walk(25,0,0);
assert.equal(opening.me.x,initial.x);
assert.equal(opening.log.length,0);
assert.equal(opening.map.near({x:120,y:520},{kind:'order'}),false);
for (let f=0;f<90;f++) opening.walk(20,-1,0);
assert.ok(opening.map.near(opening.me,{kind:'order'}));
opening.go({kind:'order'});
assert.equal(opening.log.length,0);
opening.space();opening.space();
assert.equal(opening.log.length,1);
for(let m=0;m<12;m++)opening.tick();
assert.equal(opening.ready.length,1);
opening.space();
assert.equal(opening.ticket,undefined);
assert.equal(opening.log.length,1);
const demand=simulateDay(firstDay,openPlan,[]);
assert.equal(demand.arrived, 50); // 버거 주문 손님 (세트 포함)
const visitors = new Set<Customer>();
for (const frame of runDay(firstDay, openPlan, [])) {
  for (const customer of frame.queue) visitors.add(customer);
}
assert.equal(visitors.size, 62); // 음료만 사는 손님 12명 포함

// 직접 주문하거나 손에 든 채로 두어도 손님이 무한 대기하지 않는다.
for (const hold of [false,true]) {
  const deadline = hold ? pick + SERVICE.carryMin : ready + SERVICE.directMin;
  for (const v of runDay(firstDay, plan, service.slice(0,hold?2:1))) {
    if (v.t === deadline) {
      assert.equal(v.seats[0].state,'eating');
      assert.equal(v.carrying,null);
      assert.equal(v.sales.filter(s=>s.seat===0).length,1);
      break;
    }
  }
}

// 테이블을 사도 모든 자리에 갈 수 있고, 양방향으로 주방에 돌아올 수 있다.
for (let count=8;count<=12;count++) {
  const map=layout(count), pass=map.goal({ kind:'pick',seat:0 });
  for (let i=0;i<count;i++) {
    const table=map.goal({kind:'serve',seat:i});
    assert.ok(map.path(pass,table).length && map.path(table,pass).length);
    assert.ok(map.near(table,{kind:'clean',seat:i}));
  }
}

// 영업 지원·근무 변경·재고 배송을 실제 화면과 같은 순서로 기록하고 재생한다.
const shop={ ...state, day:15, tables:12 };
const full:Plan={ ...plan, tables:12, albas:[{from:10,to:19}], staff:[{from:11,to:20}],
  prices:{basic:4000,cheese:4500,fries:2000,soda:1500},qty:{basic:130,cheese:60,fries:120,soda:90} };
const game=new ShiftGame(shop,full);
game.priority('serve');
game.restock({basic:10});
Object.assign(game.me,game.map.goal({kind:'order'}));
let lastLive=0;
while (!game.result) {
  for(let i=0;i<15;i++)game.walk(20,0,0);
  if (game.t < 250 && game.customer) game.space();
  if(game.t===250)game.priority('clean');

  if(game.t===1) {assert.equal(game.live.priority,'serve');assert.equal(game.transit('basic'),10);}
  if(game.t===31){assert.equal(game.transit('basic'),0);assert.ok(game.live.restocked);}
  if(game.t===251)assert.equal(game.live.priority,'clean');
  assert.equal(game.live.revenue-lastLive,game.live.sales.reduce((s,v)=>s+v.amount,0));
  lastLive=game.live.revenue;
  game.tick();
}
assert.ok(game.result.burgersSold>0);
assert.equal(lastLive,game.result.revenue);
assert.equal(game.result.sold.fries,Math.floor(game.result.burgersSold*.35));
assert.equal(game.result.hourlySold.reduce((x,y)=>x+y,0),game.result.burgersSold);
assert.deepEqual(game.result,simulateDay(shop,full,[...game.log]));
const single=new ShiftGame({...shop,day:8},{...full,albas:[]});
Object.assign(single.me,single.map.goal({kind:'order'}));
for(let j=0;j<4;j++)single.tick();
single.space();
while(!single.ready.length && !single.result)single.tick();
single.assign('serve');
for(let n=0;n<30;n++) {
  for(let k=0;k<15;k++)single.walk(20,0,0);
  single.tick();
}
assert.equal(single.log.filter(a=>a.type==='serve').length,1);
assert.equal(single.duty,undefined);

// 3) 영업 계획서: 1~15일, 지난 기록이 있을 때와 없을 때, 여러 계획으로 만들어도 정답이 숫자이고 정답을 넣으면 맞음
for (let day = 1; day <= 15; day++) {
  for (const price of [3000, 4000, 4500, 6500]) for (const qty of [0, 30, 50, 80, 120]) for (const predict of [0, 45, 100]) {
    const p: Plan = { ...plan, prices: { basic: price, ...(day >= 3 ? { cheese: 4500 } : {}) }, qty: { basic: qty, cheese: 40 }, predict, tables: day === 1 ? 8 : 6 };
    const prev = simulateDay({ day: 1, cash: 1_500_000, owned: [] }, p, 'normal');
    for (const q of [...makeQuestions(day, p, [prev]), ...makeQuestions(day, p, [])]) {
      assert.ok(q.answer.every(Number.isFinite), `${day}일 ${q.title}`);
      if (q.kind === 'choice') assert.ok(q.options![q.answer[0]] != null, `${day}일 ${q.title} 보기`);
      assert.ok(grade(q, q.answer), `${day}일 ${q.title} 정답 채점`);
      assert.ok(q.hint(q.answer.map((x: number) => x + 1)).length > 0);
    }
    // 결정 문항: 정답·빈칸·엉뚱한 답 모두 영업 계산이 돌아가야 함
    const qs = makeQuestions(day, p, [prev]);
    for (const ans of [qs.map((q) => q.answer), qs.map((q) => q.answer.map(() => null)), qs.map((q) => q.answer.map(() => -99999))]) {
      const r = simulateDay({ day, cash: 1_500_000, owned: [] }, applyMath(qs, ans, p).plan, 'normal');
      assert.ok(Number.isFinite(r.profit), `${day}일 결정 적용`);
    }
  }
}
console.log('점검 통과');
