// 하루 영업 계산. 같은 입력이면 항상 같은 결과 (무작위 없음). 게임 속 1분 단위로 진행한다.
import {
  AD_RANGE_DAY, ADS, ALBA, VISITOR_SCALE, BOX_BASE_PLUS, MATH_FX, BULK, COOK, DELIVER_MIN, EAT_IN, EAT_MIN, DRINKS, HOURS, HOUR_SHARE,
  MENUS, NEWS, OPEN_HOUR, ORDER, PLAYER_ACTION_MIN, PLAYER_ORDER_MIN, PLAYER_CLEAN_MIN, PRICE_FACTOR_MAX, PRICE_K, RENT, RESTOCK, ORDER_MIX,
  SEAT_LOSS_CAP, SERVICE, SIDES, TABLES, TAKEOUT_WAIT_MIN, UPGRADES, WAIT_QUEUE_MIN, WAIT_SEAT_MIN,
} from './config.ts';
import type { AdId, ItemId, MenuId, SideId, UpgradeId } from './config.ts';
const UPGRADE_IDS = Object.keys(UPGRADES) as UpgradeId[];

export type Shift = { from: number; to: number }; // 시각(10~20), from ≤ 시각 < to 동안 근무
export type Plan = {
  prices: Partial<Record<ItemId, number>>; // 값을 적은 메뉴만 판다
  qty: Partial<Record<ItemId, number>>;
  albas: Shift[];
  staff: Shift[];
  ads: { type: AdId; at: number }[];
  buy: UpgradeId[];
  tables: number; // 오늘 쓸 테이블 수 (가진 것보다 많으면 그만큼 산다)
  // 영업 계획서에서 정한 것 (MATH_FX). box·cone은 다음 날로 이어지고, sample·adHit은 그날만 쓴다
  box?: number; cone?: number; sample?: number; adHit?: boolean;
  adRoll?: Partial<Record<AdId, number>>; // 그날 광고로 1시간에 늘어난 손님 (영업 준비를 낼 때 정해 저장, 학생은 영업 뒤에 안다)
};
// 광고 1시간 손님의 범위: 5일은 고정, AD_RANGE_DAY부터는 range
export const adRange = (a: AdId, day: number): [number, number] => (day >= AD_RANGE_DAY ? ADS[a].range : [ADS[a].perHour, ADS[a].perHour]);
// 영업 준비를 낼 때 한 번 정한다 (무작위는 여기서만, 계산 엔진은 저장된 값만 쓴다)
export function rollAds(plan: Plan, day: number, rnd = Math.random): Plan {
  const adRoll: Partial<Record<AdId, number>> = {};
  for (const a of plan.ads) {
    const [lo, hi] = adRange(a.type, day);
    adRoll[a.type] = lo + Math.floor(rnd() * (hi - lo + 1));
  }
  return { ...plan, adRoll };
}
const adPer = (plan: Plan, a: AdId, day: number) => plan.adRoll?.[a] ?? (adRange(a, day)[0] + adRange(a, day)[1]) / 2;
// 밸런스 시뮬레이션용: 사장의 움직임을 3가지 습관으로 흉내 낸다.
export type Skill = 'busy' | 'normal' | 'idle';
// 실제 게임: 학생의 행동 기록 (t = 그 일이 일어난 게임 속 분, 0 = 10:00).
// order: 주문 접수, pick: 선반에서 들기, serve: 손님에게 전달, clean: 더러운 자리 청소 시작
// restock: 재료 추가 주문 (RESTOCK.delayMin 뒤 도착, 값은 RESTOCK.markup배)
// shortcut: 걷는 시간이 맞는지(사람이 할 수 있는 속도인지)는 아직 확인하지 않는다. 학급판 서버에서 확인한다.
export type Priority = 'serve' | 'clean' | 'order';
export type Action = { t: number; type: 'order' | 'pick' | 'serve' | 'clean' | 'restock' | 'priority' | 'hand' | 'group'; seat?: number; qty?: Partial<Record<ItemId, number>>; priority?: Priority; accept?: boolean };
export type ShopState = { day: number; cash: number; owned: UpgradeId[]; tables?: number }; // tables: 가진 테이블 (없으면 처음 수)

export type DayResult = {
  sold: Partial<Record<ItemId, number>>;
  burgersSold: number;
  sets: number; // 세트로 판 수 (콜라 판매에 포함, 세트 할인만큼 덜 받음)
  arrived: number;
  lost: { ingredient: number; capacity: number; seat: number };
  waste: Partial<Record<ItemId, number>>;
  groupDone: boolean;
  groupAccepted?: boolean; // 영업 중 들어온 단체 주문을 받았는지
  revenue: number;
  cost: { ingredient: number; pack?: number; fixed: number; labor: number; ads: number; fee: number; tables: number; upgrades: number };
  profit: number;
  hourlyArrivals: number[];
  hourlySold: number[];
  soldOutAt: Partial<Record<ItemId, number>>; // 재료가 떨어진 게임 속 분
  owned: UpgradeId[];
  tables: number; // 오늘 영업 뒤 가진 테이블
};

const on = (s: Shift | undefined, hour: number) => !!s && s.from <= hour && hour < s.to;
export const hoursOf = (s: Shift) => Math.max(0, Math.min(s.to, OPEN_HOUR + HOURS) - Math.max(s.from, OPEN_HOUR));

export function unlockedMenus(day: number): MenuId[] {
  return (Object.keys(MENUS) as MenuId[]).filter((m) => MENUS[m].unlock <= day);
}
export function unlockedSides(day: number): SideId[] {
  return (Object.keys(SIDES) as SideId[]).filter((s) => SIDES[s].unlock <= day);
}
export function basePrice(item: ItemId, owned: UpgradeId[]): number {
  if (item in MENUS) return MENUS[item as MenuId].base;
  return SIDES[item as SideId].base;
}
export function priceFactor(price: number, base: number, k: number): number {
  return Math.min(PRICE_FACTOR_MAX, Math.max(0, 1 - (k * (price - base)) / base));
}
export function unitCost(item: ItemId, day: number, plan?: Plan): number {
  const news = NEWS[day] ?? { title: '', talk: '' };
  if (item === 'icecream' && day >= MATH_FX.coneFrom) return MATH_FX.coneCost[plan?.cone ?? 1];
  if (item in MENUS) {
    const m = MENUS[item as MenuId];
    return m.cost * (m.beef && news.beefCost ? news.beefCost : 1);
  }
  return SIDES[item as SideId].cost;
}
export function bulkOff(qty: number): number {
  return BULK.find((b) => qty >= b.min)?.off ?? 0;
}

const ownedAfter = (state: ShopState, plan: Plan) =>
  [...state.owned, ...UPGRADE_IDS.filter((u) => plan.buy.includes(u) && !state.owned.includes(u) && UPGRADES[u].unlock <= state.day)];
const tablesOf = (state: ShopState, plan: Plan, owned: UpgradeId[]) => {
  const have = state.tables ?? TABLES.start;
  if (state.day < TABLES.unlock) return have;
  return Math.max(have, Math.min(TABLES.max, Math.floor(plan.tables)));
};

// 지출은 모두 계획서로 정해진다 (판매량과 무관). 엔진과 영업 계획서가 같이 쓴다.
export function planCost(state: ShopState, plan: Plan): DayResult['cost'] {
  const day = state.day;
  const news = NEWS[day] ?? { title: '', talk: '' };
  const cap = news.ingredientCap ?? Infinity;
  const n = (q: number | undefined) => Math.min(cap, Math.max(0, Math.floor(q ?? 0)));
  const items = [...unlockedMenus(day), ...unlockedSides(day)].filter((it) => plan.prices[it] != null);
  let ingredient = 0;
  for (const it of items) ingredient += n(plan.qty[it]) * unitCost(it, day, plan) * (1 - bulkOff(n(plan.qty[it])));
  const wage = news.wage ?? 1;
  const albas = day >= ALBA.unlock ? plan.albas.slice(0, ALBA.max) : [];
  const staff = day >= COOK.staffUnlock ? plan.staff.slice(0, COOK.staffMax) : [];
  const owned = ownedAfter(state, plan);
  return {
    ingredient: Math.round(ingredient),
    fixed: COOK.baseWage + RENT,
    labor: Math.round(albas.reduce((s, a) => s + hoursOf(a) * ALBA.wage * wage, 0) + staff.reduce((s, a) => s + hoursOf(a) * COOK.staffWage * wage, 0)),
    ads: plan.ads.filter((a) => ADS[a.type].unlock <= day).reduce((s, a) => s + (a.type === 'flyer' && news.flyerCost ? news.flyerCost : ADS[a.type].cost), 0),
    fee: news.fee && plan.prices[news.fee.menu] != null && MENUS[news.fee.menu].unlock <= day ? news.fee.cost : 0,
    tables: (tablesOf(state, plan, owned) - (state.tables ?? TABLES.start)) * TABLES.price,
    upgrades: owned.filter((u) => !state.owned.includes(u)).reduce((s, u) => s + UPGRADES[u].cost, 0),
  };
}

// menu가 음료 = 음료만 사는 손님 (조리·자리 없이 주문 받으면 바로 받아 감), drink = 세트(버거 + 음료)의 음료
export const isDrink = (it: ItemId) => DRINKS.includes(it as SideId);
export type Customer = { menu: MenuId | SideId; drink?: SideId; arrive: number; eatIn: boolean; ordered: boolean; seat?: number };
// 매장 손님 자리: 주문하면 앉아서 기다림(wait) → 버거가 나옴(ready) → 받아서 먹음(eating) → 떠나면 더러움(dirty) → 치움(cleaning)
export type Seat = {
  state: 'clean' | 'wait' | 'ready' | 'eating' | 'dirty' | 'cleaning';
  until: number; seatedAt: number; byPlayer: boolean;
  menu?: ItemId; drink?: ItemId; preparedAt?: number; amount?: number;
};
// 문에서 계산대까지 걸어온 손님 중 지금 주문을 받을 수 있는 첫 손님
export const orderable = (queue: Customer[], seats: Seat[], t: number) =>
  queue.find((x) => !x.ordered && t - x.arrive >= ORDER.walkMin && (!x.eatIn || seats.some((s) => s.state === 'clean')));
// 영업 화면이 매분 받아 그리는 가게 상태 (같은 객체를 계속 고쳐 쓴다)
export type Live = {
  t: number; seats: Seat[]; queue: Customer[]; ing: Partial<Record<ItemId, number>>; revenue: number;
  sales: { menu: ItemId; seat: number; amount: number; drink?: ItemId; manual?: boolean }[];
  priority: Priority; carrying: number | null;
  counter: { menu: ItemId; drink?: ItemId; amount: number; at: number }[]; // 포장: 만들어져 계산대에서 건네주기를 기다리는 음식
  deliveries: { at: number; qty: Partial<Record<ItemId, number>> }[];
  lost: DayResult['lost'];
  left: number; // 이번 분에 떠난 손님
  restocked: boolean; // 이번 분에 추가 재료가 도착함
  skipping?: boolean; // 영업 건너뛰기 중: 사장 없이 끝내므로 주방이 서빙을 대신한다
  holdOrders?: boolean; // 사장이 [주문]을 골랐으면 알바는 주문을 받지 않는다
  albas: (number | 'counter' | 'order' | 'hand' | null)[]; // 알바가 돕는 자리 번호 / 주문 받는 중 / 포장 건네는 중 / 대기 / 근무 아님
  group?: { made: number; qty: number; done: boolean; state: 'wait' | 'accepted' | 'declined' }; // wait: 아직 대답 안 함(받을지 묻는 중)
};
type Worker = { shift: Shift; freeAt: number };

export function simulateDay(state: ShopState, plan: Plan, player: Skill | Action[]): DayResult {
  const g = runDay(state, plan, player);
  for (;;) { const r = g.next(); if (r.done) return r.value; }
}

export function* runDay(state: ShopState, plan: Plan, player: Skill | Action[]): Generator<Live, DayResult> {
  const skill = typeof player === 'string' ? player : null;
  const actions = typeof player === 'string' ? [] : player; // 영업 중에는 화면이 이 배열에 행동을 덧붙인다
  let ai = 0;
  let playerOrderAt = -1;
  const day = state.day;
  const news = NEWS[day] ?? { title: '', talk: '' };
  const owned = ownedAfter(state, plan);
  const k = news.priceK ?? PRICE_K;
  const crowdMult = news.crowd ?? 1;
  const menus = unlockedMenus(day).filter((m) => plan.prices[m] != null);
  const sides = unlockedSides(day).filter((s) => plan.prices[s] != null);
  const cap = news.ingredientCap ?? Infinity;

  // 재료 (구매 상한, 대량 할인)
  const ing: Partial<Record<ItemId, number>> = {};
  for (const it of [...menus, ...sides]) ing[it] = Math.min(cap, Math.max(0, Math.floor(plan.qty[it] ?? 0)));

  // 메뉴별 손님 수 (하루)
  const demand: Partial<Record<MenuId, number>> = {};
  const pf: Partial<Record<MenuId, number>> = {};
  let crowdSum = 0;
  for (const m of menus) crowdSum += MENUS[m].crowd;
  for (const m of menus) {
    pf[m] = priceFactor(plan.prices[m]!, basePrice(m, owned), k);
    demand[m] = VISITOR_SCALE * MENUS[m].crowd * pf[m]! * crowdMult;
  }
  // 8일 시식: 시식 버거만큼 불고기 재료를 쓰고, 맛본 손님의 일부가 불고기 손님으로 온다
  if (day === MATH_FX.sampleDay && plan.sample && demand.bulgogi != null) {
    const n = Math.min(plan.sample, ing.bulgogi ?? 0);
    ing.bulgogi = (ing.bulgogi ?? 0) - n;
    demand.bulgogi += Math.min(MATH_FX.sampleMax, n * MATH_FX.samplePieces) * MATH_FX.sampleBack;
  }
  const adPerHour = (hour: number) => {
    let n = 0;
    for (const a of plan.ads) if (ADS[a.type].unlock <= day && a.at <= hour && hour < a.at + ADS[a.type].hours) n += adPer(plan, a.type, day);
    return n * (news.adMult ?? 1) * (day === MATH_FX.adDay && plan.adHit != null ? (plan.adHit ? MATH_FX.adHit : MATH_FX.adMiss) : 1);
  };
  const shareAt = (h: number) => HOUR_SHARE[h] * (news.evening && h >= 7 && h <= 9 ? news.evening : 1);
  let expectedTotal = 0;
  for (let h = 0; h < HOURS; h++) {
    for (const m of menus) {
      expectedTotal += demand[m]! * shareAt(h) + (adPerHour(OPEN_HOUR + h) * MENUS[m].crowd / crowdSum) * pf[m]! * crowdMult;
    }
  }
  const seatLossCap = Math.floor(expectedTotal * SEAT_LOSS_CAP);

  const tables = tablesOf(state, plan, owned);
  // 음료: 세트로 사는 비율과 음료만 사는 손님 (음료 값·더위 뉴스에 따라). 음료가 둘이면 반씩
  const drinks = DRINKS.filter((d) => sides.includes(d));
  const pfD: Partial<Record<SideId, number>> = {};
  for (const d of drinks) pfD[d] = priceFactor(plan.prices[d]!, SIDES[d].base, k) * (news.sideRate?.[d] ?? 1);
  const pfAvg = drinks.length ? drinks.reduce((s, d) => s + pfD[d]!, 0) / drinks.length : 0;
  const setShare = Math.min(1, ORDER_MIX.setShare * Math.min(1, pfAvg));
  const accD: Partial<Record<SideId, number>> = {};
  let accSet = 0, setNo = 0, restockCost = 0, sets = 0, pack = 0;
  const pending: Live['deliveries'] = [];
  const seats: Seat[] = Array.from({ length: tables }, () => ({ state: 'clean' as const, until: 0, seatedAt: 0, byPlayer: false }));
  const albas: Worker[] = day >= ALBA.unlock ? plan.albas.slice(0, ALBA.max).map((s) => ({ shift: s, freeAt: 0 })) : [];
  const staff = day >= COOK.staffUnlock ? plan.staff.slice(0, COOK.staffMax) : [];
  const eatInRate = day < MATH_FX.boxFrom ? 1 : (news.eatIn ?? EAT_IN); // 포장은 포장 상자가 나오는 날부터


  let playerFreeAt = 0;
  let playerRest = 0; // normal 습관: 일 하나 끝내면 그만큼 쉼
  const acc: Partial<Record<MenuId, number>> = {};
  let accEat = 1 - eatInRate; // 첫 버거 손님은 매장에서 먹고, 이후에는 그날의 비율을 따른다
  let budget = 0, fry = 0, gBudget = 0;

  const queue: Customer[] = [];
  const sold: Partial<Record<ItemId, number>> = {};
  const lost = { ingredient: 0, capacity: 0, seat: 0 };
  const hourlyArrivals = new Array(HOURS).fill(0);
  const hourlySold = new Array(HOURS).fill(0);
  const soldOutAt: Partial<Record<ItemId, number>> = {};
  let revenue = 0;
  let arrived = 0;
  const boxPlus = ownedAfter(state, plan).includes('box') ? BOX_BASE_PLUS : 0; // 새 포장 상자 효과
  const group = news.group ? { ...news.group, made: 0 } : undefined; // 영업 중 갑자기 들어오는 이벤트
  let groupDone = false;
  let gState: 'wait' | 'accepted' | 'declined' = 'wait';
  let gStock = 0; // 받으면 주문 재료가 따로 마련된다
  // 주문 받기: 매장 손님은 바로 빈자리에 가서 앉는다
  const takeOrder = (c: Customer, t: number, byPlayer = false) => {
    c.ordered = true;
    if (!c.eatIn) return;
    c.seat = seats.findIndex((s) => s.state === 'clean');
    Object.assign(seats[c.seat], { state: 'wait', seatedAt: t, until: 0, byPlayer, menu: c.menu, drink: c.drink, amount: 0 });
  };
  const leave = (c: Customer) => { if (c.seat != null) seats[c.seat].state = 'clean'; }; // 못 먹고 떠난 자리
  const live: Live = { t: 0, seats, queue, ing, revenue: 0, sales: [], left: 0, restocked: false, albas: albas.map(() => null), group: group && { made: 0, qty: group.qty, done: false, state: 'wait' as const },
    priority: 'clean', carrying: null, counter: [], deliveries: pending, lost };
  // 사이드 수요는 누적 버거 판매량에 비례한다. 품절 중 놓친 수요는 배송 뒤에 소급하지 않는다.
  const extras = sides.filter(x => !isDrink(x)).map(id => ({
    id, requested: 0, factor: priceFactor(plan.prices[id]!, SIDES[id].base, k),
  }));
  for (const { id } of extras) sold[id] = 0;
  let burgersSold = 0;
  // 재료는 조리 때 차감하되, 매장 판매는 음식을 받은 시각에 딱 한 번 기록한다.
  const checkout = (menu: ItemId, drink: ItemId | undefined, amount: number, seat: number, t: number, manual = false) => {
    revenue += amount;
    sold[menu] = (sold[menu] ?? 0) + 1;
    if (drink) { sold[drink] = (sold[drink] ?? 0) + 1; sets++; }
    live.sales.push({ menu, drink, amount, seat, manual });
    if (isDrink(menu)) return;
    burgersSold++;
    hourlySold[Math.floor(t / 60)]++;
    for (const side of extras) {
      const id = side.id;
      const want = Math.floor(burgersSold * SIDES[id].rate * (news.sideRate?.[id] ?? 1) * side.factor);
      const n = Math.min(want - side.requested, ing[id]!);
      side.requested = want;
      if (!n) continue;
      ing[id]! -= n;
      if (ing[id] === 0) soldOutAt[id] ??= t;
      sold[id]! += n;
      revenue += n * plan.prices[id]!;
      for (let j = 0; j < n; j++) live.sales.push({ menu: id, seat: -1, amount: plan.prices[id]! });
    }
  };
  const deliver = (i: number, t: number, manual = false) => {
    const s = seats[i];
    if (s.state !== 'ready') return;
    checkout(s.menu!, s.drink, s.amount!, i, t, manual);
    s.state = 'eating'; s.until = t + EAT_MIN;
    if (live.carrying === i) live.carrying = null;
  };

  for (let t = 0; t < HOURS * 60; t++) {
    const h = Math.floor(t / 60);
    const hour = OPEN_HOUR + h;
    live.t = t; live.sales = []; live.left = 0; live.restocked = false;

    while (pending.length && pending[0].at <= t) {
      const p = pending.shift()!;
      for (const [it, q] of Object.entries(p.qty) as [ItemId, number][]) ing[it] = (ing[it] ?? 0) + q;
      live.restocked = true;
    }

    // 식사와 청소가 끝난 자리
    for (const s of seats) {
      if (s.state === 'eating' && s.until <= t) s.state = 'dirty';
      if (s.state === 'dirty' && t - s.until >= SERVICE.backupCleanMin) {
        s.state = 'cleaning'; s.until = t + ALBA.cleanMin; s.byPlayer = false;
      }
      if (s.state === 'cleaning' && s.until <= t) { s.state = 'clean'; s.byPlayer = false; }
    }
    // 학생의 행동
    while (ai < actions.length && actions[ai].t <= t) {
      const a = actions[ai++];
      const seat = a.seat != null ? seats[a.seat] : undefined;
      if (a.type === 'priority' && albas.length && (a.priority === 'clean' || a.priority === 'serve' || a.priority === 'order')) {
        live.priority = a.priority;
      } else if (a.type === 'order' && playerOrderAt !== t) {
        const c = orderable(queue, seats, t);
        if (c) { takeOrder(c, t, true); playerOrderAt = t; }
      } else if (a.type === 'clean' && seat?.state === 'dirty') { seat.state = 'cleaning'; seat.until = t + PLAYER_CLEAN_MIN; seat.byPlayer = true; }
      else if (a.type === 'pick' && seat?.state === 'ready' && live.carrying == null) {
        live.carrying = a.seat!; seat.byPlayer = true; seat.until = t + SERVICE.carryMin;
      }
      else if (a.type === 'serve' && seat?.state === 'ready' && live.carrying === a.seat) deliver(a.seat, t, true);
      else if (a.type === 'hand' && live.counter.length) {
        const x = live.counter.shift()!;
        checkout(x.menu, x.drink, x.amount, -1, t, true);
      }
      else if (a.type === 'group' && group && gState === 'wait' && hour >= group.at && hour < group.due) {
        gState = a.accept ? 'accepted' : 'declined';
        if (a.accept) { gStock = group.qty; restockCost += group.qty * unitCost(group.menu, day, plan); }
      }
      else if (a.type === 'restock' && a.qty && t + RESTOCK.delayMin < HOURS * 60) {
        const qty: Partial<Record<ItemId, number>> = {};
        for (const it of [...menus, ...sides]) {
          const q = Math.min(cap, Math.max(0, Math.floor(a.qty[it] ?? 0)));
          if (!q) continue;
          qty[it] = q;
          restockCost += q * unitCost(it, day, plan) * RESTOCK.markup;
        }
        pending.push({ at: t + RESTOCK.delayMin, qty });
      }
    }
    // 같은 분에 직접 들었다면 새 기한을 적용한다.
    // 음식이 나온 뒤 기다릴 수 있는 시간이 지나면: 모의 영업·건너뛰기는 주방이 대신 전달, 실제 플레이는 손님이 음식을 못 받고 떠난다 (사장이 직접 가져다줘야 한다)
    seats.forEach((s, i) => {
      if (s.state !== 'ready' || s.until > t) return;
      if (skill || live.skipping) return deliver(i, t);
      s.state = 'clean'; lost.capacity++; live.left++;
      if (live.carrying === i) live.carrying = null;
    });
    // 포장 음식이 너무 오래 계산대에 있으면 손님이 떠난다 (재료는 이미 씀)
    while (live.counter.length && t - live.counter[0].at > TAKEOUT_WAIT_MIN) { live.counter.shift(); lost.capacity++; live.left++; }
    // 접수는 사장만 한다. 알바는 이미 접수한 음식이나 더러운 자리만 맡는다.
    albas.forEach((a, i) => {
      if (!on(a.shift, hour)) { live.albas[i] = null; return; }
      if (a.freeAt > t) return;
      // 알아서 한다: 포장 건네기 → 음식 나르기 → 자리 치우기 → 주문 받기 순서로, 할 일이 있는 것부터
      const x = live.counter[0];
      if (x) {
        live.counter.shift();
        checkout(x.menu, x.drink, x.amount, -1, t);
        a.freeAt = t + ALBA.taskMin;
        live.albas[i] = 'hand';
        return;
      }
      const ready = seats.findIndex((s, j) => s.state === 'ready' && live.carrying !== j
        && t - s.preparedAt! >= ALBA.serveMin);
      const dirty = seats.findIndex(s => s.state === 'dirty');
      if (ready >= 0) {
        deliver(ready, t);
        a.freeAt = t + ALBA.taskMin;
        live.albas[i] = ready;
      } else if (dirty >= 0) {
        seats[dirty].state = 'cleaning';
        seats[dirty].until = a.freeAt = t + ALBA.taskMin;
        live.albas[i] = dirty;
      } else {
        const c = !live.holdOrders && orderable(queue, seats, t);
        if (c) { takeOrder(c, t); a.freeAt = t + PLAYER_ORDER_MIN; live.albas[i] = 'order'; }
        else live.albas[i] = 'counter';
      }
    });
    // 사장
    // busy: 쉬지 않고 청소, 할 일 없으면 주문 받기 / normal: 일 하나 끝내면 그만큼 딴짓 / idle: 아무것도 안 함
    if (skill && skill !== 'idle' && playerFreeAt <= t) {
      if (skill === 'normal' && playerRest) { playerFreeAt = t + playerRest; playerRest = 0; }
      else {
        const dirty = seats.find((s) => s.state === 'dirty');
        const waiting = orderable(queue, seats, t);
        if (dirty) {
          dirty.state = 'cleaning'; dirty.until = t + PLAYER_ACTION_MIN; playerFreeAt = t + PLAYER_ACTION_MIN;
          playerRest = PLAYER_ACTION_MIN;
        } else if (waiting) {
          takeOrder(waiting, t); playerFreeAt = t + PLAYER_ORDER_MIN;
          playerRest = PLAYER_ORDER_MIN;
        }
      }
    }

    // 조리 능력 (분당). 단체 주문 시간에는 직원이 단체 주문만 만든다
    const staffOn = staff.filter((s) => on(s, hour)).length;
    if (group && gState === 'wait') {
      if (skill && hour >= group.at) { gState = 'accepted'; gStock = group.qty; restockCost += group.qty * unitCost(group.menu, day, plan); } // 자동 사장은 바로 받는다
      else if (hour >= group.due) gState = 'declined';
    }
    const grouping = !!group && gState === 'accepted' && !groupDone && hour >= group.at && hour < group.due;
    let rate = COOK.baseRate + (grouping ? 0 : staffOn * COOK.staffRate);
    budget = Math.min(budget + rate / 60, 1 + rate / 60);
    fry = Math.min(fry + COOK.fryRate / 60, 1 + COOK.fryRate / 60);

    // 손님 도착
    for (const m of menus) {
      const perHour = demand[m]! * shareAt(h) + (adPerHour(hour) * MENUS[m].crowd / crowdSum) * pf[m]! * crowdMult;
      acc[m] = (acc[m] ?? 0) + perHour / 60;
      // 첫 시간에 올 손님 한 명을 개점 시각으로 앞당긴다. 누적치에서 빼서 손님 수는 그대로 둔다.
      const opening = t === 0 && arrived === 0 && perHour >= 1 && (ing[m] ?? 0) > 0;
      const count = opening ? 1 : Math.max(0, Math.floor(acc[m]!));
      for (let n = 0; n < count; n++) {
        acc[m]! -= 1;
        accEat += eatInRate;
        const eatIn = accEat >= 1;
        if (eatIn) accEat -= 1;
        accSet += setShare;
        const drink = accSet >= 1 ? drinks[setNo++ % drinks.length] : undefined;
        if (drink) accSet -= 1;
        queue.push({ menu: m, drink, arrive: t, eatIn, ordered: false });
        arrived++;
        hourlyArrivals[h]++;
      }
    }
    for (const d of drinks) {
      accD[d] = (accD[d] ?? 0) + (VISITOR_SCALE * ORDER_MIX.drinkCrowd / drinks.length * pfD[d]! * crowdMult * shareAt(h)) / 60;
      while (accD[d]! >= 1) { accD[d]! -= 1; queue.push({ menu: d, arrive: t, eatIn: false, ordered: false }); }
    }

    // 단체 주문 우선 조리
    if (group && grouping) {
      gBudget += (staffOn * COOK.staffRate) / 60;
      while (gBudget >= 1 && gStock > 0 && group.made < group.qty) { gBudget--; gStock--; group.made++; }
      if (group.made >= group.qty) {
        groupDone = true;
        revenue += group.qty * ((plan.prices[group.menu] ?? MENUS[group.menu].base) + boxPlus) * group.discount;
      }
    }
    if (group) live.group = { made: group.made, qty: group.qty, done: groupDone, state: gState };

    // 줄 처리
    for (let i = 0; i < queue.length; i++) {
      const c = queue[i];
      const drop = () => { queue.splice(i, 1); i--; };
      if ((ing[c.menu] ?? 0) <= 0) { lost.ingredient++; live.left++; leave(c); drop(); continue; }
      const waitFrom = c.seat == null ? c.arrive : seats[c.seat].seatedAt;
      if (t - waitFrom > WAIT_QUEUE_MIN) { lost.capacity++; live.left++; leave(c); drop(); continue; }
      if (!c.ordered && c.eatIn) {
        let seat: Seat | undefined;
        seat = seats.find((s) => s.state === 'clean');
        if (!seat) {
          if (t - c.arrive > WAIT_SEAT_MIN) {
            if (lost.seat < seatLossCap || day < MATH_FX.boxFrom) { lost.seat++; live.left++; drop(); continue; }
            c.eatIn = false; // 상한을 넘으면 포장해서 감
          } else continue;
        }
      }
      if (!c.ordered) continue;
      if (c.seat != null && t - seats[c.seat].seatedAt < ORDER.prepMin) continue;
      const use = (it: ItemId) => {
        ing[it]!--;
        if (ing[it] === 0) soldOutAt[it] ??= t;
      };
      if (isDrink(c.menu)) { use(c.menu); checkout(c.menu, undefined, plan.prices[c.menu]!, -1, t); drop(); continue; }
      const fried = c.menu === 'chicken';
      if ((fried ? fry : budget) < 1) continue;
      if (fried) fry--; else budget--;
      use(c.menu);
      const d = c.drink && [c.drink, ...drinks].find((x) => (ing[x] ?? 0) > 0); // 고른 음료가 떨어지면 다른 음료, 다 떨어지면 버거만
      if (d) use(d);
      const amount = plan.prices[c.menu]! + boxPlus + (d ? plan.prices[d]! - ORDER_MIX.setDiscount : 0);
      if (c.seat == null && day >= MATH_FX.boxFrom) pack += MATH_FX.boxCost[plan.box ?? 0]; // 포장 상자
      if (c.seat != null) {
        const seat = seats[c.seat];
        const served = !!skill && skill !== 'idle' && playerFreeAt <= t && !(skill === 'normal' && playerRest);
        if (served) { playerFreeAt = t + PLAYER_ACTION_MIN; playerRest = PLAYER_ACTION_MIN; }
        Object.assign(seat, { state: 'ready', preparedAt: t, amount, drink: d, until: t + (seat.byPlayer ? SERVICE.directMin : DELIVER_MIN) });
        if (served) deliver(c.seat, t, true);
      } else checkout(c.menu, d, amount, -1, t); // 포장은 만들어지면 바로 계산 (건네주기 단계는 뺐다)
      drop();
    }
    // 문을 닫을 때 이미 만든 음식은 전부 전달하고 마감한다.
    if (t === HOURS * 60 - 1) {
      seats.forEach((_, i) => deliver(i, t));
      for (const x of live.counter.splice(0)) checkout(x.menu, x.drink, x.amount, -1, t);
    }
    live.revenue = revenue;
    yield live;
  }
  lost.capacity += queue.length; // 문 닫을 때 줄에 남은 손님

  const cost = planCost(state, plan);
  cost.ingredient += Math.round(restockCost);
  cost.pack = pack;
  revenue = Math.round(revenue);
  const profit = revenue - Object.values(cost).reduce((a, b) => a + b, 0);

  return { sold, burgersSold, sets, arrived, lost, waste: { ...ing }, groupDone, groupAccepted: gState === 'accepted', revenue, cost, profit, hourlyArrivals, hourlySold, soldOutAt, owned, tables };
}
