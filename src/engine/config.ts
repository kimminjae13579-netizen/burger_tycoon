// 게임 수치를 한곳에 모은 설정. docs/공식.md 의 표와 같은 값이다. 밸런스 조정은 여기만 고친다.

export const OPEN_HOUR = 10; // 10시~20시
export const HOURS = 10;
export const DAYS = 15;
export const START_CASH = 1_500_000;

// 시간대별 손님 비율 (10시, 11시, ... 19시)
export const HOUR_SHARE = [0.05, 0.08, 0.18, 0.15, 0.06, 0.06, 0.07, 0.10, 0.15, 0.10];

export type MenuId = 'basic' | 'cheese' | 'chicken' | 'bulgogi' | 'shrimp' | 'premium';
export type SideId = 'soda' | 'fries' | 'icecream';
export type ItemId = MenuId | SideId;

export const MENUS: Record<MenuId, { name: string; unlock: number; base: number; cost: number; crowd: number; beef: boolean }> = {
  basic: { name: '기본 버거', unlock: 1, base: 4000, cost: 1500, crowd: 100, beef: true },
  cheese: { name: '치즈 버거', unlock: 3, base: 4500, cost: 1800, crowd: 40, beef: true },
  chicken: { name: '치킨 버거', unlock: 5, base: 5000, cost: 2000, crowd: 40, beef: false },
  bulgogi: { name: '불고기 버거', unlock: 7, base: 5500, cost: 2200, crowd: 40, beef: true },
  shrimp: { name: '새우 버거', unlock: 10, base: 6000, cost: 2500, crowd: 35, beef: false },
  premium: { name: '프리미엄 버거', unlock: 13, base: 8000, cost: 3500, crowd: 25, beef: true },
};

export const SIDES: Record<SideId, { name: string; unlock: number; base: number; cost: number; rate: number }> = {
  soda: { name: '탄산음료', unlock: 8, base: 1500, cost: 400, rate: 0.40 },
  fries: { name: '감자튀김', unlock: 9, base: 2000, cost: 600, rate: 0.35 },
  icecream: { name: '아이스크림', unlock: 9, base: 2000, cost: 700, rate: 0.25 },
};

export const PRICE_K = 1.5; // 가격 반응: 1 − K × (가격 − 기준가) ÷ 기준가
export const PRICE_FACTOR_MAX = 1.6;
export const PRICE_STEP = 500;

export const EAT_IN = 0.4; // 매장에서 먹는 비율
export const TABLES = { day1: 8, min: 4, max: 12, maxInterior: 16, upkeep: 5000 };
export const EAT_MIN = 15;
export const EAT_MIN_SERVED = 10;
export const WAIT_SEAT_MIN = 30; // 자리 기다리다 떠나는 시간
export const WAIT_QUEUE_MIN = 60; // 조리 기다리다 떠나는 시간
export const SEAT_LOSS_CAP = 0.10; // 자리 때문에 떠나는 손님 상한 (그날 예상 손님 대비)

export const COOK = {
  baseRate: 12, baseWage: 80_000,
  staffRate: 10, staffWage: 15_000, staffMax: 2, staffUnlock: 5,
  toolMult: 1.3,
  machineRate: 20, machineCost: 30_000, machineUnlock: 12,
  counterPenalty: 0.8, // 계산대에 아무도 없으면 조리 능력 × 0.8
};
export const ALBA = { wage: 10_000, unlock: 2, max: 2, cleanMin: 5 };
export const PLAYER_ACTION_MIN = 8; // 사장이 걸어가 청소·서빙하는 데 드는 게임 속 시간
export const RENT = 50_000;

export const BULK = [{ min: 100, off: 0.2 }, { min: 50, off: 0.1 }];
export const RESTOCK_MARKUP = 1.2;

export type AdId = 'flyer' | 'online' | 'big';
export const ADS: Record<AdId, { name: string; unlock: number; cost: number; hours: number; perHour: number }> = {
  flyer: { name: '전단지', unlock: 2, cost: 50_000, hours: 4, perHour: 5 },
  online: { name: '온라인', unlock: 4, cost: 120_000, hours: 6, perHour: 8 },
  big: { name: '대형', unlock: 10, cost: 300_000, hours: 10, perHour: 12 },
};

export type UpgradeId = 'tools' | 'interior' | 'box';
export const UPGRADES: Record<UpgradeId, { name: string; unlock: number; cost: number }> = {
  tools: { name: '조리 기구 개선', unlock: 4, cost: 700_000 },
  interior: { name: '인테리어 개선', unlock: 6, cost: 1_000_000 },
  box: { name: '새 포장 상자', unlock: 8, cost: 400_000 },
};
export const INTERIOR_SHOP_MULT = 1.25;
export const BOX_BASE_PLUS = 500;

export const PREDICT_BONUS = { within: 0.1, amount: 20_000 };

export type News = {
  title: string;
  crowd?: number; // 손님 배율
  eatIn?: number; // 매장 비율 바꿈
  beefCost?: number; // 소고기 메뉴 재료비 배율
  evening?: number; // 17~19시 손님 배율
  group?: { menu: MenuId; qty: number; at: number; due: number; discount: number };
  wage?: number; // 시급 배율
  sideRate?: Partial<Record<SideId, number>>;
  adMult?: number;
  ingredientCap?: number;
  machineCost?: number;
  priceK?: number;
  flyerCost?: number;
};

export const NEWS: Record<number, News> = {
  1: { title: '우리 동네 첫 수제버거 가게 개업!' },
  2: { title: '인쇄소 개업 기념, 전단지 광고비 20% 할인', flyerCost: 40_000 },
  3: { title: '하루 종일 폭우', crowd: 0.8, eatIn: 0.25 },
  4: { title: '소고기 가격 상승', beefCost: 1.2 },
  5: { title: '지역 축제 개최', crowd: 1.3 },
  6: { title: '맛집 블로거 방문 예고', evening: 1.5 },
  7: { title: '학교 단체 주문 문의', group: { menu: 'basic', qty: 30, at: 15, due: 17, discount: 0.9 } },
  8: { title: '인건비 상승', wage: 1.1 },
  9: { title: '때 이른 무더위', sideRate: { soda: 1.5, icecream: 1.5 } },
  10: { title: 'SNS 햄버거 열풍', crowd: 1.2, adMult: 1.5 },
  11: { title: '재료 공급 부족', ingredientCap: 80 },
  12: { title: '주방 기계 박람회', machineCost: 0.5 },
  13: { title: '길 건너 경쟁 가게 등장', priceK: 2.0 },
  14: { title: '주말 가족 나들이', sideRate: { soda: 1.5, fries: 1.5, icecream: 1.5 } },
  15: { title: '대규모 지역 행사', crowd: 1.5 },
};
