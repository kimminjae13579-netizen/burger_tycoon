// 수학 계획서: 내 계획 숫자로 문제를 만들고 채점한다 (docs/수학.md). 같은 계획이면 늘 같은 문제.
// 돈은 원 단위 (20,000원처럼 전체 숫자). 문제 글의 {…}는 내 기록에서 온 숫자 (화면에서 밑줄).
import { ALBA, COOK, MENUS, NEWS, RENT } from './engine/config.ts';
import { bulkOff, planCost, unitCost } from './engine/day.ts';
import type { DayResult, Plan } from './engine/day.ts';

export type Q = {
  title: string;
  text: string;
  kind: 'number' | 'coef' | 'sort';
  parts?: string[]; // coef: 빈칸 사이 글 (빈칸 수 + 1개)
  cards?: string[]; // sort: + 칸 / − 칸으로 나눌 카드
  unit?: string;
  answer: number[]; // sort는 카드마다 +1 / −1
  hint: (ans: (number | null)[]) => string;
};

const near = (a: number | null | undefined, b: number) => a != null && Math.abs(a - b) < 0.011;
const w = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`;

export function grade(q: Q, ans: (number | null)[]): boolean {
  return q.answer.length === ans.length && q.answer.every((v, i) => near(ans[i], v));
}

// 수학 계획서는 영업 계획서보다 먼저 푼다. plan: 어제 낸 영업 계획 (1일은 본점 기본 계획), prev: 지난 날들의 결과 (오래된 것부터)
export function makeQuestions(day: number, plan: Plan, prev: DayResult[]): Q[] {
  const owned = prev.at(-1)?.owned ?? [];

  if (day === 1) {
    const ing = (it: 'basic' | 'soda') => { const n = plan.qty[it] ?? 0; return unitCost(it, day) * n * (1 - bulkOff(n)); };
    const Rb = (plan.prices.basic ?? 0) * (plan.qty.basic ?? 0), Rc = (plan.prices.soda ?? 0) * (plan.qty.soda ?? 0);
    const Ib = ing('basic'), Ic = ing('soda'), cook = COOK.baseWage, rent = RENT;
    const E = Ib + Ic + cook + rent;
    const P = Rb + Rc - E;
    const cards = ['버거 재료비', '버거 매출', '임대료', '콜라 매출', '콜라 재료비', '요리사'];
    const sign = [-1, 1, -1, 1, -1, -1];
    return [
      {
        title: '수입과 지출', kind: 'sort', cards, answer: sign,
        text: '가게의 돈이 어떻게 움직일까?\n들어오는 돈은 + 칸, 나가는 돈은 − 칸에 넣어 보렴.',
        hint: (a) => {
          const i = sign.findIndex((v, j) => a[j] !== v);
          return `"${cards[i]}" 카드를 다시 보렴. 가게에 돈이 들어오면 +, 나가면 −란다.`;
        },
      },
      {
        title: '본점의 순이익', kind: 'number', unit: '원', answer: [P],
        text: `본점의 어느 날이야.\n매출: 버거 ${w(Rb)}, 콜라 ${w(Rc)}\n지출: 버거 재료비 ${w(Ib)}\n콜라 재료비 ${w(Ic)}\n요리사 ${w(cook)}, 임대료 ${w(rent)}\n순이익은 몇 원일까?`,
        hint: ([a]) => {
          if (near(a, Rb + Rc + E)) return '지출은 나가는 돈이야. 지출에 −를 붙여 계산해 보렴.';
          if ([Ib, Ic, cook, rent].some((x) => near(a, P + x))) return '지출을 하나 빠뜨렸어. 지출 네 가지를 모두 뺐니?';
          if (near(a, P - Rc) || near(a, P - Rb)) return '매출 두 가지를 모두 더했니?';
          if (near(a, -P)) return '부호를 다시 보렴. 매출이 지출보다 많으면 +, 적으면 −란다.';
          return '(+매출) + (−재료비) + (−요리사) + …처럼 차례로 계산해 보렴.';
        },
      },
      {
        title: '본전이 되는 매출', kind: 'number', unit: '원', answer: [E],
        text: '같은 지출이라면, 순이익이 0원이 되려면 매출이 몇 원이어야 할까?',
        hint: ([a]) => {
          if (near(a, P)) return '그건 순이익이야. 순이익이 0이면 매출과 지출이 같단다.';
          if (near(a, Rb + Rc)) return '본점 매출이 아니라, 순이익이 0이 되는 매출을 구해야 해.';
          return '지출을 모두 더해 보렴.';
        },
      },
    ];
  }

  if (day === 2) {
    const mine = Math.floor(plan.qty.basic ?? 0);
    const q = mine > 0 ? mine : 80;
    const u = unitCost('basic', day), off = bulkOff(q);
    const ing = u * q * (1 - off);
    const pay = ALBA.wage * (NEWS[day].wage ?? 1), from = 11, to = 15;
    const wasteMine = prev.at(-1)?.waste.basic ?? 0;
    const wn = wasteMine > 0 ? wasteMine : 12;
    const loss = -u * wn;
    return [
      {
        title: '할인된 재료비', kind: 'number', unit: '원', answer: [ing],
        text: `${mine > 0 ? '어제처럼' : '본점처럼'} 기본 버거 재료를 {${q}}개 산다고 하자.\n1세트는 ${w(u)}이야.\n50개 이상이면 10%, 100개 이상이면 20% 할인이야.\n재료비는 몇 원일까?`,
        hint: ([a]) => {
          if (off > 0 && near(a, u * q)) return '할인을 빼먹었니? 몇 개를 사는지 다시 보렴.';
          if (off > 0 && near(a, u * q * off)) return '그건 깎아 주는 금액이야. 실제로 내는 돈을 구해 보렴.';
          return off > 0 ? `${off * 100}% 할인이면 원래 값의 ${100 - off * 100}%를 낸단다.` : '1세트 값 × 개수를 계산해 보렴.';
        },
      },
      {
        title: '알바 인건비', kind: 'number', unit: '원', answer: [pay * (to - from)],
        text: `오늘부터 알바를 부를 수 있어.\n알바 시급은 ${w(pay)}이야.\n${from}시부터 ${to}시까지 부르면 인건비는 몇 원일까?`,
        hint: ([a]) => {
          if (near(a, pay * (to - from + 1))) return `${from}시부터 ${to}시까지는 몇 시간일까? ${to} − ${from}을 계산해 보렴.`;
          if (near(a, pay)) return '시급은 1시간 일한 값이야. 일한 시간을 곱해 보렴.';
          return '시급 × 일한 시간을 계산해 보렴.';
        },
      },
      {
        title: '버린 재료의 손실', kind: 'number', unit: '원', answer: [loss],
        text: `${wasteMine > 0 ? '어제' : '본점에서 어제'} 기본 버거 재료를 {${wn}}개 버렸어.\n1개를 버릴 때마다 −${w(u)}이라고 하면,\n버린 재료로 생긴 손실은 몇 원일까?`,
        hint: ([a]) => (near(a, -loss) ? '손실은 −로 나타냈지? 부호를 다시 보렴.' : `(−${u}) × ${wn}을 계산해 보렴.`),
      },
    ];
  }

  if (day === 3) {
    const price = plan.prices.basic ?? MENUS.basic.base;
    const c = unitCost('basic', day);
    const cost = planCost({ day, cash: 0, owned, tables: prev.at(-1)?.tables }, { ...plan, ads: [{ type: 'flyer', at: 11 }], buy: [], staff: [], machine: undefined, tables: 0 });
    const F = cost.fixed + cost.labor + cost.ads;
    const a = price - c;
    const N = prev.at(-1)?.sold.basic || plan.qty.basic || 50;
    const P = a * N - F;
    return [
      {
        title: '매출 식', kind: 'coef', parts: ['매출 = ', 'x'], answer: [price],
        text: `콜라는 빼고 기본 버거만 생각하자.\n어제처럼 기본 버거 1개를 {${w(price)}}에 팔아.\nx개 팔 때 매출(원)을 식으로 나타내 보렴.`,
        hint: ([v]) => (near(v, price / 1000) ? '원 단위로 써 보렴.' : 'x개를 팔면 매출은 (1개 값) × x란다.'),
      },
      {
        title: '순이익 식', kind: 'coef', parts: ['순이익 = ', 'x − ', ''], answer: [a, F],
        text: `기본 버거 1개의 재료비는 ${w(c)}이야.\n하루 고정비는 {${w(F)}}이야.\n(요리사 + 임대료 + 알바 + 전단지 광고)\n순이익을 x의 식으로 나타내 보렴.`,
        hint: ([v, f]) => {
          if (near(v, price)) return '버거 하나를 팔 때 재료비도 들지?';
          if (near(v, price + c)) return '괄호 앞의 −는 괄호 안 모든 항에 붙는단다.';
          if (near(v, a) && !near(f, F)) return '하루에 꼭 드는 돈을 모두 더했니?';
          return '순이익 = 매출 − (재료비 + 고정비)야. 괄호를 풀어 보렴.';
        },
      },
      {
        title: '순이익 계산', kind: 'number', unit: '원', answer: [P],
        text: `어제처럼 기본 버거를 {${N}}개 판다고 하면,\n순이익은 몇 원일까?`,
        hint: ([v]) => {
          if (near(v, a * N)) return '고정비를 빼는 걸 잊었니?';
          if (near(v, price * N - F)) return '버거 하나를 팔 때마다 드는 재료비도 빼야 해.';
          return `2번에서 만든 식의 x에 ${N}을 넣어 보렴.`;
        },
      },
    ];
  }
  // shortcut: 4~15일 문항은 9-5에서 만든다. 그 전까지는 수학 계획서 없이 지나간다.
  return [];
}
