// 하루 영업 계산. 같은 입력이면 항상 같은 결과 (무작위 없음). 게임 속 1분 단위로 진행한다.
import {
  ADS, ALBA, BOX_BASE_PLUS, BULK, COOK, EAT_IN, EAT_MIN, EAT_MIN_SERVED, HOURS, HOUR_SHARE, INTERIOR_SHOP_MULT,
  MENUS, NEWS, OPEN_HOUR, PLAYER_ACTION_MIN, PREDICT_BONUS, PRICE_FACTOR_MAX, PRICE_K, RENT, RESTOCK_MARKUP,
  SEAT_LOSS_CAP, SIDES, TABLES, UPGRADES, WAIT_QUEUE_MIN, WAIT_SEAT_MIN,
} from './config.ts';
import type { AdId, ItemId, MenuId, SideId, UpgradeId } from './config.ts';

export type Shift = { from: number; to: number }; // 시각(10~20), from ≤ 시각 < to 동안 근무
export type Plan = {
  prices: Partial<Record<ItemId, number>>; // 값을 적은 메뉴만 판다
  qty: Partial<Record<ItemId, number>>;
  restock?: { at: number; qty: Partial<Record<ItemId, number>> };
  albas: Shift[];
  staff: Shift[];
  ads: { type: AdId; at: number }[];
  buy: UpgradeId[];
  machine?: Shift;
  tables: number;
  group?: boolean;
  predict: number; // 예상 버거 판매량
};
// shortcut: 사장의 움직임을 3가지 습관으로 흉내 낸다. 실제 게임에서는 학생의 행동 기록으로 바꾼다.
export type Skill = 'busy' | 'normal' | 'idle';
export type ShopState = { day: number; cash: number; owned: UpgradeId[] };

export type DayResult = {
  sold: Partial<Record<ItemId, number>>;
  burgersSold: number;
  arrived: number;
  lost: { ingredient: number; capacity: number; seat: number };
  waste: Partial<Record<ItemId, number>>;
  groupDone: boolean;
  revenue: number;
  cost: { ingredient: number; fixed: number; labor: number; ads: number; machine: number; tables: number; upgrades: number };
  profit: number;
  bonus: number;
  hourlyArrivals: number[];
  owned: UpgradeId[];
};

const on = (s: Shift | undefined, hour: number) => !!s && s.from <= hour && hour < s.to;
const hoursOf = (s: Shift) => Math.max(0, Math.min(s.to, OPEN_HOUR + HOURS) - Math.max(s.from, OPEN_HOUR));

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
export function unitCost(item: ItemId, day: number): number {
  const news = NEWS[day] ?? { title: '' };
  if (item in MENUS) {
    const m = MENUS[item as MenuId];
    return m.cost * (m.beef && news.beefCost ? news.beefCost : 1);
  }
  return SIDES[item as SideId].cost;
}
export function bulkOff(qty: number): number {
  return BULK.find((b) => qty >= b.min)?.off ?? 0;
}

type Customer = { menu: MenuId; arrive: number; eatIn: boolean };
type Seat = { state: 'clean' | 'busy' | 'dirty' | 'cleaning'; until: number };
type Worker = { shift: Shift; freeAt: number };

export function simulateDay(state: ShopState, plan: Plan, skill: Skill): DayResult {
  const day = state.day;
  const news = NEWS[day] ?? { title: '' };
  const owned = [...state.owned];
  let upgradeCost = 0;
  for (const u of plan.buy) {
    if (!owned.includes(u) && UPGRADES[u].unlock <= day) { owned.push(u); upgradeCost += UPGRADES[u].cost; }
  }
  const k = news.priceK ?? PRICE_K;
  const shopMult = owned.includes('interior') ? INTERIOR_SHOP_MULT : 1;
  const crowdMult = (news.crowd ?? 1) * shopMult;
  const menus = unlockedMenus(day).filter((m) => plan.prices[m] != null);
  const sides = unlockedSides(day).filter((s) => plan.prices[s] != null);
  const cap = news.ingredientCap ?? Infinity;

  // 재료 (구매 상한, 대량 할인)
  const ing: Partial<Record<ItemId, number>> = {};
  let ingredientCost = 0;
  for (const it of [...menus, ...sides]) {
    const q = Math.min(cap, Math.max(0, Math.floor(plan.qty[it] ?? 0)));
    ing[it] = q;
    ingredientCost += q * unitCost(it, day) * (1 - bulkOff(q));
  }

  // 메뉴별 손님 수 (하루)
  const demand: Partial<Record<MenuId, number>> = {};
  const pf: Partial<Record<MenuId, number>> = {};
  let crowdSum = 0;
  for (const m of menus) crowdSum += MENUS[m].crowd;
  for (const m of menus) {
    pf[m] = priceFactor(plan.prices[m]!, basePrice(m, owned), k);
    demand[m] = MENUS[m].crowd * pf[m]! * crowdMult;
  }
  const adPerHour = (hour: number) => {
    let n = 0;
    for (const a of plan.ads) if (ADS[a.type].unlock <= day && a.at <= hour && hour < a.at + ADS[a.type].hours) n += ADS[a.type].perHour;
    return n * (news.adMult ?? 1);
  };
  const shareAt = (h: number) => HOUR_SHARE[h] * (news.evening && h >= 7 && h <= 9 ? news.evening : 1);
  let expectedTotal = 0;
  for (let h = 0; h < HOURS; h++) {
    for (const m of menus) {
      expectedTotal += demand[m]! * shareAt(h) + (adPerHour(OPEN_HOUR + h) * MENUS[m].crowd / crowdSum) * pf[m]! * crowdMult;
    }
  }
  const seatLossCap = Math.floor(expectedTotal * SEAT_LOSS_CAP);

  const maxTables = owned.includes('interior') ? TABLES.maxInterior : TABLES.max;
  const tables = day === 1 ? TABLES.day1 : Math.min(maxTables, Math.max(TABLES.min, Math.floor(plan.tables)));
  const seats: Seat[] = Array.from({ length: tables }, () => ({ state: 'clean' as const, until: 0 }));
  const albas: Worker[] = day >= ALBA.unlock ? plan.albas.slice(0, ALBA.max).map((s) => ({ shift: s, freeAt: 0 })) : [];
  const staff = day >= COOK.staffUnlock ? plan.staff.slice(0, COOK.staffMax) : [];
  const machine = day >= COOK.machineUnlock ? plan.machine : undefined;
  const eatInRate = news.eatIn ?? EAT_IN;

  let playerFreeAt = 0;
  let playerResting = false; // normal 습관: 일 하나 끝내면 한 번 쉼
  const acc: Partial<Record<MenuId, number>> = {};
  let accEat = 0;
  let budget = 0;
  const queue: Customer[] = [];
  const sold: Partial<Record<ItemId, number>> = {};
  const lost = { ingredient: 0, capacity: 0, seat: 0 };
  const hourlyArrivals = new Array(HOURS).fill(0);
  let revenue = 0;
  let arrived = 0;
  const group = news.group && plan.group ? { ...news.group, made: 0 } : undefined;
  let groupDone = false;

  for (let t = 0; t < HOURS * 60; t++) {
    const h = Math.floor(t / 60);
    const hour = OPEN_HOUR + h;

    if (plan.restock && t === (plan.restock.at - OPEN_HOUR) * 60) {
      for (const it of [...menus, ...sides]) {
        const q = Math.min(cap, Math.max(0, Math.floor(plan.restock.qty[it] ?? 0)));
        ing[it] = (ing[it] ?? 0) + q;
        ingredientCost += q * unitCost(it, day) * RESTOCK_MARKUP;
      }
    }

    // 자리: 다 먹으면 더러워짐, 청소 끝나면 깨끗
    for (const s of seats) {
      if (s.state === 'busy' && s.until <= t) s.state = 'dirty';
      if (s.state === 'cleaning' && s.until <= t) s.state = 'clean';
    }
    // 알바: 더러운 자리 청소, 아니면 계산대
    let counter = false;
    for (const a of albas) {
      if (!on(a.shift, hour) || a.freeAt > t) continue;
      const dirty = seats.find((s) => s.state === 'dirty');
      if (dirty) { dirty.state = 'cleaning'; dirty.until = t + ALBA.cleanMin; a.freeAt = t + ALBA.cleanMin; }
      else counter = true;
    }
    // 사장
    // busy: 쉬지 않고 청소, 할 일 없으면 계산대 / normal: 일 하나 끝내면 한 번 딴짓 / idle: 아무것도 안 함
    if (skill !== 'idle' && playerFreeAt <= t) {
      if (skill === 'normal' && playerResting) { playerResting = false; playerFreeAt = t + PLAYER_ACTION_MIN; }
      else {
        const dirty = seats.find((s) => s.state === 'dirty');
        if (dirty) {
          dirty.state = 'cleaning'; dirty.until = t + PLAYER_ACTION_MIN; playerFreeAt = t + PLAYER_ACTION_MIN;
          playerResting = true;
        } else counter = true;
      }
    }

    // 조리 능력 (분당)
    let rate = COOK.baseRate + staff.filter((s) => on(s, hour)).length * COOK.staffRate + (on(machine, hour) ? COOK.machineRate : 0);
    if (owned.includes('tools')) rate *= COOK.toolMult;
    if (!counter) rate *= COOK.counterPenalty;
    budget = Math.min(budget + rate / 60, 1 + rate / 60);

    // 손님 도착
    for (const m of menus) {
      const perHour = demand[m]! * shareAt(h) + (adPerHour(hour) * MENUS[m].crowd / crowdSum) * pf[m]! * crowdMult;
      acc[m] = (acc[m] ?? 0) + perHour / 60;
      while (acc[m]! >= 1) {
        acc[m]! -= 1;
        accEat += eatInRate;
        const eatIn = accEat >= 1;
        if (eatIn) accEat -= 1;
        queue.push({ menu: m, arrive: t, eatIn });
        arrived++;
        hourlyArrivals[h]++;
      }
    }

    // 단체 주문 우선 조리
    if (group && !groupDone && hour >= group.at && hour < group.due) {
      while (budget >= 1 && (ing[group.menu] ?? 0) > 0 && group.made < group.qty) { budget--; ing[group.menu]!--; group.made++; }
      if (group.made >= group.qty) {
        groupDone = true;
        revenue += group.qty * (plan.prices[group.menu] ?? 0) * group.discount;
      }
    }

    // 줄 처리
    for (let i = 0; i < queue.length; i++) {
      const c = queue[i];
      const drop = () => { queue.splice(i, 1); i--; };
      if ((ing[c.menu] ?? 0) <= 0) { lost.ingredient++; drop(); continue; }
      if (t - c.arrive > WAIT_QUEUE_MIN) { lost.capacity++; drop(); continue; }
      let seat: Seat | undefined;
      if (c.eatIn) {
        seat = seats.find((s) => s.state === 'clean');
        if (!seat) {
          if (t - c.arrive > WAIT_SEAT_MIN) {
            if (lost.seat < seatLossCap) { lost.seat++; drop(); continue; }
            c.eatIn = false; // 상한을 넘으면 포장해서 감
          } else continue;
        }
      }
      if (budget < 1) continue;
      budget--;
      ing[c.menu]!--;
      sold[c.menu] = (sold[c.menu] ?? 0) + 1;
      revenue += plan.prices[c.menu]!;
      if (c.eatIn && seat) {
        const served = skill !== 'idle' && playerFreeAt <= t && !(skill === 'normal' && playerResting);
        if (served) { playerFreeAt = t + PLAYER_ACTION_MIN; playerResting = true; }
        seat.state = 'busy';
        seat.until = t + (served ? EAT_MIN_SERVED : EAT_MIN);
      }
      drop();
    }
  }
  lost.capacity += queue.length; // 문 닫을 때 줄에 남은 손님

  const burgersSold = menus.reduce((n, m) => n + (sold[m] ?? 0), 0);
  for (const s of sides) {
    const want = Math.floor(burgersSold * SIDES[s].rate * (news.sideRate?.[s] ?? 1) * priceFactor(plan.prices[s]!, SIDES[s].base, k));
    const n = Math.min(want, ing[s] ?? 0);
    sold[s] = n;
    ing[s] = (ing[s] ?? 0) - n;
    revenue += n * plan.prices[s]!;
  }

  const wage = news.wage ?? 1;
  const labor = albas.reduce((n, a) => n + hoursOf(a.shift) * ALBA.wage * wage, 0)
    + staff.reduce((n, s) => n + hoursOf(s) * COOK.staffWage * wage, 0);
  const machineCost = machine ? hoursOf(machine) * COOK.machineCost * (news.machineCost ?? 1) : 0;
  const adsCost = plan.ads.filter((a) => ADS[a.type].unlock <= day)
    .reduce((n, a) => n + (a.type === 'flyer' && news.flyerCost ? news.flyerCost : ADS[a.type].cost), 0);
  const cost = {
    ingredient: Math.round(ingredientCost),
    fixed: COOK.baseWage + RENT,
    labor: Math.round(labor),
    ads: adsCost,
    machine: Math.round(machineCost),
    tables: tables * TABLES.upkeep,
    upgrades: upgradeCost,
  };
  revenue = Math.round(revenue);
  const profit = revenue - Object.values(cost).reduce((a, b) => a + b, 0);
  const bonus = burgersSold > 0 && Math.abs(plan.predict - burgersSold) <= burgersSold * PREDICT_BONUS.within ? PREDICT_BONUS.amount : 0;

  return { sold, burgersSold, arrived, lost, waste: { ...ing }, groupDone, revenue, cost, profit, bonus, hourlyArrivals, owned };
}
