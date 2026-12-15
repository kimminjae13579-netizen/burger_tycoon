// 밸런스 시뮬레이션: 여러 전략으로 15일을 자동 플레이해 한 전략만 이기지 않는지 본다 (docs/공식.md 12번).
// 실행: node tools/balance.ts
import { ADS, DAYS, MENUS, NEWS, SIDES, START_CASH, TABLES, UPGRADES } from '../src/engine/config.ts';
import type { AdId, ItemId, MenuId, UpgradeId } from '../src/engine/config.ts';
import { basePrice, priceFactor, simulateDay, unlockedMenus, unlockedSides } from '../src/engine/day.ts';
import type { DayResult, Plan, Shift, ShopState, Skill } from '../src/engine/day.ts';

const FULL: Shift = { from: 10, to: 20 };
const round500 = (x: number) => Math.max(500, Math.round(x / 500) * 500);
const items = (day: number): ItemId[] => [...unlockedMenus(day), ...unlockedSides(day)];
const unlockedAds = (day: number) => (Object.keys(ADS) as AdId[]).filter((a) => ADS[a].unlock <= day);
const unlockedUpgrades = (s: ShopState) => (Object.keys(UPGRADES) as UpgradeId[]).filter((u) => UPGRADES[u].unlock <= s.day && !s.owned.includes(u));
const maxTables = (s: ShopState) => (s.owned.includes('interior') ? TABLES.maxInterior : TABLES.max);

// ---------- 규칙형 전략 (학생이 어림으로 정하는 계획) ----------
type Rule = { mult: number; qtyF: number; albas: number; staff: number; tables: number | 'max'; ad?: 'max'; machine?: boolean; buy: 'all' | 'none' | UpgradeId[] };

// 재료 수: 어제 판 메뉴는 어제 판매량 기준(다 팔렸으면 20% 더), 새 메뉴는 손님 수 어림.
function rulePlan(s: ShopState, o: Rule, prev?: DayResult): Plan {
  const news = NEWS[s.day];
  const prices: Plan['prices'] = {};
  const qty: Plan['qty'] = {};
  let burgers = 0;
  const guess = (it: ItemId, expect: number) => {
    const y = prev?.sold[it];
    return y == null ? expect : Math.max(1, y) * ((prev!.waste[it] ?? 0) === 0 ? 1.2 : 1);
  };
  for (const m of unlockedMenus(s.day)) {
    const base = basePrice(m, s.owned);
    prices[m] = round500(base * o.mult);
    const expect = MENUS[m].crowd * priceFactor(prices[m]!, base, news.priceK ?? 1.5) * (news.crowd ?? 1);
    qty[m] = Math.ceil(guess(m, expect) * o.qtyF);
    burgers += qty[m]!;
  }
  for (const sd of unlockedSides(s.day)) {
    prices[sd] = round500(SIDES[sd].base * o.mult);
    qty[sd] = Math.ceil(guess(sd, burgers * SIDES[sd].rate) * o.qtyF);
  }
  if (news.group) qty.basic = (qty.basic ?? 0) + news.group.qty;
  const ads = o.ad && unlockedAds(s.day).length ? [{ type: unlockedAds(s.day).at(-1)!, at: 10 }] : [];
  const buy = o.buy === 'all' ? unlockedUpgrades(s) : o.buy === 'none' ? [] : o.buy.filter((u) => unlockedUpgrades(s).includes(u));
  return {
    prices, qty, ads, buy,
    albas: Array(o.albas).fill(FULL), staff: Array(o.staff).fill(FULL),
    machine: o.machine ? FULL : undefined,
    tables: o.tables === 'max' ? maxTables(s) : o.tables,
    group: !!news.group,
    predict: burgers,
  };
}

// ---------- 계산형 전략 (계산을 잘 하는 학생: 후보 계획을 직접 계산해 비교) ----------
type Eval = { plan: Plan; r: DayResult; score: number };

function evalPlan(s: ShopState, plan: Plan, skill: Skill): Eval {
  const big: Plan = { ...plan, qty: Object.fromEntries(items(s.day).map((i) => [i, 999])) };
  const r1 = simulateDay(s, big, skill);
  const qty: Plan['qty'] = { ...r1.sold };
  const g = NEWS[s.day].group;
  if (g && plan.group && r1.groupDone) qty[g.menu] = (qty[g.menu] ?? 0) + g.qty;
  const fitted: Plan = { ...plan, qty, predict: r1.burgersSold };
  const r = simulateDay(s, fitted, skill);
  return { plan: fitted, r, score: r.profit + r.bonus };
}

function variants(s: ShopState, p: Plan): Plan[] {
  const out: Plan[] = [];
  for (const it of items(s.day)) {
    const base = basePrice(it, s.owned);
    const steps = it in MENUS ? [-1500, -1000, -500, 0, 500, 1000, 1500, 2000, 2500] : [-500, 0, 500, 1000];
    for (const d of steps) out.push({ ...p, prices: { ...p.prices, [it]: round500(base + d) } });
  }
  const shiftSets: Shift[][] = [[], [FULL], [FULL, FULL], [{ from: 11, to: 14 }], [{ from: 17, to: 20 }], [{ from: 11, to: 14 }, { from: 17, to: 20 }]];
  if (s.day >= 2) for (const a of shiftSets) out.push({ ...p, albas: a });
  if (s.day >= 5) for (const a of shiftSets) out.push({ ...p, staff: a });
  if (s.day >= TABLES.unlock) for (let t = s.tables ?? TABLES.start; t <= maxTables(s); t++) out.push({ ...p, tables: t });
  if (s.day >= 12) for (const m of [undefined, FULL, { from: 11, to: 14 }, { from: 17, to: 20 }, { from: 11, to: 20 }]) out.push({ ...p, machine: m });
  out.push({ ...p, ads: [] });
  for (const a of unlockedAds(s.day)) for (const at of [10, 12, 14, 16, 17]) out.push({ ...p, ads: [{ type: a, at }] });
  if (NEWS[s.day].group) { out.push({ ...p, group: true }); out.push({ ...p, group: false }); }
  return out;
}

function optimize(s: ShopState, skill: Skill, buy: UpgradeId[]): Eval {
  const start: Plan = {
    prices: Object.fromEntries(items(s.day).map((i) => [i, round500(basePrice(i, [...s.owned, ...buy]))])),
    qty: {}, albas: s.day >= 2 ? [FULL] : [], staff: [], ads: [], buy, tables: 8, group: true, predict: 0,
  };
  const st = { ...s, owned: s.owned };
  let best = evalPlan(st, start, skill);
  for (let pass = 0; pass < 2; pass++) {
    for (const v of variants({ ...s, owned: [...s.owned, ...buy] }, best.plan)) {
      const e = evalPlan(st, v, skill);
      if (e.score > best.score) best = e;
    }
  }
  return best;
}

function calcPlan(s: ShopState, skill: Skill): Plan {
  let buy: UpgradeId[] = [];
  let best = optimize(s, skill, buy);
  const left = DAYS - s.day + 1;
  for (const u of unlockedUpgrades(s)) {
    const spent = buy.reduce((n, b) => n + UPGRADES[b].cost, 0);
    if (s.cash - spent < UPGRADES[u].cost) continue; // 계산형은 가진 돈으로만 산다
    const withU = optimize(s, skill, [...buy, u]);
    const gainPerDay = withU.score + UPGRADES[u].cost - best.score;
    if (gainPerDay * left > UPGRADES[u].cost) { buy = [...buy, u]; best = withU; }
  }
  return best.plan;
}

// ---------- 중간 학생: 영수증을 보고 하나씩 고친다 ----------
function middlePlan(s: ShopState, _k: Skill, prev?: DayResult, pp?: Plan): Plan {
  const news = NEWS[s.day];
  const prices: Plan['prices'] = {};
  const qty: Plan['qty'] = {};
  let burgers = 0;
  for (const it of items(s.day)) {
    const base = basePrice(it, s.owned);
    const last = pp?.prices[it];
    let p = last ?? round500(base);
    if (prev && last != null) {
      const waste = prev.waste[it] ?? 0;
      if (waste === 0) p += 500; // 다 팔렸으면 값 올려 보기
      else if (waste > (pp!.qty[it] ?? 0) * 0.25) p -= 500; // 많이 남았으면 내리기
    }
    prices[it] = Math.min(base + 1500, Math.max(base - 1000, p));
    const y = prev?.sold[it];
    const expect = it in MENUS ? MENUS[it as MenuId].crowd * (news.crowd ?? 1) : burgers * SIDES[it as keyof typeof SIDES].rate;
    qty[it] = Math.ceil(y == null ? expect : Math.max(1, y) * ((prev!.waste[it] ?? 0) === 0 ? 1.2 : 1.1));
    if (it in MENUS) burgers += qty[it]!;
  }
  if (news.group) qty.basic = (qty.basic ?? 0) + news.group.qty;
  let staffN = pp?.staff.length ?? 0;
  if (s.day >= 5 && prev) staffN = prev.lost.capacity > 10 ? Math.min(2, staffN + 1) : prev.lost.capacity === 0 ? Math.max(0, staffN - 1) : staffN;
  let tables = pp?.tables ?? 8;
  if (prev) tables = prev.lost.seat > 3 ? tables + 2 : prev.lost.seat === 0 ? Math.max(6, tables - 1) : tables;
  const buy = unlockedUpgrades(s).filter((u) => s.cash >= UPGRADES[u].cost + 500_000).slice(0, 1); // 여유 있을 때 하나씩
  const ads = unlockedAds(s.day).includes('online') && prev && prev.lost.capacity < 5 ? [{ type: 'online' as AdId, at: 14 }] : [];
  return {
    prices, qty, ads, buy,
    albas: s.day >= 2 ? [FULL] : [], staff: Array(staffN).fill(FULL),
    machine: s.day >= 12 && prev && prev.lost.capacity > 10 ? { from: 11, to: 20 } : undefined,
    tables: Math.min(maxTables(s), tables), group: !!news.group, predict: Math.round(burgers * 0.9),
  };
}

// ---------- 못한 학생: 넉넉히 사고, 충동적으로 고르고, 잘 고치지 않는다 ----------
function weakPlan(s: ShopState, _k: Skill, prev?: DayResult): Plan {
  const prices: Plan['prices'] = {};
  const qty: Plan['qty'] = {};
  let burgers = 0;
  for (const it of items(s.day)) {
    prices[it] = round500(basePrice(it, s.owned));
    const y = prev?.sold[it];
    qty[it] = Math.ceil(y == null ? (it in MENUS ? 100 : 60) : Math.max(1, y) * 1.5);
    if (it in MENUS) burgers += qty[it]!;
  }
  const ads = unlockedAds(s.day).length ? [{ type: unlockedAds(s.day)[0], at: 12 }] : []; // 가장 싼 광고를 점심에
  const buy = unlockedUpgrades(s).filter((u) => s.cash >= UPGRADES[u].cost); // 돈 있으면 바로 삼
  return { prices, qty, ads, buy, albas: [], staff: [], tables: 8, group: !!NEWS[s.day].group, predict: burgers };
}

// ---------- 실행 ----------
type Strategy = { name: string; plan: (s: ShopState, skill: Skill, prev?: DayResult, prevPlan?: Plan) => Plan };
const STRATEGIES: Strategy[] = [
  { name: '계산형', plan: calcPlan },
  { name: '중간 학생', plan: middlePlan },
  { name: '못한 학생', plan: weakPlan },
  { name: '기준가', plan: (s, _k, p) => rulePlan(s, { mult: 1, qtyF: 1, albas: 0, staff: 0, tables: 8, buy: 'none' }, p) },
  { name: '최저가', plan: (s, _k, p) => rulePlan(s, { mult: 0.7, qtyF: 1.2, albas: 2, staff: 2, tables: 'max', buy: 'none' }, p) },
  { name: '최고가', plan: (s, _k, p) => rulePlan(s, { mult: 1.3, qtyF: 1, albas: 1, staff: 0, tables: 8, buy: 'none' }, p) },
  { name: '광고 몰빵', plan: (s, _k, p) => rulePlan(s, { mult: 1, qtyF: 1.3, albas: 1, staff: 1, tables: 10, ad: 'max', buy: 'none' }, p) },
  { name: '업그레이드 몰빵', plan: (s, _k, p) => rulePlan(s, { mult: 1, qtyF: 1, albas: 1, staff: 1, tables: 'max', buy: 'all' }, p) },
  { name: '절약', plan: (s, _k, p) => rulePlan(s, { mult: 1.1, qtyF: 0.9, albas: 0, staff: 0, tables: 6, buy: 'none' }, p) },
  { name: '기계 항상', plan: (s, _k, p) => rulePlan(s, { mult: 1, qtyF: 1.1, albas: 1, staff: 0, tables: 10, machine: true, buy: ['tools'] }, p) },
];
const SKILLS: Skill[] = ['busy', 'normal', 'idle'];
const SKILL_NAME: Record<Skill, string> = { busy: '열심', normal: '보통', idle: '가만히' };

type Run = { final: number; min: number; profits: number[]; bought: string[]; log: string[] };
function play(st: Strategy, skill: Skill, startCash: number): Run {
  let s: ShopState = { day: 1, cash: startCash, owned: [] };
  let min = startCash;
  const profits: number[] = [];
  const bought: string[] = [];
  const log: string[] = [];
  let prev: DayResult | undefined;
  let prevPlan: Plan | undefined;
  for (let d = 1; d <= DAYS; d++) {
    s = { ...s, day: d };
    const plan = st.plan(s, skill, prev, prevPlan);
    prevPlan = plan;
    const r = simulateDay(s, plan, skill);
    prev = r;
    log.push(`${d}일 기본${plan.prices.basic} 알바${plan.albas.length} 직원${plan.staff.length} 테이블${plan.tables} 광고${plan.ads.map((a) => a.type + a.at).join('') || '-'} 기계${plan.machine ? plan.machine.from + '-' + plan.machine.to : '-'} 판매${r.burgersSold} 놓침${r.lost.capacity}/${r.lost.seat}/${r.lost.ingredient}`);
    for (const u of r.owned) if (!s.owned.includes(u)) bought.push(`${UPGRADES[u].name} ${d}일`);
    s = { day: d, cash: s.cash + r.profit + r.bonus, owned: r.owned, tables: r.tables };
    min = Math.min(min, s.cash);
    profits.push(r.profit + r.bonus);
  }
  return { final: s.cash, min, profits, bought, log };
}

const man = (n: number) => `${(n / 10000).toFixed(0)}만`;
const caps = process.argv.slice(2).map(Number).filter(Boolean);
for (const startCash of caps.length ? caps : [START_CASH]) {
  console.log(`\n===== 초기 자본 ${man(startCash)} 원 =====`);
  const runs: Record<string, Record<Skill, Run>> = {};
  for (const st of STRATEGIES) {
    runs[st.name] = {} as Record<Skill, Run>;
    for (const sk of SKILLS) runs[st.name][sk] = play(st, sk, startCash);
  }
  const rows = STRATEGIES.map((st) => {
    const r = runs[st.name];
    return {
      전략: st.name,
      ...Object.fromEntries(SKILLS.map((sk) => [`최종(${SKILL_NAME[sk]})`, man(r[sk].final)])),
      '최저 자산(열심)': man(r.busy.min),
      '열심−가만히': man(r.busy.final - r.idle.final),
    };
  });
  console.table(rows);
  const calc = runs['계산형'].busy;
  console.log('계산형(열심) 날마다 순이익:', calc.profits.map(man).join(' '));
  console.log('계산형(열심) 개선 구입:', calc.bought.join(', ') || '없음');
  for (const n of ['중간 학생', '못한 학생']) {
    const r = runs[n].normal;
    console.log(n + '(보통) 날마다 순이익:', r.profits.map(man).join(' '), '| 최저 자산', man(r.min), '| 개선', r.bought.join(', ') || '없음');
  }
  if (process.env.LOG) for (const n of ['계산형', '중간 학생', '못한 학생']) console.log('-- ' + n + '\n' + runs[n][n === '계산형' ? 'busy' : 'normal'].log.join('\n'));

  // 통과 기준 (docs/공식.md 12번)
  const fails: string[] = [];
  for (const sk of SKILLS) {
    const top = STRATEGIES.reduce((a, b) => (runs[b.name][sk].final > runs[a.name][sk].final ? b : a));
    if (top.name !== '계산형') fails.push(`${SKILL_NAME[sk]}: '${top.name}'이 계산형보다 높음`);
  }
  // 판단의 차이(계산형 − 기준가)가 손 빠르기 차이(열심 − 가만히)보다 4배 이상 커야 한다
  const judge = runs['계산형'].busy.final - runs['기준가'].busy.final;
  for (const st of STRATEGIES) {
    const r = runs[st.name];
    if (r.busy.final < startCash * 0.7) fails.push(`'${st.name}' 최종 자산이 초기 자본의 70% 아래 (${man(r.busy.final)})`);
    const hands = r.busy.final - r.idle.final;
    if (hands > judge / 4) fails.push(`'${st.name}' 손 빠르기 차이 ${man(hands)} > 판단 차이 ${man(judge)}의 1/4`);
  }
  console.log(fails.length ? `통과 못 함:\n - ${fails.join('\n - ')}` : '통과: 모든 기준 만족');
}
