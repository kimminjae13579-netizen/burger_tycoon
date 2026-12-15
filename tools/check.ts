// 빠른 자기 점검: npm run check
import assert from 'node:assert/strict';
import { runDay, simulateDay } from '../src/engine/day.ts';
import type { Action, Plan } from '../src/engine/day.ts';
import { makeQuestions, grade } from '../src/math.ts';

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
  if (hungry >= 0 && t % 5 === 0) log.push({ t, type: 'serve', seat: hungry });
  if (v.queue.some((c) => !c.ordered) && t % 2 === 0) log.push({ t, type: 'order' });
  live = g.next();
}
assert.ok(log.length > 10);
assert.deepEqual(simulateDay(state, plan, [...log]), live.value);
assert.notDeepEqual(live.value, simulateDay(state, plan, 'idle')); // 행동이 결과를 바꾼다

// 3) 수학 계획서: 1~3일, 여러 계획으로 만들어도 정답이 숫자이고 정답을 넣으면 맞음
for (let day = 1; day <= 3; day++) {
  for (const price of [3000, 4000, 4500, 6500]) for (const qty of [0, 30, 50, 80, 120]) for (const predict of [0, 45, 100]) {
    const p: Plan = { ...plan, prices: { basic: price, ...(day >= 3 ? { cheese: 4500 } : {}) }, qty: { basic: qty, cheese: 40 }, predict, tables: day === 1 ? 8 : 6 };
    const prev = simulateDay({ day: 1, cash: 1_500_000, owned: [] }, p, 'normal');
    for (const q of makeQuestions(day, p, [prev])) {
      assert.ok(q.answer.every(Number.isFinite), `${day}일 ${q.title}`);
      assert.ok(grade(q, q.answer), `${day}일 ${q.title} 정답 채점`);
      assert.ok(q.hint(q.answer.map((x: number) => x + 1)).length > 0);
    }
  }
}
console.log('점검 통과');
