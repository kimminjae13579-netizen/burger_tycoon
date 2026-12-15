// 수학 계획서: 문제를 만들고 채점한다 (docs/수학.md). 같은 날이면 늘 같은 문제.
// 돈은 원 단위 (20,000원처럼 전체 숫자). 문제 글의 {…}는 내 기록에서 온 숫자 (화면에서 밑줄).
import { COOK, MENUS, PRICE_K, RENT } from './engine/config.ts';
import type { MenuId } from './engine/config.ts';
import { priceFactor } from './engine/day.ts';
import type { DayResult, Plan } from './engine/day.ts';

export type Q = {
  title: string;
  text: string;
  kind: 'number' | 'coef' | 'sort' | 'plot';
  parts?: string[]; // coef: 빈칸 사이 글 (빈칸 수 + 1개)
  cards?: string[]; // sort: + 칸 / − 칸으로 나눌 카드
  plot?: { xs: number[]; yMax: number; yStep: number; snap: number; x: string; y: string }; // plot: x마다 점 하나 (답 = y 값들)
  unit?: string;
  answer: number[]; // sort는 카드마다 +1 / −1
  hint: (ans: (number | null)[]) => string;
};

const near = (a: number | null | undefined, b: number) => a != null && Math.abs(a - b) < 0.011;
const w = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`;

export function grade(q: Q, ans: (number | null)[]): boolean {
  return q.answer.length === ans.length && q.answer.every((v, i) => near(ans[i], v));
}

// 가격별 손님 수 (본점 맑은 날, 엔진과 같은 가격 반응)
const guests = (m: MenuId, p: number) => Math.round(MENUS[m].crowd * priceFactor(p, MENUS[m].base, PRICE_K));
const table = (m: MenuId, ps: number[]) => ps.map((p) => `${w(p)} → 손님 ${guests(m, p)}명`).join('\n');

// 수학 계획서는 영업 계획서보다 먼저 푼다. 문제 숫자는 본점 기록과 오늘 뉴스 (docs/수학.md).
// plan·prev(어제 계획, 지난 결과)는 4일 이후 문항이 쓴다.
export function makeQuestions(day: number, _plan: Plan, _prev: DayResult[]): Q[] {
  if (day === 1) {
    const c = MENUS.basic.cost, F = COOK.baseWage + RENT;
    const ps = [3500, 4000, 4500, 5000];
    const profit = (p: number) => (p - c) * guests('basic', p) - F;
    const best = ps.reduce((a, b) => (profit(b) > profit(a) ? b : a));
    const p2 = 4500, n2 = guests('basic', p2);
    const cards = ['버거 재료비', '버거 매출', '임대료', '콜라 매출', '콜라 재료비', '요리사'];
    const sign = [-1, 1, -1, 1, -1, -1];
    return [
      {
        title: '수입과 지출', kind: 'sort', cards, answer: sign,
        text: '가게의 돈이 어떻게 움직일까?\n들어오는 돈은 + 칸, 나가는 돈은 − 칸에 넣어 보렴.',
        hint: (a) => `"${cards[sign.findIndex((v, j) => a[j] !== v)]}" 카드를 다시 보렴. 가게에 돈이 들어오면 +, 나가면 −란다.`,
      },
      {
        title: '4,500원일 때 순이익', kind: 'number', unit: '원', answer: [profit(p2)],
        text: `콜라는 빼고 기본 버거만 생각하자.\n버거를 ${w(p2)}에 팔면 손님이 ${n2}명 와.\n매출 ${w(p2 * n2)}\n지출: 재료비 ${w(c * n2)}, 요리사 ${w(COOK.baseWage)}, 임대료 ${w(RENT)}\n순이익은 몇 원일까?`,
        hint: ([v]) => {
          if (near(v, p2 * n2 + c * n2 + F)) return '지출은 나가는 돈이야. 지출에 −를 붙여 계산해 보렴.';
          if ([c * n2, COOK.baseWage, RENT].some((x) => near(v, profit(p2) + x))) return '지출을 하나 빠뜨렸어. 세 가지를 모두 뺐니?';
          return '(+매출) + (−재료비) + (−요리사) + (−임대료)를 차례로 계산해 보렴.';
        },
      },
      {
        title: '가장 좋은 가격', kind: 'number', unit: '원', answer: [best],
        text: `본점에서 가격마다 손님이 이만큼 왔어.\n${table('basic', ps)}\n버거 1개 재료비는 ${w(c)}이야.\n요리사와 임대료는 합해서 ${w(F)}이야.\n순이익이 가장 큰 가격은 몇 원일까?`,
        hint: ([v]) => {
          if (near(v, ps.at(-1)!)) return '비싸면 1개당 많이 남지만 손님이 줄어. 가격마다 순이익을 계산해 비교해 보렴.';
          if (near(v, ps[0])) return '싸면 손님은 많지만 1개당 남는 돈이 적어. 가격마다 순이익을 계산해 비교해 보렴.';
          return '가격마다 (가격 − 재료비) × 손님 − 요리사·임대료를 계산해 보렴.';
        },
      },
    ];
  }

  if (day === 2) {
    const c = MENUS.cheese.cost, ps = [4000, 4500, 5000, 5500];
    const n0 = guests('cheese', 4500), n1 = guests('cheese', 5000);
    const gain = (p: number) => (p - c) * guests('cheese', p);
    const best = ps.reduce((a, b) => (gain(b) > gain(a) ? b : a));
    const head = `새로 나온 치즈 버거야.\n본점에서 가격마다 손님이 이만큼 왔어.\n${table('cheese', ps)}`;
    return [
      {
        title: '손님 수의 변화', kind: 'number', unit: '명', answer: [n1 - n0],
        text: `${head}\n가격을 4,500원에서 5,000원으로 올리면\n손님 수는 얼마나 변할까? (줄면 −)`,
        hint: ([v]) => (near(v, n0 - n1) ? '손님이 줄었지? 줄어든 것은 −로 나타내렴.' : '(5,000원일 때 손님) − (4,500원일 때 손님)을 계산해 보렴.'),
      },
      {
        title: '몇 배일까', kind: 'number', answer: [n1 / n0],
        text: `${head}\n5,000원일 때 손님 수는 4,500원일 때의 몇 배일까?\n소수로 나타내 보렴.`,
        hint: ([v]) => (near(v, n0 / n1) ? '나누는 순서를 바꿔 보렴. 5,000원일 때 손님 ÷ 4,500원일 때 손님이야.' : `${n1} ÷ ${n0}을 계산해 보렴.`),
      },
      {
        title: '가장 좋은 가격', kind: 'number', unit: '원', answer: [best],
        text: `${head}\n치즈 버거 1개 재료비는 ${w(c)}이야.\n(가격 − 재료비) × 손님이 가장 큰 가격은 몇 원일까?`,
        hint: ([v]) => (near(v, ps.at(-1)!) || near(v, ps[0]) ? '가장 비싼 값이나 가장 싼 값이 늘 좋은 건 아니야. 가격마다 계산해 비교해 보렴.' : '가격마다 (가격 − 재료비) × 손님을 계산해 보렴.'),
      },
    ];
  }

  if (day === 3) {
    const per = 5 * MENUS.basic.base, xs = [1, 2, 3, 4, 5], goal = 140_000;
    const head = `본점에서 테이블을 1개 더 놓으면\n점심에 손님이 5명 더 앉을 수 있었어.\n버거는 1개 ${w(MENUS.basic.base)}이야.`;
    return [
      {
        title: '정비례 그래프', kind: 'plot', unit: '원', answer: xs.map((x) => per * x),
        plot: { xs, yMax: 120_000, yStep: 20_000, snap: 10_000, x: '더 놓은 테이블(개)', y: '늘어난 점심 매출(원)' },
        text: `${head}\n테이블을 x개 더 놓을 때 늘어나는\n점심 매출을 y원이라고 하자.\nx가 1, 2, 3, 4, 5일 때 점을 찍어 보렴.`,
        hint: (a) => (a.some((v) => v == null) ? '점 5개를 모두 찍었니?' : `테이블 1개에 ${w(per)}씩 늘어. x가 2배, 3배가 되면 y도 2배, 3배가 된단다.`),
      },
      {
        title: '정비례 식', kind: 'coef', parts: ['y = ', 'x'], answer: [per],
        text: `${head}\nx와 y 사이의 관계를 식으로 나타내 보렴.`,
        hint: ([v]) => (near(v, MENUS.basic.base) ? '테이블 1개에 손님이 5명이야. 1개 값에 5를 곱해 보렴.' : 'x = 1일 때 y가 얼마인지 보렴. 그 값이 x 앞의 수란다.'),
      },
      {
        title: '테이블 몇 개', kind: 'number', unit: '개', answer: [goal / per],
        text: `늘어나는 점심 매출이 ${w(goal)}이 되려면\n테이블을 몇 개 더 놓아야 할까?`,
        hint: ([v]) => (near(v, goal * per) ? 'y에 넣고 x를 구해야 해. 곱하지 말고 나눠 보렴.' : `2번 식의 y에 ${goal.toLocaleString('ko-KR')}을 넣어 보렴.`),
      },
    ];
  }
  // shortcut: 4~15일 문항은 9-5에서 만든다. 그 전까지는 수학 계획서 없이 지나간다.
  return [];
}
