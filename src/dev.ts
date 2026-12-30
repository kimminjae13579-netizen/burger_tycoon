// 개발용 바로 가기 (주소에 ?day=N, 선생님 시험 플레이용): 1~N-1일을 '중간 학생 + 수학 다 맞힘 + 영업 보통'으로
// 미리 진행해 N일 아침에서 시작한다. 지금 브라우저의 기록은 이 저장으로 바뀐다.
import { START_CASH, TABLES } from './engine/config.ts';
import { simulateDay } from './engine/day.ts';
import type { DayResult, Plan, ShopState } from './engine/day.ts';
import { middlePlan } from './engine/student.ts';
import { applyMath, makeQuestions, mathBonus } from './math.ts';
import { firstPlan } from './plan.tsx';
import { newSave } from './save.ts';
import type { DayRow, Save } from './save.ts';

// 브라우저 기록이 없어진 학생: 서버에 남은 날과 돈으로 그날 아침부터 이어서 한다. 지난 날은 보통 성적으로 채운다.
export function rescueSave(day: number, cash: number): Save {
  const s = jumpSave(day);
  const days = s.days.map((d, i) => ({ ...d, filled: true, cash_after: i === s.days.length - 1 ? cash : d.cash_after }));
  return { ...s, rescued: true, student: { ...s.student, cash }, days };
}

export function jumpSave(n: number, name = '시험 가게', color = '#4FB3A9'): Save {
  let st: ShopState = { day: 1, cash: START_CASH, owned: [], tables: TABLES.start };
  const days: DayRow[] = [];
  let prev: DayResult | undefined, pp: Plan | undefined;
  for (let d = 1; d < n; d++) {
    st = { ...st, day: d };
    const qs = makeQuestions(d, pp ?? firstPlan(), days.map((r) => r.result!), st.cash);
    const ans = qs.map((q) => [...q.answer]);
    const plan = applyMath(qs, ans, middlePlan(st, 'normal', prev, pp)).plan;
    const r = simulateDay(st, plan, 'normal');
    const tries = qs.map(() => 0);
    const cash_after = st.cash + r.profit + mathBonus(qs, ans, tries);
    days.push({ day: d, active: true, plan, planned: true, math_answers: ans, math_result: qs.map(() => true), math_tries: tries, result: r, profit: r.profit, cash_after });
    st = { day: d + 1, cash: cash_after, owned: r.owned, tables: r.tables };
    prev = r; pp = plan;
  }
  const s = newSave(name, color);
  return { student: { ...s.student, day: n, cash: st.cash, owned: st.owned, tables: st.tables }, days };
}
