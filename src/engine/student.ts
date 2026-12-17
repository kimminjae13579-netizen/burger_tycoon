// 자동으로 계획을 쓰는 학생 (밸런스 시뮬레이션 tools/balance.ts 와 개발용 ?day=N 바로 가기가 같이 쓴다)
import { ADS, ALBA, COOK, MENUS, NEWS, SIDES, TABLES, UPGRADES, VISITOR_SCALE } from './config.ts';
import type { AdId, ItemId, MenuId, UpgradeId } from './config.ts';
import { basePrice, unlockedMenus, unlockedSides } from './day.ts';
import type { DayResult, Plan, Shift, ShopState, Skill } from './day.ts';

export const FULL: Shift = { from: 10, to: 20 };
export const round500 = (x: number) => Math.max(500, Math.round(x / 500) * 500);
export const items = (day: number): ItemId[] => [...unlockedMenus(day), ...unlockedSides(day)];
export const unlockedAds = (day: number) => (Object.keys(ADS) as AdId[]).filter((a) => ADS[a].unlock <= day);
export const unlockedUpgrades = (s: ShopState) => (Object.keys(UPGRADES) as UpgradeId[]).filter((u) => UPGRADES[u].unlock <= s.day && !s.owned.includes(u));
export const maxTables = (_s: ShopState) => TABLES.max;

// ---------- 중간 학생: 영수증을 보고 하나씩 고친다 ----------
export function middlePlan(s: ShopState, _k: Skill, prev?: DayResult, pp?: Plan): Plan {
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
    const expect = it in MENUS ? VISITOR_SCALE * MENUS[it as MenuId].crowd * (news.crowd ?? 1) : burgers * SIDES[it as keyof typeof SIDES].rate;
    qty[it] = Math.ceil(y == null ? expect : Math.max(1, y) * ((prev!.waste[it] ?? 0) === 0 ? 1.2 : 1.1));
    if (it in MENUS) burgers += qty[it]!;
  }
  if (news.group) qty.basic = (qty.basic ?? 0) + news.group.qty;
  let staffN = pp?.staff.length ?? 0;
  if (s.day >= COOK.staffUnlock && prev) staffN = prev.lost.capacity > 10 ? Math.min(2, staffN + 1) : prev.lost.capacity === 0 ? Math.max(0, staffN - 1) : staffN;
  let tables = pp?.tables ?? 8;
  if (prev) tables = prev.lost.seat > 3 ? tables + 2 : prev.lost.seat === 0 ? Math.max(6, tables - 1) : tables;
  const buy = unlockedUpgrades(s).filter((u) => s.cash >= UPGRADES[u].cost + 500_000).slice(0, 1); // 여유 있을 때 하나씩
  const ads = unlockedAds(s.day).includes('online') && prev && prev.lost.capacity < 5 ? [{ type: 'online' as AdId, at: 14 }] : [];
  return {
    prices, qty, ads, buy,
    albas: s.day >= ALBA.unlock ? [FULL] : [], staff: Array(staffN).fill(FULL),
    tables: Math.min(maxTables(s), tables), group: !!news.group, predict: Math.round(burgers * 0.9),
  };
}

