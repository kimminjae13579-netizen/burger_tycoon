// 영업 계획서: 문제를 만들고 채점한다 (docs/수학.md). 같은 날이면 늘 같은 문제.
// 돈은 원 단위 (20,000원처럼 전체 숫자). 문제 글의 {…}는 내 기록에서 온 숫자 (화면에서 밑줄).
import { ADS, COOK, HOUR_SHARE, MATH_BONUS, MATH_FX, MENUS, NEWS, OPEN_HOUR, PRICE_K, PRICE_STEP, RENT, TABLES } from './engine/config.ts';
import type { AdId } from './engine/config.ts';
import type { MenuId } from './engine/config.ts';
import { priceFactor } from './engine/day.ts';
import type { DayResult, Plan } from './engine/day.ts';

export type Q = {
  title: string;
  text: string;
  kind: 'number' | 'coef' | 'sort' | 'plot' | 'choice' | 'stem';
  parts?: string[]; // coef: 빈칸 사이 글 (빈칸 수 + 1개)
  cards?: string[]; // sort: + 칸 / − 칸으로 나눌 카드
  plot?: { xs: number[]; yMax: number; yStep: number; snap: number; x: string; y: string }; // plot: x마다 점 하나 (답 = y 값들)
  options?: string[]; // choice: 보기 (답 = 고른 번호)
  stems?: number[]; // stem: 줄기마다 잎 칸 (답 = encodeLeaves)
  fig?: Fig; // 문제와 함께 보여 줄 그래프
  unit?: string;
  answer: number[]; // sort는 카드마다 +1 / −1
  hint: (ans: (number | null)[]) => string;
  solve?: (ans: (number | null)[]) => string; // 다섯 번 틀린 뒤 보여 주는 풀이 (정답 숫자는 쓰지 않는다)
  // 결정 문항: 학생 답을 오늘 영업 계획에 넣는다 (맞든 틀리든). 돌려주는 것 = 영업 준비에서 잠글 칸
  decides?: string; // 문제 아래 안내 ("이 답이 오늘 … 돼요")
  free?: boolean; // 채점하지 않는 결정 문항 (정답이 하나가 아님): 맞음/틀림·지원금 없음. answer는 개발용 예시 답
  apply?: (ans: (number | null)[], p: Plan) => string[];
};

type A = (number | null)[];
// 영업 계획서 지원금 합계. wrong: 문항마다 틀린 횟수. now: 계획서에서 바로 주는 몫만 (결정 문항 빼고)
export function mathBonus(qs: Q[], answers: A[], wrong: number[], now = false) {
  return qs.reduce((s, q, i) => s + (q.free || (now && q.decides) ? 0 : grade(q, answers[i] ?? []) ? MATH_BONUS[wrong[i] ?? 0] ?? 0 : 0), 0);
}
export function applyMath(qs: Q[], answers: A[], plan: Plan) {
  const p = structuredClone(plan);
  const locked = qs.flatMap((q, i) => q.apply?.(answers[i] ?? [], p) ?? []);
  return { plan: p, locked };
}
// 학생이 쓴 수를 쓸 수 있는 범위로 (빈칸·이상한 값이면 d)
const pick = (v: number | null | undefined, lo: number, hi: number, d: number) => (v == null || !Number.isFinite(v) ? d : Math.min(hi, Math.max(lo, Math.round(v))));
const setPrice = (p: Plan, m: MenuId, v: number | null | undefined) => {
  const b = MENUS[m].base;
  p.prices[m] = Math.round(pick(v, b / 2, b * 2, b) / PRICE_STEP) * PRICE_STEP;
  p.qty[m] ??= 50;
};

export type Fig = { type: 'line' | 'bars'; labels: string[]; values: number[]; x: string; y: string; values2?: number[]; name?: string; name2?: string }; // values2: 같이 그리는 둘째 꺾은선
// 잎 칸 글자(예: '2 4 4')를 쓴 순서 그대로 수 하나로: 1 + 숫자들 (빈 칸 = 1). 문제가 '작은 수부터'를 요구하므로 순서도 채점한다. shortcut: 답 칸이 수만 저장하기 때문, 글자 답이 더 생기면 저장 형식을 바꾼다
export const encodeLeaves = (t: string) => Number('1' + t.replace(/\D/g, ''));
const r2 = (x: number) => Math.round(x * 100) / 100;
const near = (a: number | null | undefined, b: number) => a != null && Math.abs(a - b) < (Math.abs(r2(b) - b) < 1e-9 ? 1e-6 : 0.011);
const w = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`;

export function grade(q: Q, ans: (number | null)[]): boolean {
  return q.answer.length === ans.length && q.answer.every((v, i) => near(ans[i], v));
}

// 가격별 손님 수 (본점 맑은 날, 엔진과 같은 가격 반응)
const guests = (m: MenuId, p: number) => Math.round(MENUS[m].crowd * priceFactor(p, MENUS[m].base, PRICE_K));
const table = (m: MenuId, ps: number[]) => ps.map((p) => `${w(p)} → 손님 ${guests(m, p)}명`).join('\n');

// 영업 계획서는 영업 준비보다 먼저 푼다. 문제 숫자는 본점 기록과 오늘 뉴스 (docs/수학.md).
// prev(지난 결과, 오래된 것부터)는 13·15일 문항이 쓴다.
// cash: 그날 아침 가진 돈 (테이블은 이 돈 안에서만 산다). 모르면(개발용 모음) 제한 없음
export function makeQuestions(day: number, _plan: Plan, prev: DayResult[], cash = Infinity): Q[] {
  if (day === 1) {
    const c = MENUS.basic.cost, F = COOK.baseWage + RENT;
    const ps = [7000, 8000, 9000, 10000];
    const profit = (p: number) => (p - c) * guests('basic', p) - F;
    const best = ps.reduce((a, b) => (profit(b) > profit(a) ? b : a));
    const p2 = 9000, n2 = guests('basic', p2);
    const cards = ['버거 재료비', '버거 매출', '임대료', '콜라 매출', '콜라 재료비', '요리사 인건비'];
    const sign = [-1, 1, -1, 1, -1, -1];
    return [
      {
        title: '수입과 지출', kind: 'sort', cards, answer: sign,
        text: '가게의 돈이 어떻게 움직일까요?\n들어오는 돈은 + 칸, 나가는 돈은 − 칸에 넣어 보세요.',
        solve: () => '들어오는 돈(매출)은 + 칸, 나가는 돈(재료비·임대료·인건비)은 − 칸이에요. 카드마다 돈이 들어오는지 나가는지 하나씩 따져 보세요.', hint: (a) => `"${cards[sign.findIndex((v, j) => a[j] !== v)]}" 카드를 다시 보세요. 가게에 돈이 들어오면 +, 나가면 −예요.`,
      },
      {
        title: '9,000원일 때 순이익', kind: 'number', unit: '원', answer: [profit(p2)],
        text: `콜라는 빼고 기본 버거만 생각해 봐요.\n버거를 ${w(p2)}에 팔면 손님이 ${n2}명 와요.\n매출 ${w(p2 * n2)}\n지출: 재료비 ${w(c * n2)}, 요리사 인건비 ${w(COOK.baseWage)}, 임대료 ${w(RENT)}\n순이익은 얼마일까요?`,
        solve: () => `① 매출: ${w(p2)} × ${n2}명을 계산해요.\n② 지출: 재료비 ${w(c * n2)}, 요리사 인건비 ${w(COOK.baseWage)}, 임대료 ${w(RENT)}를 모두 더해요.\n③ 순이익 = 매출 − 지출이에요.`, hint: ([v]) => {
          if (near(v, p2 * n2 + c * n2 + F)) return '지출은 나가는 돈이에요. 지출에 −를 붙여 계산해 보세요.';
          if ([c * n2, COOK.baseWage, RENT].some((x) => near(v, profit(p2) + x))) return '지출을 하나 빠뜨렸어요. 세 가지를 모두 뺐나요?';
          return '(+매출) + (−재료비) + (−요리사 인건비) + (−임대료)를 차례로 계산해 보세요.';
        },
      },
      {
        title: '가장 좋은 가격', kind: 'number', unit: '원', answer: [best],
        decides: '답한 가격이 오늘 기본 버거 가격이 돼요.', apply: ([v], p) => { setPrice(p, 'basic', v); return ['price:basic']; },
        text: `본점에서 가격마다 손님이 이만큼 왔어요.\n${table('basic', ps)}\n버거 1개 재료비는 ${w(c)}이에요.\n요리사 인건비와 임대료는 합해서 ${w(F)}이에요.\n순이익이 가장 큰 가격은 얼마일까요?`,
        hint: ([v]) => {
          if (near(v, ps.at(-1)!)) return '비싸면 1개당 많이 남지만 손님이 줄어요. 가격마다 순이익을 계산해 비교해 보세요.';
          if (near(v, ps[0])) return '싸면 손님은 많지만 1개당 남는 돈이 적어요. 가격마다 순이익을 계산해 비교해 보세요.';
          return '가격마다 (가격 − 재료비) × 손님 − 요리사 인건비 − 임대료를 계산해 보세요.';
        },
      },
    ];
  }

  if (day === 2) {
    const c = MENUS.cheese.cost, ps = [8000, 9000, 10000, 11000];
    const n0 = guests('cheese', 9000), n1 = guests('cheese', 10000);
    const gain = (p: number) => (p - c) * guests('cheese', p);
    const best = ps.reduce((a, b) => (gain(b) > gain(a) ? b : a));
    const head = `새로 나온 치즈 버거예요.\n본점에서 가격마다 손님이 이만큼 왔어요.\n${table('cheese', ps)}`;
    return [
      {
        title: '손님 수의 변화', kind: 'number', unit: '명', answer: [n1 - n0],
        text: `${head}\n가격을 9,000원에서 10,000원으로 올리면\n손님 수는 얼마나 변할까요? (줄면 −)`,
        solve: () => `${n0}명에서 ${n1}명으로 바뀌었어요.\n변화 = (나중 손님) − (처음 손님)이에요. 줄었으면 −를 붙이세요.`, hint: ([v]) => (near(v, n0 - n1) ? '손님이 줄었죠? 줄어든 것은 −로 나타내세요.' : '(10,000원일 때 손님) − (9,000원일 때 손님)을 계산해 보세요.'),
      },
      {
        title: '매출의 변화', kind: 'number', unit: '원', answer: [10000 * n1 - 9000 * n0],
        text: `${head}\n가격을 9,000원에서 10,000원으로 올리면\n매출은 얼마나 변할까요? (줄면 −)`,
        solve: () => `나중 매출 = 10,000 × ${n1}명\n처음 매출 = 9,000 × ${n0}명\n변화 = 나중 매출 − 처음 매출이에요. 줄었으면 −를 붙이세요.`, hint: ([v]) => (near(v, 9000 * n0 - 10000 * n1) ? '값을 올렸는데 매출은 줄었죠? 줄어든 것은 −로 나타내세요.' : `(10,000원 × ${n1}명) − (9,000원 × ${n0}명)을 계산해 보세요.`),
      },
      {
        title: '가장 좋은 가격', kind: 'number', unit: '원', answer: [best],
        decides: '답한 가격이 오늘 치즈 버거 가격이 돼요.', apply: ([v], p) => { setPrice(p, 'cheese', v); return ['price:cheese']; },
        text: `${head}\n치즈 버거 1개 재료비는 ${w(c)}이에요.\n(가격 − 재료비) × 손님이 가장 큰 가격은 얼마일까요?`,
        hint: ([v]) => (near(v, ps.at(-1)!) || near(v, ps[0]) ? '가장 비싼 값이나 가장 싼 값이 늘 좋은 건 아니에요. 가격마다 계산해 비교해 보세요.' : '가격마다 (가격 − 재료비) × 손님을 계산해 보세요.'),
      },
    ];
  }

  if (day === 3) {
    const per = 5 * MENUS.basic.base, xs = [1, 2, 3, 4, 5], goal = 280_000;
    const head = `본점에서 테이블을 1개 더 놓으면\n점심에 손님이 5명 더 앉을 수 있었어요.\n버거는 1개 ${w(MENUS.basic.base)}이에요.`;
    // 가진 돈으로 살 수 있는 테이블 수
    const afford = Math.max(0, Math.min(TABLES.max - TABLES.start, Math.floor(cash / TABLES.price)));
    return [
      {
        title: '정비례 그래프', kind: 'plot', unit: '원', answer: xs.map((x) => per * x),
        plot: { xs, yMax: 240_000, yStep: 40_000, snap: 20_000, x: '더 놓은 테이블(개)', y: '늘어난 점심 매출(원)' },
        text: `${head}\n테이블을 x개 더 놓을 때 늘어나는\n점심 매출을 y원이라고 해요.\nx가 1, 2, 3, 4, 5일 때 점을 찍어 보세요.`,
        solve: () => `테이블 1개마다 ${w(per)}씩 늘어요. x = 1, 2, 3, 4, 5일 때 y를 하나씩 계산해서 그 자리에 점을 찍으세요.`, hint: (a) => (a.some((v) => v == null) ? '점 5개를 모두 찍었나요?' : `테이블 1개에 ${w(per)}씩 늘어요. x가 2배, 3배가 되면 y도 2배, 3배가 돼요.`),
      },
      {
        title: '정비례 식', kind: 'coef', parts: ['y = ', 'x'], answer: [per],
        text: `${head}\nx와 y 사이의 관계를 식으로 나타내 보세요.`,
        solve: () => 'y가 x에 따라 몇 배로 늘어나는지 보세요. 식은 y = (x 앞의 수) × x 모양이고, x = 1일 때의 y가 x 앞의 수예요.', hint: ([v]) => (near(v, MENUS.basic.base) ? '테이블 1개에 손님이 5명이에요. 1개 값에 5를 곱해 보세요.' : 'x = 1일 때 y가 얼마인지 보세요. 그 값이 x 앞의 수예요.'),
      },
      {
        title: '테이블 몇 개', kind: 'number', unit: '개', answer: [goal / per],
        text: `늘어나는 점심 매출이 ${w(goal)}이 되려면\n테이블을 몇 개 더 놓아야 할까요?`,
        solve: () => `y에 ${goal.toLocaleString('ko-KR')}을 넣으면 ${goal.toLocaleString('ko-KR')} = (x 앞의 수) × x가 돼요. x는 곱셈이 아니라 나눗셈으로 구해요.`, hint: ([v]) => (near(v, goal * per) ? 'y에 넣고 x를 구해야 해요. 곱하지 말고 나눠 보세요.' : `2번 식의 y에 ${goal.toLocaleString('ko-KR')}을 넣어 보세요.`),
      },
      {
        title: '테이블 사기', kind: 'number', unit: '개', answer: [afford], free: true,
        text: `우리 가게도 테이블을 1개 더 놓으면 점심 매출이 하루 ${w(per)} 늘어요.\n테이블은 1개 ${w(TABLES.price)}이고, 한 번 사면 15일까지 계속 써요.${Number.isFinite(cash) ? `\n지금 가진 돈은 {${w(cash)}}이에요. 가진 돈 안에서만 살 수 있어요.` : ''}\n오늘 테이블을 몇 개 더 살까요? (0~${TABLES.max - TABLES.start}개)`,
        decides: '답한 개수만큼 오늘 테이블을 사요. 가진 돈보다 많이 살 수는 없어요.',
        apply: ([v], p) => { p.tables = TABLES.start + pick(v, 0, afford, 0); return ['tables']; },
        hint: ([v]) => (v != null && v > afford ? `가진 돈으로는 ${afford}개까지만 살 수 있어요. 가진 돈 ÷ 테이블 1개 값을 계산해 보세요.` : `테이블 1개 값(${w(TABLES.price)})을 며칠이면 벌 수 있을지, 남은 날과 비교해 보세요.`),
      },
    ];
  }
  if (day === 4) {
    const per = HOUR_SHARE.map((s) => Math.round(s * 100));
    const cum = per.reduce((a, n) => [...a, a.at(-1)! + n], [0]);
    const fig: Fig = { type: 'line', labels: cum.map((_, i) => `${OPEN_HOUR + i}`), values: cum, x: '시각', y: '누적 손님(명)' };
    const opts = ['10~11시', '12~13시', '15~16시', '18~19시'];
    const most = opts.findIndex((o) => o === `${OPEN_HOUR + per.indexOf(Math.max(...per))}~${OPEN_HOUR + per.indexOf(Math.max(...per)) + 1}시`);
    const head = '본점에 문을 연 뒤 온 손님을 모두 더해 간 그래프예요.';
    return [
      {
        title: '1시간 동안 온 손님', kind: 'number', unit: '명', answer: [cum[5] - cum[4]], fig,
        text: `${head}\n14시부터 15시까지 1시간 동안 온 손님은 몇 명일까요?`,
        solve: () => '14시까지 온 손님과 15시까지 온 손님을 그래프에서 읽으세요. 1시간 동안 온 손님 = 15시 값 − 14시 값이에요.', hint: ([v]) => (near(v, cum[5]) ? '그건 15시까지 모두 온 손님이에요. 14시까지 온 손님을 빼 보세요.' : '15시의 값에서 14시의 값을 빼 보세요.'),
      },
      {
        title: '가장 붐비는 때', kind: 'choice', options: opts, answer: [most], fig,
        text: `${head}\n1시간 동안 손님이 가장 많이 온 때는 언제일까요?`,
        solve: () => '1시간마다 그래프가 얼마나 올라갔는지 비교해 보세요. 가장 많이 올라간 구간이 손님이 가장 많이 온 때예요. 보기의 시간 구간을 하나씩 확인하세요.', hint: () => '그래프가 가장 가파르게 올라가는 곳을 찾아보세요.',
      },
      {
        title: '알바 부를 시간', kind: 'coef', parts: ['', '시부터 ', '시까지'], answer: [12, 14], fig, free: true,
        decides: '답한 시간에 오늘 알바 1명이 일해요. 정답이 따로 없는 문제예요.',
        apply: ([a, b], p) => {
          const from = pick(a, OPEN_HOUR, OPEN_HOUR + 9, -1);
          p.albas = from < 0 ? [] : [{ from, to: pick(b, from + 1, OPEN_HOUR + 10, from + 1) }];
          return ['albas'];
        },
        text: `${head}\n알바 1명을 부르려면\n몇 시부터 몇 시까지 부를까요?`,
        hint: () => '1시간마다 그래프가 얼마나 올라가는지 빼서 손님이 많은 때를 찾아보세요.',
      },
    ];
  }

  if (day === 5) {
    const m = MENUS.basic.base - MENUS.basic.cost, goal = 13_000;
    const fc = NEWS[day].flyerCost ?? ADS.flyer.cost, f = ADS.flyer, o = ADS.online;
    const fx = (goal + fc) / m, ox = (goal + o.cost) / m;
    const ok = [f.hours * f.perHour >= fx, o.hours * o.perHour >= ox];
    const opts = ['전단지', '온라인', '둘 다', '둘 다 안 함'];
    const head = `광고는 이래요.\n전단지: ${w(fc)}\n온라인: ${w(o.cost)}\n버거 1개를 팔면 ${w(m)}이 남아요.`;
    // 1·2·3번은 광고 시간과 1시간에 늘어나는 손님 수까지 보여 준다 (1번은 이 정보가 없으면 풀 수 없음, 4번은 뺌)
    const headFull = `광고는 이래요.\n전단지: ${w(fc)}, ${f.hours}시간 동안 1시간에 손님 ${f.perHour}명 더\n온라인: ${w(o.cost)}, ${o.hours}시간 동안 1시간에 손님 ${o.perHour}명 더\n버거 1개를 팔면 ${w(m)}이 남아요.`;
    return [
      {
        title: '전단지 손님', kind: 'number', unit: '명', answer: [f.hours * f.perHour],
        text: `${headFull}\n전단지로 늘어나는 손님은 모두 몇 명일까요?`,
        solve: () => `(1시간에 늘어나는 손님) × (광고 시간)이에요. 전단지는 1시간에 ${f.perHour}명씩 ${f.hours}시간 늘어나요.`, hint: () => '1시간에 늘어나는 손님 × 광고 시간을 계산해 보세요.',
      },
      {
        title: '전단지 방정식', kind: 'number', unit: '명', answer: [fx],
        text: `${headFull}\n광고비를 빼고 ${w(goal)}을 더 벌려면 전단지로 손님이 몇 명 더 와야 할까요?\n더 오는 손님을 x명이라 하고 방정식을 세워 보세요.`,
        solve: () => `전단지로 더 오는 손님 x명이 벌어 주는 돈은 ${m}x예요. 광고비 ${w(fc)}를 빼야 하니 ${m}x − ${fc} = ${goal.toLocaleString('ko-KR')}이에요. 양변에 ${fc}를 더한 뒤 ${m}으로 나눠 보세요.`, hint: ([v]) => (near(v, goal / m) ? `광고비도 벌어야 해요. ${w(m).replace('원', '')}x − 광고비 = ${goal.toLocaleString('ko-KR')}이에요.` : `${m}x − ${fc} = ${goal}을 풀어 보세요.`),
      },
      {
        title: '온라인 방정식', kind: 'number', unit: '명', answer: [ox],
        text: `${headFull}\n온라인 광고로 ${w(goal)}을 더 벌려면 손님이 몇 명 더 와야 할까요?`,
        solve: () => `${m}x − ${o.cost} = ${goal.toLocaleString('ko-KR')}이에요. 양변에 ${o.cost}를 더한 뒤 ${m}으로 나눠 보세요.`, hint: () => `${m}x − ${o.cost} = ${goal}을 풀어 보세요.`,
      },
      {
        title: '어떤 광고', kind: 'choice', options: opts,
        decides: '고른 광고를 오늘 해요. 시작 시각은 영업 준비에서 정해요.',
        apply: ([i], p) => {
          const types = ([['flyer'], ['online'], ['flyer', 'online'], []] as AdId[][])[i ?? 3] ?? [];
          p.ads = types.map((type) => ({ type, at: p.ads.find((x) => x.type === type)?.at ?? 11 }));
          return ['ads'];
        }, answer: [ok[0] && ok[1] ? 2 : ok[0] ? 0 : ok[1] ? 1 : 3],
        text: `${head}\n${w(goal)}을 더 벌 수 있는 광고는?`,
        hint: () => '광고마다 늘어나는 손님 수와, 방정식으로 구한 필요한 손님 수를 비교해 보세요.',
      },
    ];
  }

  if (day === 6) {
    const fee = NEWS[day].fee!.cost, p = MENUS.chicken.base, c = MENUS.chicken.cost, p2 = 12000;
    const PRICES4 = [8000, 10000, 12000, 14000];
    const profitAt = (v: number) => (v - c) * guests('chicken', v) - fee;
    const bestIdx = PRICES4.reduce((b, v, i) => (profitAt(v) > profitAt(PRICES4[b]) ? i : b), 0);
    const head = `치킨 버거를 팔려면 오늘 튀김기 대여비 ${w(fee)}이 들어요.\n치킨 버거 1개 재료비는 ${w(c)}이에요.`;
    return [
      {
        title: '치킨 버거 순이익 식', kind: 'coef', parts: ['순이익 = ', 'x − ', ''], answer: [p - c, fee],
        text: `${head}\n치킨 버거를 ${w(p)}에 x개 팔 때 순이익을 식으로 나타내 보세요.`,
        solve: () => `치킨 버거 1개를 팔면 (${w(p)} − ${w(c)})이 남아요. 이 돈에 x개를 곱하고, 대여비 ${w(fee)}를 빼면 순이익이에요. 식의 모양을 맞춰 보세요.`, hint: ([a]) => (near(a, p) ? '1개 팔 때마다 재료비가 들죠?' : '순이익 = (가격 − 재료비) × x − 대여비예요.'),
      },
      {
        title: '본전이 되는 판매량', kind: 'number', unit: '개', answer: [fee / (p - c)],
        text: `${head}\n${w(p)}에 팔면 몇 개를 팔아야 본전(순이익 0원)일까요?`,
        solve: () => `본전은 순이익이 0원일 때예요. (${w(p)} − ${w(c)}) × x − ${w(fee)} = 0이에요. 1개당 남는 돈으로 대여비를 나눠 보세요.`, hint: ([v]) => (near(v, fee / p) ? '재료비도 빼야 해요. 1개에 남는 돈으로 나눠 보세요.' : `${p - c}x − ${fee} = 0을 풀어 보세요.`),
      },
      {
        title: '값을 올리면', kind: 'number', unit: '개', answer: [fee / (p2 - c)],
        text: `${head}\n${w(p2)}에 팔면 몇 개를 팔아야 본전일까요?`,
        solve: () => `${w(p2)}에서 1개당 남는 돈은 (${w(p2)} − ${w(c)})이에요. 이 값을 x 앞에 두고 ${w(fee)}를 빼서 0이 되는 x를 구해 보세요.`, hint: () => `${p2 - c}x − ${fee} = 0을 풀어 보세요.`,
      },
      {
        title: '치킨 버거를 얼마에 팔까', kind: 'choice', options: PRICES4.map((v) => w(v)), answer: [bestIdx],
        text: `${head}\n본점에서 가격에 따라 하루 온 손님이에요.\n${table('chicken', PRICES4)}\n오늘 치킨 버거를 얼마에 팔까요?`,
        decides: '고른 가격으로 메뉴에 들어가요.',
        apply: ([i], pl) => { setPrice(pl, 'chicken', PRICES4[i ?? bestIdx]); return ['menu:chicken']; },
        hint: () => '비싸면 1개당 많이 남지만 손님이 줄어요. 가격마다 (가격 − 재료비) × 손님 수 − 대여비를 구해 비교해 보세요.',
      },
    ];
  }

  if (day === 7) {
    const g = NEWS[day].group!, rate = COOK.staffRate, wage = COOK.staffWage * (NEWS[day].wage ?? 1);
    const k = g.qty / rate, hours = g.due - g.at, need = Math.ceil(k / hours);
    const head = `학교에서 버거 ${g.qty}개 단체 주문을 한다면, 직원 1명은 1시간에 버거 ${rate}개를 만들어요.\n직원 수에 따라 ${g.qty}개를 만드는 데 걸리는 시간이에요.\n1명 → ${k}시간, 2명 → ${k / 2}시간`;
    return [
      {
        title: '3명이면', kind: 'number', unit: '시간', answer: [k / 3],
        text: `${head}\n직원이 3명이면 몇 시간 걸릴까요?`,
        solve: () => '직원이 2배가 되면 시간은 반이 돼요. 1명일 때 걸리는 시간을 직원 수로 나눈다고 생각해 보세요. (직원 수) × (시간)은 늘 같아요.', hint: ([v]) => (near(v, k / 2 - 1.5) || near(v, k - 3) ? '사람이 2배가 되면 시간은 반이 돼요. 빼지 말고 나눠 보세요.' : '(직원 수) × (시간)이 늘 같아요.'),
      },
      {
        title: '반비례 식', kind: 'coef', parts: ['y = ', ' ÷ x'], answer: [k],
        text: `${head}\n직원 x명이 걸리는 시간을 y시간이라고 할 때, 식으로 나타내 보세요.`,
        solve: () => '(직원 수) × (시간)의 값은 항상 같아요. 1명일 때의 시간을 보면 그 값을 알 수 있어요. 식은 y = (그 값) ÷ x 모양이에요.', hint: () => 'x × y가 얼마로 늘 같은지 보세요.',
      },
      {
        title: '인건비', kind: 'number', unit: '원', answer: [need * hours * wage],
        text: `직원 시급은 ${w(wage)}이에요.\n직원 ${need}명이 ${hours}시간 일하면 인건비는 얼마일까요?`,
        solve: () => `인건비 = 사람 수 × 시간 × 시급이에요. ${need}명 × ${hours}시간 × ${w(wage)}을 계산해 보세요.`, hint: () => '사람 수 × 시간 × 시급을 계산해 보세요.',
      },
      {
        title: '직원 몇 명', kind: 'number', unit: '명', answer: [need],
        text: `${head}\n${g.at}시부터 ${g.due}시까지 ${hours}시간 안에 만들려면 직원이 몇 명 있어야 할까요? (최대 ${COOK.staffMax}명)`,
        decides: `답한 수만큼 오늘 ${g.at}~${g.due}시에 직원이 일해요. 단체 주문이 들어오면 받을지는 영업 중에 정해요.`,
        apply: ([v], p) => { p.staff = Array.from({ length: pick(v, 0, COOK.staffMax, 0) }, () => ({ from: g.at, to: g.due })); return ['staff']; },
        hint: () => `2번 식에서 y가 ${hours} 이하가 되는 가장 작은 x를 찾아보세요.`,
      },
    ];
  }

  if (day === 8) {
    const r = 6, deg = 45, people = 40;
    const head = `불고기 버거 시식 행사예요.\n반지름 ${r}cm인 둥근 버거를 중심각 ${deg}°인 부채꼴 조각으로 잘라요.`;
    return [
      {
        title: '몇 조각', kind: 'number', unit: '조각', answer: [360 / deg],
        text: `${head}\n버거 1개로 몇 명에게 줄 수 있을까요?`,
        solve: () => `한 바퀴는 360°예요. 360을 중심각 ${deg}°로 나눠 보세요.`, hint: () => `한 바퀴는 360°예요. 360 ÷ ${deg}를 계산해 보세요.`,
      },
      {
        title: '조각의 넓이', kind: 'number', unit: 'π cm²', answer: [(r * r * deg) / 360],
        text: `${head}\n조각 1개의 넓이는 몇 π cm²일까요?`,
        solve: () => `조각의 넓이 = 원 전체 넓이 × (중심각 ÷ 360)이에요. 원 전체 넓이는 π × ${r} × ${r}이에요.`, hint: ([v]) => (near(v, r * r) ? '그건 버거 전체의 넓이예요. 중심각만큼만 구해 보세요.' : `원의 넓이 π × ${r} × ${r}에 ${deg}/360을 곱해 보세요.`),
      },
      {
        title: '조각의 호', kind: 'number', unit: 'π cm', answer: [(2 * r * deg) / 360],
        text: `${head}\n조각 1개의 둥근 부분(호)의 길이는 몇 π cm일까요?`,
        solve: () => `조각의 호 = 원 둘레 × (중심각 ÷ 360)이에요. 원 둘레는 2 × π × ${r}이에요.`, hint: () => `원의 둘레 2 × π × ${r}에 ${deg}/360을 곱해 보세요.`,
      },
      {
        title: '시식용 버거', kind: 'number', unit: '개', answer: [Math.ceil(people / (360 / deg))],
        text: `${head}\n시식 손님 ${people}명에게 한 조각씩 주려면 버거가 몇 개 필요할까요?`,
        decides: `답한 개수만큼 불고기 재료로 시식 버거를 만들어요. 맛본 손님의 절반이 오늘 불고기 버거를 사러 와요.`,
        apply: ([v], p) => { p.sample = pick(v, 0, MATH_FX.sampleMax, 0); return []; },
        hint: () => '1번에서 구한 버거 1개의 조각 수로 나눠 보세요.',
      },
    ];
  }

  if (day === 9) {
    const box = (a: number, b: number, c: number) => 2 * (a * b + b * c + c * a);
    const A = box(10, 10, 8), B = box(12, 12, 6), cr = 5, ch = 8, C = 2 * cr * cr + 2 * cr * ch;
    const head = '버거를 담을 수 있는 포장 상자 3개예요. 상자값은 겉넓이 1cm²에 1원이라 겉넓이가 클수록 비싸요.\n가: 가로 10cm, 세로 10cm, 높이 8cm 사각기둥\n나: 가로 12cm, 세로 12cm, 높이 6cm 사각기둥\n다: 밑면 반지름 5cm, 높이 8cm 원기둥';
    return [
      { title: '가 상자', kind: 'number', unit: 'cm²', answer: [A], text: `${head}\n가 상자의 겉넓이는 몇 cm²일까요?`,
        solve: () => '겉넓이는 여섯 면의 넓이를 모두 더해요. 가 상자는 위·아래 면 2개(10 × 10), 옆면 4개(10 × 8)예요. 모두 더해 보세요.', hint: ([v]) => (near(v, 10 * 10 * 8) ? '그건 부피예요. 여섯 면의 넓이를 더해 보세요.' : '(밑넓이 × 2) + (옆넓이)를 구해 보세요.') },
      { title: '나 상자', kind: 'number', unit: 'cm²', answer: [B], text: `${head}\n나 상자의 겉넓이는 몇 cm²일까요?`,
        solve: () => '나 상자는 위·아래 면 2개(12 × 12), 옆면 4개(12 × 6)예요. 여섯 면의 넓이를 모두 더해 보세요.', hint: () => '(밑넓이 × 2) + (옆넓이)를 구해 보세요.' },
      { title: '다 상자', kind: 'number', unit: 'π cm²', answer: [C], text: `${head}\n다 상자의 겉넓이는 몇 π cm²일까요?`,
        solve: () => `원기둥 겉넓이 = 밑면 2개(π × ${cr} × ${cr} × 2) + 옆면(2 × π × ${cr} × ${ch})이에요. π 앞의 수만 더해 보세요.`, hint: ([v]) => (near(v, cr * cr + 2 * cr * ch) ? '밑면이 위아래 2개예요.' : `밑면 2개(π × ${cr} × ${cr} × 2) + 옆면(2 × π × ${cr} × ${ch})을 더해 보세요.`) },
      { title: '어떤 상자', kind: 'choice', options: ['가', '나', '다'],
        decides: '고른 상자를 오늘부터 포장 손님에게 써요. 상자값은 겉넓이 1cm²에 1원이에요.', apply: ([i], p) => { p.box = pick(i, 0, 2, 0); return []; }, answer: [[A, B, C * Math.PI].indexOf(Math.min(A, B, C * Math.PI))],
        text: `${head}\n상자값을 가장 아끼려면 어떤 포장 상자를 골라야 할까요? (π는 약 3.14)`, hint: () => '다 상자의 겉넓이에 3.14를 곱해 가, 나와 비교해 보세요.' },
    ];
  }

  if (day === 10) {
    const v = (r: number, n: number) => (4 / 3) * r * r * r * n;
    const a = v(2, 3), b = v(3, 1);
    const head = '값이 같은 아이스크림 2가지예요. 공 모양 아이스크림의 부피가 작을수록 재료비가 적게 들어요.\n3단: 반지름 2cm 공 3개\n1단: 반지름 3cm 공 1개';
    return [
      { title: '3단', kind: 'number', unit: 'π cm³', answer: [a], text: `${head}\n3단 아이스크림의 부피는 몇 π cm³일까요?`,
        solve: () => '구의 부피 = 4/3 × π × 반지름 × 반지름 × 반지름이에요. 반지름 2cm인 공 한 개의 부피를 구한 뒤 3개를 곱해 보세요.', hint: ([x]) => (near(x, v(2, 1)) ? '공이 3개예요.' : '구의 부피는 4/3 × π × 반지름 × 반지름 × 반지름이에요.') },
      { title: '1단', kind: 'number', unit: 'π cm³', answer: [b], text: `${head}\n1단 아이스크림의 부피는 몇 π cm³일까요?`,
        solve: () => '구의 부피 = 4/3 × π × 반지름 × 반지름 × 반지름이에요. 반지름 3cm인 공 1개예요. 4/3 × 3 × 3 × 3을 계산해 보세요.', hint: () => '구의 부피는 4/3 × π × 반지름 × 반지름 × 반지름이에요. 4/3 × 3 × 3 × 3을 계산해 보세요.' },
      { title: '어떤 아이스크림', kind: 'choice', options: ['3단', '1단'],
        decides: '고른 아이스크림을 오늘부터 팔아요. 재료비는 부피(π 앞의 수) 1에 10원이에요.', apply: ([i], p) => { p.cone = pick(i, 0, 1, 1); return []; }, answer: [[a, b].indexOf(Math.min(a, b))],
        text: `${head}\n재료비가 적게 드는 아이스크림을 어떤 아이스크림으로 만들 것인가요?`, hint: () => '두 부피의 π 앞 수를 비교해 보세요.' },
    ];
  }

  if (day === 11) {
    const data = [10000, 11000, 12000, 12000, 12000, 14000, 15000, 16000, 18000, 20000]; // 평균 14,000 · 중앙값 13,000 · 최빈값 12,000 (모두 1,000원으로 나누어떨어짐)
    const s = [...data].sort((x, y) => x - y), mean = data.reduce((x, y) => x + y, 0) / data.length;
    const median = (s[4] + s[5]) / 2;
    const head = `손님 10명에게 새우 버거의 알맞은 가격을 물었어요.\n${data.map((x) => x.toLocaleString('ko-KR')).join(', ')} (원)`;
    return [
      { title: '평균', kind: 'number', unit: '원', answer: [mean], text: `${head}\n평균은 얼마일까요?`, solve: () => '10명의 가격을 모두 더한 뒤 10으로 나눠 보세요.', hint: () => '모두 더해서 10으로 나눠 보세요.' },
      { title: '중앙값', kind: 'number', unit: '원', answer: [median], text: `${head}\n중앙값은 얼마일까요?`,
        solve: () => '작은 값부터 차례로 늘어놓아요. 10명이면 5번째와 6번째 값이 가운데예요. 두 값의 평균을 구해 보세요.', hint: () => '작은 것부터 늘어놓으면 가운데 값이 2개예요. 두 값의 평균을 구해 보세요.' },
      { title: '최빈값', kind: 'number', unit: '원', answer: [12000], text: `${head}\n최빈값은 얼마일까요?`, solve: () => '같은 값이 가장 많이 나온 것을 찾아요. 값마다 몇 명인지 세어 보세요.', hint: () => '가장 많이 나온 값을 찾아보세요.' },
      { title: '어떤 대푯값', kind: 'choice', options: ['평균', '중앙값', '최빈값'], answer: [2],
        decides: '고른 대푯값이 오늘 새우 버거 가격이 돼요.',
        apply: ([i], p) => { p.prices.shrimp = [mean, median, 12000][i ?? 2] ?? 12000; p.qty.shrimp ??= 0; return ['price:shrimp']; },
        text: `${head}\n가장 많은 손님이 좋다고 한 가격으로 정하려면 어떤 대푯값을 쓸까요?`, hint: () => '"가장 많이" 나온 값을 뭐라고 했는지 떠올려 보세요.' },
    ];
  }

  if (day === 12) {
    const ages = [13, 15, 17, 22, 24, 24, 28, 31, 35, 36, 38, 39, 41, 45, 52, 58];
    const stems = [1, 2, 3, 4, 5];
    const leaves = stems.map((st) => ages.filter((a) => Math.floor(a / 10) === st).map((a) => a % 10));
    const top = leaves.map((l) => l.length).indexOf(Math.max(...leaves.map((l) => l.length)));
    const leavesKey = (i: number) => encodeLeaves(leaves[i].join(' '));
    const shown = [38, 15, 24, 52, 31, 17, 45, 24, 13, 36, 58, 22, 39, 28, 41, 35]; // 크기순이 아니게 섞어서 보여 줌 (같은 날이면 늘 같은 순서)
    const head = `본점에 온 손님 ${ages.length}명의 나이예요.\n${shown.join(', ')} (살)`;
    return [
      { title: '줄기와 잎 그림', kind: 'stem', stems, answer: leaves.map((l) => encodeLeaves(l.join(' '))),
        text: `${head}\n십의 자리를 줄기, 일의 자리를 잎으로 줄기와 잎 그림을 그려 보세요.\n잎은 작은 수부터 띄어 써요.`,
        solve: () => '나이 하나마다 십의 자리는 줄기, 일의 자리는 잎이에요. 줄기 줄에 잎을 하나씩 적고, 잎은 작은 수부터 써요.', hint: (a) => (a.some((v, i) => v != null && v !== leavesKey(i) && [...String(v).slice(1)].sort().join('') === String(leavesKey(i)).slice(1)) ? '잎은 맞게 모았어요. 작은 수부터 차례로 다시 써 보세요.' : '나이마다 일의 자리 숫자를 그 줄기 줄에 하나씩 적었는지, 같은 숫자도 여러 번 적었는지 보세요.') },
      { title: '광고 대상', kind: 'choice', options: stems.map((st) => `${st}0대`), answer: [top],
        decides: `고른 나이대에 광고해요. 손님이 가장 많은 나이대면 오늘 광고 효과가 ${MATH_FX.adHit}배, 아니면 ${MATH_FX.adMiss}배예요.`,
        apply: ([i], p) => { p.adHit = i === top; return []; },
        text: `${head}\n손님이 가장 많은 나이대에 맞춰 광고하려면 어느 나이대일까요?`, hint: () => '잎이 가장 많은 줄기를 찾아보세요.' },
      { title: '그 나이대 손님', kind: 'number', unit: '명', answer: [leaves[top].length],
        text: `${head}\n손님이 가장 많은 나이대의 손님은 몇 명일까요?`, solve: () => '줄기와 잎 그림에서 잎이 가장 많은 줄기를 찾고, 그 줄기의 잎 수를 세어 보세요.', hint: () => '잎이 가장 많은 줄기의 잎 수를 세어 보세요. 2번에서 고른 나이대와 상관없이 가장 많은 나이대예요.' },
    ];
  }

  if (day === 13) {
    // 본점 어제 손님 20명이 가게에 들어온 시각(시)을 직접 세어 도수분포표를 완성한다
    const times = [13, 17, 11, 12, 18, 15, 13, 10, 16, 12, 19, 13, 14, 17, 11, 13, 18, 15, 16, 12];
    const labels = ['10시 이상 12시 미만', '12시 이상 14시 미만', '14시 이상 16시 미만', '16시 이상 18시 미만', '18시 이상 20시 미만'];
    const cls = labels.map((_, k) => times.filter((t) => t >= 10 + 2 * k && t < 12 + 2 * k).length);
    const head = `본점 손님 ${times.length}명이 어제 가게에 들어온 시각(시)이에요.\n${times.join(', ')}\n2시간 간격으로 나눠요. 시작 시각 이상, 끝 시각 미만이에요.`;
    return [
      { title: '도수분포표', kind: 'coef', parts: labels.flatMap((l, k) => [`${k ? ' · ' : ''}${l}: `]).concat(['명']), answer: cls,
        text: `${head}\n계급마다 손님이 몇 명인지(도수) 세어 도수분포표를 완성해 보세요.`,
        solve: () => '각 계급의 시각을 하나씩 표시하며 세어요. 시작 시각 이상, 끝 시각 미만이에요. 10시와 11시는 첫째 계급, 12시와 13시는 둘째 계급이에요.', hint: (a) => (a.some((v) => v != null && cls.includes(v)) ? '각 계급의 시각을 하나씩 표시하면서 세어 보세요.' : '10, 11시는 10시 이상 12시 미만, 12, 13시는 12시 이상 14시 미만에 들어가요. 하나씩 표시하면서 세어 보세요.') },
      { title: '12시~16시 손님', kind: 'number', unit: '명', answer: [times.filter((t) => t >= 12 && t < 16).length], text: `${head}\n12시 이상 16시 미만에 들어온 손님은 몇 명일까요?`, solve: () => '12, 13, 14, 15시에 온 손님을 하나씩 세어 보세요. 16시는 포함하지 않아요.', hint: () => '12시 이상 16시 미만은 12, 13, 14, 15시에 온 손님이에요. 하나씩 표시하면서 세어 보세요.' },
      { title: '12시~14시 비율', kind: 'number', unit: '%', answer: [Math.round((cls[1] * 100) / times.length)], text: `${head}\n12시 이상 14시 미만에 온 손님은 전체의 몇 %일까요?`, solve: () => `12시 이상 14시 미만 손님 수(둘째 계급 도수)를 먼저 구해요. 그 수를 전체 ${times.length}명으로 나눈 뒤 100을 곱해요.`, hint: () => '12시 이상 14시 미만 손님 수를 세고, 그 수를 전체 20명으로 나눈 뒤 100을 곱해요.' },
    ];
  }

  if (day === 14) {
    const labels = ['0~8천', '8천~1만6천', '1만6천~2만4천', '2만4천~3만2천', '3만2천~4만'], values = [10, 15, 10, 10, 5];
    const total = values.reduce((a, b) => a + b, 0), over = values.slice(2).reduce((a, b) => a + b, 0), day100 = 100;
    const fig: Fig = { type: 'bars', labels, values, x: '한 번에 쓴 돈(원)', y: '손님(명)' };
    const head = `본점 손님 ${total}명이 한 번에 쓴 돈을 히스토그램으로 나타냈어요.`;
    return [
      { title: '16,000원 이상', kind: 'number', unit: '명', answer: [over], fig, text: `${head}\n16,000원 이상 쓴 손님은 몇 명일까요?`, solve: () => '1만 6천 원 이상인 막대(셋째·넷째·다섯째)의 높이를 모두 더해 보세요.', hint: () => '1만 6천 원부터 오른쪽 막대의 높이를 모두 더해 보세요.' },
      { title: '몇 %', kind: 'number', unit: '%', answer: [(over / total) * 100], fig, text: `${head}\n16,000원 이상 쓴 손님은 전체의 몇 %일까요?`, solve: () => `(16,000원 이상 쓴 손님 수) ÷ (전체 ${total}명) × 100이에요. 1번에서 구한 수를 넣어 보세요.`, hint: () => `${over} ÷ ${total} × 100을 계산해 보세요.` },
      { title: '프리미엄 버거 손님', kind: 'number', unit: '명', answer: [(over / total) * day100], fig,
        decides: '답한 수만큼 오늘 프리미엄 버거 재료를 사요.',
        apply: ([v], p) => { p.prices.premium ??= MENUS.premium.base; p.qty.premium = pick(v, 0, 999, 0); return ['qty:premium']; },
        text: `${head}\n하루 손님 ${day100}명도 같은 비율이라면, 16,000원짜리 프리미엄 버거를 살 만한 손님은 몇 명일까요?`, hint: () => '2번에서 구한 비율을 100명에 곱해 보세요.' },
    ];
  }

  if (day === 15) {
    const sold = prev.length ? prev.map((r) => r.burgersSold) : [80, 95, 70, 110, 120, 90, 130, 100, 115, 140, 125, 150, 135, 160];
    const ads = prev.length ? prev.map((r) => r.cost.ads > 0) : sold.map((_, i) => i % 2 === 1);
    const mean = r2(sold.reduce((a, b) => a + b, 0) / sold.length);
    const best = sold.indexOf(Math.max(...sold)) + 1;
    const avg = (f: boolean) => { const x = sold.filter((_, i) => ads[i] === f); return x.length ? x.reduce((a, b) => a + b, 0) / x.length : null; };
    const yes = avg(true), no = avg(false);
    const head = `${prev.length ? '내 가게' : '본점'}의 ${sold.length}일 동안 버거 판매량이에요.\n${sold.map((n, i) => `${i + 1}일 ${n}${ads[i] ? '(광고)' : ''}`).join(', ')}`;
    return [
      { title: '평균 판매량', kind: 'number', unit: '개', answer: [mean], text: `${head}\n하루 평균 판매량은? (소수 둘째 자리까지 반올림)`, solve: () => `모든 날의 판매량을 더한 뒤 날 수(${sold.length}일)로 나눠요. 소수 둘째 자리에서 반올림하세요.`, hint: () => '모두 더해 날 수로 나눠 보세요.' },
      { title: '가장 많이 판 날', kind: 'number', unit: '일', answer: [best], text: `${head}\n버거를 가장 많이 판 날은 며칠째일까요?${sold.filter((x) => x === sold[best - 1]).length > 1 ? ' (가장 많이 판 날이 여러 날이면 가장 앞선 날)' : ''}`, solve: () => '판매량이 가장 많은 날을 찾고, 그날이 며칠째인지 보세요. 같은 최대값이 여러 날이면 가장 앞선 날이에요.', hint: () => '가장 큰 수를 찾아 그날이 며칠째인지 보세요.' },
      { title: '광고의 효과', kind: 'choice', options: ['많았다', '적거나 같았다', '비교할 수 없다'],
        decides: '"많았다"를 고르면 오늘 광고를 할 수 있고, 아니면 오늘은 광고를 하지 않아요.',
        apply: ([i], p) => { if (i === 0) return []; p.ads = []; return ['ads']; },
        answer: [yes == null || no == null ? 2 : yes > no ? 0 : 1],
        text: `${head}\n광고한 날의 평균 판매량은 광고 안 한 날보다 많았을까요?`, hint: () => '광고한 날끼리, 안 한 날끼리 평균을 따로 구해 비교해 보세요. 한쪽이 없으면 비교할 수 없어요.' },
    ];
  }
  return [];
}
