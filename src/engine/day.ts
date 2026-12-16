// 하루 영업 계산. 같은 입력이면 항상 같은 결과 (무작위 없음). 게임 속 1분 단위로 진행한다.
import {
  ADS, ALBA, BOX_BASE_PLUS, MATH_FX, BULK, COOK, DELIVER_MIN, EAT_IN, EAT_MIN, DRINKS, HOURS, HOUR_SHARE,
  MENUS, NEWS, OPEN_HOUR, ORDER, PLAYER_ACTION_MIN, PLAYER_ORDER_MIN, PLAYER_CLEAN_MIN, PREDICT_BONUS, PRICE_FACTOR_MAX, PRICE_K, RENT, RESTOCK, ORDER_MIX,
  SEAT_LOSS_CAP, SIDES, TABLES, UPGRADES, WAIT_QUEUE_MIN, WAIT_SEAT_MIN,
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
  group?: boolean;
  predict: number; // 예상 버거 판매량
  // 영업 계획서에서 정한 것 (MATH_FX). box·cone은 다음 날로 이어지고, sample·adHit은 그날만 쓴다
  box?: number; cone?: number; sample?: number; adHit?: boolean;
};
// 밸런스 시뮬레이션용: 사장의 움직임을 3가지 습관으로 흉내 낸다.
export type Skill = 'busy' | 'normal' | 'idle';
// 실제 게임: 학생의 행동 기록 (t = 그 일이 일어난 게임 속 분, 0 = 10:00).
// order: 주문 접수, pick: 선반에서 들기, serve: 손님에게 전달, clean: 더러운 자리 청소 시작
// restock: 재료 추가 주문 (RESTOCK.delayMin 뒤 도착, 값은 RESTOCK.markup배)
// shortcut: 걷는 시간이 맞는지(사람이 할 수 있는 속도인지)는 아직 확인하지 않는다. 학급판 서버에서 확인한다.
export type Action = { t: number; type: 'order' | 'pick' | 'serve' | 'clean' | 'restock'; seat?: number; qty?: Partial<Record<ItemId, number>> };
export type ShopState = { day: number; cash: number; owned: UpgradeId[]; tables?: number }; // tables: 가진 테이블 (없으면 처음 수)

export type DayResult = {
  sold: Partial<Record<ItemId, number>>;
  burgersSold: number;
  sets: number; // 세트로 판 수 (콜라 판매에 포함, 세트 할인만큼 덜 받음)
  arrived: number;
  lost: { ingredient: number; capacity: number; seat: number };
  waste: Partial<Record<ItemId, number>>;
  groupDone: boolean;
  revenue: number;
  cost: { ingredient: number; pack?: number; fixed: number; labor: number; ads: number; fee: number; tables: number; upgrades: number };
  profit: number;
  bonus: number;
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
  if (item in MENUS) return MENUS[item as MenuId].base + (owned.includes('box') ? BOX_BASE_PLUS : 0);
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
export type Seat = { state: 'clean' | 'wait' | 'ready' | 'eating' | 'dirty' | 'cleaning'; until: number; seatedAt: number; byPlayer: boolean };
// 문에서 계산대까지 걸어온 손님 중 지금 주문을 받을 수 있는 첫 손님
export const orderable = (queue: Customer[], seats: Seat[], t: number) =>
  queue.find((x) => !x.ordered && t - x.arrive >= ORDER.walkMin && (!x.eatIn || seats.some((s) => s.state === 'clean')));
// 영업 화면이 매분 받아 그리는 가게 상태 (같은 객체를 계속 고쳐 쓴다)
export type Live = {
  t: number; seats: Seat[]; queue: Customer[]; ing: Partial<Record<ItemId, number>>; revenue: number;
  sales: { menu: ItemId; seat: number }[]; // 이번 분에 판 것 (seat −1 = 포장)
  left: number; // 이번 분에 떠난 손님
  restocked: boolean; // 이번 분에 추가 재료가 도착함
  albas: (number | 'counter' | null)[]; // 알바가 청소 중인 자리 번호, 계산대, 또는 근무 아님
  group?: { made: number; qty: number; done: boolean };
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
    demand[m] = MENUS[m].crowd * pf[m]! * crowdMult;
  }
  // 8일 시식: 시식 버거만큼 불고기 재료를 쓰고, 맛본 손님의 일부가 불고기 손님으로 온다
  if (day === MATH_FX.sampleDay && plan.sample && demand.bulgogi != null) {
    const n = Math.min(plan.sample, ing.bulgogi ?? 0);
    ing.bulgogi = (ing.bulgogi ?? 0) - n;
    demand.bulgogi += Math.min(MATH_FX.sampleMax, n * MATH_FX.samplePieces) * MATH_FX.sampleBack;
  }
  const adPerHour = (hour: number) => {
    let n = 0;
    for (const a of plan.ads) if (ADS[a.type].unlock <= day && a.at <= hour && hour < a.at + ADS[a.type].hours) n += ADS[a.type].perHour;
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
  const pending: { at: number; qty: Partial<Record<ItemId, number>> }[] = [];
  const seats: Seat[] = Array.from({ length: tables }, () => ({ state: 'clean' as const, until: 0, seatedAt: 0, byPlayer: false }));
  const albas: Worker[] = day >= ALBA.unlock ? plan.albas.slice(0, ALBA.max).map((s) => ({ shift: s, freeAt: 0 })) : [];
  const staff = day >= COOK.staffUnlock ? plan.staff.slice(0, COOK.staffMax) : [];
  const eatInRate = news.eatIn ?? EAT_IN;
  const cookAfter = day === 1 ? ORDER.firstDayMin : ORDER.cookAfterMin;

  let playerFreeAt = 0;
  let playerRest = 0; // normal 습관: 일 하나 끝내면 그만큼 쉼
  const acc: Partial<Record<MenuId, number>> = {};
  let accEat = 1 - eatInRate; // 첫 버거 손님은 매장에서 먹고, 이후에는 그날의 비율을 따른다
  let budget = 0, fry = 0, gBudget = 0;
  let orderBudget = 0;
  const queue: Customer[] = [];
  const sold: Partial<Record<ItemId, number>> = {};
  const lost = { ingredient: 0, capacity: 0, seat: 0 };
  const hourlyArrivals = new Array(HOURS).fill(0);
  const hourlySold = new Array(HOURS).fill(0);
  const soldOutAt: Partial<Record<ItemId, number>> = {};
  let revenue = 0;
  let arrived = 0;
  const group = news.group && plan.group ? { ...news.group, made: 0 } : undefined;
  let groupDone = false;
  // 주문 받기: 매장 손님은 바로 빈자리에 가서 앉는다
  const takeOrder = (c: Customer, t: number, byPlayer = false) => {
    c.ordered = true;
    if (!c.eatIn) return;
    c.seat = seats.findIndex((s) => s.state === 'clean');
    Object.assign(seats[c.seat], { state: 'wait', seatedAt: t, until: 0, byPlayer });
  };
  const leave = (c: Customer) => { if (c.seat != null) seats[c.seat].state = 'clean'; }; // 못 먹고 떠난 자리
  const live: Live = { t: 0, seats, queue, ing, revenue: 0, sales: [], left: 0, restocked: false, albas: albas.map(() => null), group: group && { made: 0, qty: group.qty, done: false } };

  for (let t = 0; t < HOURS * 60; t++) {
    const h = Math.floor(t / 60);
    const hour = OPEN_HOUR + h;
    live.t = t; live.sales = []; live.left = 0; live.restocked = false;

    for (const p of pending) if (p.at === t) {
      for (const [it, q] of Object.entries(p.qty) as [ItemId, number][]) ing[it] = (ing[it] ?? 0) + q;
      live.restocked = true;
    }

    // 식사와 청소가 끝난 자리
    for (const s of seats) {
      if (s.state === 'eating' && s.until <= t) s.state = 'dirty';
      if (s.state === 'cleaning' && s.until <= t) { s.state = 'clean'; s.byPlayer = false; }
    }
    // 학생의 행동
    while (ai < actions.length && actions[ai].t <= t) {
      const a = actions[ai++];
      const seat = a.seat != null ? seats[a.seat] : undefined;
      if (a.type === 'order' && playerOrderAt !== t) {
        const c = orderable(queue, seats, t);
        if (c) { takeOrder(c, t, true); playerOrderAt = t; }
      } else if (a.type === 'clean' && seat?.state === 'dirty') { seat.state = 'cleaning'; seat.until = t + PLAYER_CLEAN_MIN; seat.byPlayer = true; }
      else if (a.type === 'pick' && seat?.state === 'ready') seat.byPlayer = true;
      else if (a.type === 'serve' && seat?.state === 'ready') { seat.state = 'eating'; seat.until = t + EAT_MIN; }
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
    // 같은 분에 사장이 먼저 들었다면 요리사가 가져가지 않는다.
    for (const s of seats) {
      if (s.state === 'ready' && !s.byPlayer && s.until <= t) {
        s.state = 'eating';
        s.until = t + EAT_MIN;
      }
    }
    // 알바: 더러운 자리 청소, 아니면 계산대
    let albaCounter = 0;
    albas.forEach((a, i) => {
      if (!on(a.shift, hour)) { live.albas[i] = null; return; }
      if (a.freeAt > t) return;
      const k = seats.findIndex((s) => s.state === 'dirty');
      if (k >= 0) { seats[k].state = 'cleaning'; seats[k].until = t + ALBA.cleanMin; a.freeAt = t + ALBA.cleanMin; live.albas[i] = k; }
      else { albaCounter++; live.albas[i] = 'counter'; }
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
    const grouping = !!group && !groupDone && hour >= group.at && hour < group.due;
    let rate = COOK.baseRate + (grouping ? 0 : staffOn * COOK.staffRate);
    if (owned.includes('tools')) rate *= COOK.toolMult;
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
      accD[d] = (accD[d] ?? 0) + (ORDER_MIX.drinkCrowd / drinks.length * pfD[d]! * crowdMult * shareAt(h)) / 60;
      while (accD[d]! >= 1) { accD[d]! -= 1; queue.push({ menu: d, arrive: t, eatIn: false, ordered: false }); }
    }

    // 알바·요리사는 지금 만들어 줄 수 있는 손님(포장, 또는 빈자리가 있는 매장 손님)의 주문을 받는다 (아래 줄 처리에서)
    const orderRate = rate + (menus.includes('chicken') ? COOK.fryRate : 0);
    orderBudget = Math.min(orderBudget + orderRate / 60, 1 + orderRate / 60);

    // 단체 주문 우선 조리
    if (group && grouping) {
      gBudget += (staffOn * COOK.staffRate) / 60;
      while (gBudget >= 1 && (ing[group.menu] ?? 0) > 0 && group.made < group.qty) { gBudget--; ing[group.menu]!--; group.made++; }
      live.group = { made: group.made, qty: group.qty, done: group.made >= group.qty };
      if (group.made >= group.qty) {
        groupDone = true;
        revenue += group.qty * (plan.prices[group.menu] ?? MENUS[group.menu].base) * group.discount;
      }
    }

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
            if (lost.seat < seatLossCap) { lost.seat++; live.left++; drop(); continue; }
            c.eatIn = false; // 상한을 넘으면 포장해서 감
          } else continue;
        }
      }
      if (!c.ordered) {
        if (t - c.arrive < (albaCounter ? ORDER.walkMin : cookAfter)) continue;
        if (isDrink(c.menu)) takeOrder(c, t); // 음료만 사는 손님은 계산대에서 바로 따라 줌 (주문 받는 시간을 안 씀)
        else if (orderBudget < 1) continue;
        else { orderBudget--; takeOrder(c, t); }
      }
      if (c.seat != null && t - seats[c.seat].seatedAt < ORDER.prepMin) continue;
      const sell = (it: ItemId, price: number) => {
        ing[it]!--;
        if (ing[it] === 0) soldOutAt[it] ??= t;
        sold[it] = (sold[it] ?? 0) + 1;
        revenue += price;
      };
      if (isDrink(c.menu)) { sell(c.menu, plan.prices[c.menu]!); live.sales.push({ menu: c.menu, seat: -1 }); drop(); continue; }
      const fried = c.menu === 'chicken';
      if ((fried ? fry : budget) < 1) continue;
      if (fried) fry--; else budget--;
      sell(c.menu, plan.prices[c.menu]!);
      const d = c.drink && [c.drink, ...drinks].find((x) => (ing[x] ?? 0) > 0); // 고른 음료가 떨어지면 다른 음료, 다 떨어지면 버거만
      if (d) { sell(d, plan.prices[d]! - ORDER_MIX.setDiscount); sets++; }
      hourlySold[h]++;
      if (c.seat == null && day >= MATH_FX.boxFrom) pack += MATH_FX.boxCost[plan.box ?? 0]; // 포장 상자
      live.sales.push({ menu: c.menu, seat: c.seat ?? -1 });
      if (c.seat != null) {
        const seat = seats[c.seat];
        const served = !!skill && skill !== 'idle' && playerFreeAt <= t && !(skill === 'normal' && playerRest);
        if (served) { playerFreeAt = t + PLAYER_ACTION_MIN; playerRest = PLAYER_ACTION_MIN; }
        Object.assign(seat, served ? { state: 'eating', until: t + EAT_MIN } : { state: 'ready', until: t + DELIVER_MIN });
      }
      drop();
    }
    live.revenue = revenue;
    yield live;
  }
  lost.capacity += queue.length; // 문 닫을 때 줄에 남은 손님

  const burgersSold = menus.reduce((n, m) => n + (sold[m] ?? 0), 0);
  for (const s of sides.filter((x) => !isDrink(x))) {
    const want = Math.floor(burgersSold * SIDES[s].rate * (news.sideRate?.[s] ?? 1) * priceFactor(plan.prices[s]!, SIDES[s].base, k));
    const n = Math.min(want, ing[s] ?? 0);
    sold[s] = n;
    ing[s] = (ing[s] ?? 0) - n;
    revenue += n * plan.prices[s]!;
  }

  const cost = planCost(state, plan);
  cost.ingredient += Math.round(restockCost);
  cost.pack = pack;
  revenue = Math.round(revenue);
  const profit = revenue - Object.values(cost).reduce((a, b) => a + b, 0);
  const bonus = burgersSold > 0 && Math.abs(plan.predict - burgersSold) <= burgersSold * PREDICT_BONUS.within ? PREDICT_BONUS.amount : 0;

  return { sold, burgersSold, sets, arrived, lost, waste: { ...ing }, groupDone, revenue, cost, profit, bonus, hourlyArrivals, hourlySold, soldOutAt, owned, tables };
}
