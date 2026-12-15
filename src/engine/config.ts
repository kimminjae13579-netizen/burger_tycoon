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
  soda: { name: '콜라', unlock: 1, base: 1500, cost: 400, rate: 0.6 }, // 콜라는 rate 대신 ORDER_MIX로 팔린다 (rate는 밸런스 도구의 재료 어림용)
  fries: { name: '감자튀김', unlock: 9, base: 2000, cost: 600, rate: 0.35 },
  icecream: { name: '아이스크림', unlock: 9, base: 2000, cost: 700, rate: 0.25 },
};

export const PRICE_K = 1.5; // 가격 반응: 1 − K × (가격 − 기준가) ÷ 기준가
export const PRICE_FACTOR_MAX = 1.6;
export const PRICE_STEP = 500;

export const EAT_IN = 0.4; // 매장에서 먹는 비율
// 테이블: 처음 8개, unlock일부터 1개씩 사서 늘린다 (한 번 사면 계속, 날마다 드는 돈 없음)
export const TABLES = { start: 8, max: 12, maxInterior: 16, price: 50_000, unlock: 4 };
// 손님이 고르는 것: 버거만 50 · 세트 30 · 콜라만 20 (버거 손님 80 중 30이 세트, 버거 손님 100명당 콜라만 25명)
// 세트 값 = 버거 값 + 콜라 값 − setDiscount. 콜라 값이 비싸면 세트·콜라 손님이 준다.
export const ORDER_MIX = { setShare: 0.375, colaCrowd: 25, setDiscount: 500 };
export const EAT_MIN = 10; // 버거를 받고 먹는 시간
export const DELIVER_MIN = 5; // 내가 안 가져다주면 버거가 나오고 이만큼 뒤에 요리사가 가져다줌
export const WAIT_SEAT_MIN = 30; // 자리 기다리다 떠나는 시간
export const WAIT_QUEUE_MIN = 60; // 조리 기다리다 떠나는 시간
export const SEAT_LOSS_CAP = 0.10; // 자리 때문에 떠나는 손님 상한 (그날 예상 손님 대비)

export const COOK = {
  baseRate: 12, baseWage: 80_000,
  staffRate: 10, staffWage: 15_000, staffMax: 2, staffUnlock: 5,
  toolMult: 1.3,
  machineRate: 20, machineCost: 30_000, machineUnlock: 12,
};
export const ALBA = { wage: 10_000, unlock: 2, max: 2, cleanMin: 5 };
// 주문 받기: 주문을 받은 손님만 조리한다. 학생은 계산대에서 Space 한 번에 1명(게임 속 1분에 최대 1명).
// 계산대에 알바가 서 있으면 조리 속도만큼, 아무도 없으면 요리사가 조리 속도의 cookShare만큼 주문을 받는다.
export const ORDER = { cookShare: 0.8 };
export const PLAYER_ORDER_MIN = 1; // 밸런스 시뮬레이션의 사장이 주문 1명에 쓰는 시간
export const PLAYER_ACTION_MIN = 8; // 사장이 걸어가 청소·서빙하는 데 드는 게임 속 시간
export const PLAYER_CLEAN_MIN = 3; // 영업 화면에서 학생이 자리에 도착한 뒤 치우는 데 드는 게임 속 시간
export const PLAY_SECONDS = 180; // 영업 직접 운영 시간 (실제 3분 = 게임 속 10시간)
export const RENT = 50_000;

export const BULK = [{ min: 100, off: 0.2 }, { min: 50, off: 0.1 }];
// 영업 중 재료 추가 주문: 값 1.2배, 주문하고 30분 뒤 도착
export const RESTOCK = { markup: 1.2, delayMin: 30 };

export type AdId = 'flyer' | 'online' | 'big';
export const ADS: Record<AdId, { name: string; unlock: number; cost: number; hours: number; perHour: number }> = {
  flyer: { name: '전단지', unlock: 3, cost: 50_000, hours: 4, perHour: 5 },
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
  talk: string; // 사장님의 아침 이야기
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
  1: { title: '우리 동네 첫 수제버거 가게 개업!', talk: '드디어 분점 첫날이구나! 오늘은 기본 버거와 콜라로 시작해 보자.' },
  2: { title: '하루 종일 폭우', talk: '비 오는 날엔 손님이 줄고, 포장해 가는 손님이 많지.', crowd: 0.8, eatIn: 0.25 },
  3: { title: '인쇄소 개업 기념, 전단지 광고비 20% 할인', talk: '인쇄소가 새로 생겨서 전단지 광고비가 싸다는구나.', flyerCost: 40_000 },
  4: { title: '소고기 가격 상승', talk: '소고기 값이 올랐다는구나. 소고기 버거 재료비가 비싸질 거야.', beefCost: 1.2 },
  5: { title: '지역 축제 개최', talk: '지역 축제가 열린대. 오늘은 손님이 많을 거야.', crowd: 1.3 },
  6: { title: '맛집 블로거 방문 예고', talk: '저녁에 맛집 블로거가 온다는구나. 저녁 손님이 늘겠지.', evening: 1.5 },
  7: { title: '학교 단체 주문 문의', talk: '학교에서 단체 주문 문의가 왔어. 받을지는 수학 계획서를 풀고 정하렴.', group: { menu: 'basic', qty: 30, at: 15, due: 17, discount: 0.9 } },
  8: { title: '인건비 상승', talk: '인건비가 올랐단다. 직원 시급이 비싸졌어.', wage: 1.1 },
  9: { title: '때 이른 무더위', talk: '벌써 덥구나. 시원한 음료랑 아이스크림이 잘 팔리겠어.', sideRate: { soda: 1.5, icecream: 1.5 } },
  10: { title: 'SNS 햄버거 열풍', talk: 'SNS에서 햄버거가 유행이래. 광고 효과도 더 좋을 거야.', crowd: 1.2, adMult: 1.5 },
  11: { title: '재료 공급 부족', talk: '재료 공급이 부족해서 메뉴마다 80개까지만 살 수 있단다.', ingredientCap: 80 },
  12: { title: '주방 기계 박람회', talk: '주방 기계 박람회 덕분에 자동 조리 기계를 오늘은 싸게 쓸 수 있어.', machineCost: 0.5 },
  13: { title: '길 건너 경쟁 가게 등장', talk: '길 건너에 경쟁 가게가 생겼어. 손님들이 가격을 더 꼼꼼히 볼 거야.', priceK: 2.0 },
  14: { title: '주말 가족 나들이', talk: '주말이라 가족 손님이 많겠구나. 사이드 메뉴를 많이 찾을 거야.', sideRate: { soda: 1.5, fries: 1.5, icecream: 1.5 } },
  15: { title: '대규모 지역 행사', talk: '오늘은 마지막 날, 큰 행사가 있어! 그동안 배운 걸 다 보여 주렴.', crowd: 1.5 },
};
