// 게임 수치를 한곳에 모은 설정. docs/공식.md 의 표와 같은 값이다. 밸런스 조정은 여기만 고친다.

export const OPEN_HOUR = 10; // 10시~20시
export const HOURS = 10;
export const DAYS = 15;
export const START_CASH = 0;

// 시간대별 손님 비율 (10시, 11시, ... 19시)
// 본점의 가격표와 비교 문제는 유지하고, 실제 지점의 기본 방문객만 절반으로 조정한다.
export const VISITOR_SCALE = 0.5;
export const HOUR_SHARE = [0.05, 0.08, 0.18, 0.15, 0.06, 0.06, 0.07, 0.10, 0.15, 0.10];

export type MenuId = 'basic' | 'cheese' | 'chicken' | 'bulgogi' | 'shrimp' | 'premium';
export type SideId = 'soda' | 'cider' | 'fries' | 'icecream';
export const DRINKS: SideId[] = ['soda', 'cider']; // 음료: 세트·음료만 손님 (ORDER_MIX). 감자튀김·아이스크림은 버거 산 손님 × rate
export type ItemId = MenuId | SideId;

export const MENUS: Record<MenuId, { name: string; unlock: number; base: number; cost: number; crowd: number; beef: boolean }> = {
  basic: { name: '기본 버거', unlock: 1, base: 8000, cost: 1800, crowd: 100, beef: true },
  cheese: { name: '치즈 버거', unlock: 2, base: 9000, cost: 2200, crowd: 40, beef: true },
  chicken: { name: '치킨 버거', unlock: 6, base: 10000, cost: 2500, crowd: 40, beef: false },
  bulgogi: { name: '불고기 버거', unlock: 8, base: 11000, cost: 2600, crowd: 40, beef: true },
  shrimp: { name: '새우 버거', unlock: 11, base: 12000, cost: 3000, crowd: 35, beef: false },
  premium: { name: '프리미엄 버거', unlock: 14, base: 16000, cost: 4200, crowd: 35, beef: true },
};

export const SIDES: Record<SideId, { name: string; unlock: number; base: number; cost: number; rate: number }> = {
  soda: { name: '콜라', unlock: 1, base: 3000, cost: 500, rate: 0.6 }, // 음료의 rate는 밸런스 도구의 재료 어림용
  cider: { name: '사이다', unlock: 6, base: 3000, cost: 500, rate: 0.3 },
  fries: { name: '감자튀김', unlock: 10, base: 4000, cost: 700, rate: 0.35 },
  icecream: { name: '아이스크림', unlock: 10, base: 4000, cost: 800, rate: 0.25 },
};

export const PRICE_K = 1.5; // 가격 반응: 1 − K × (가격 − 기준가) ÷ 기준가
export const PRICE_FACTOR_MAX = 1.6;
export const PRICE_STEP = 1000;

export const EAT_IN = 0.4; // 매장에서 먹는 비율
// 테이블: 처음 8개, unlock일부터 1개씩 사서 늘린다 (한 번 사면 계속, 날마다 드는 돈 없음)
export const TABLES = { start: 8, max: 12, price: 50_000, unlock: 3 };
// 손님이 고르는 것: 버거만 50 · 세트 30 · 음료만 20 (버거 손님 80 중 30이 세트, 버거 손님 100명당 음료만 25명)
// 세트 값 = 버거 값 + 음료 값 − setDiscount. 음료 값이 비싸면 세트·음료 손님이 준다. 음료가 둘이면 반씩 고른다.
export const ORDER_MIX = { setShare: 0.375, drinkCrowd: 25, setDiscount: 1000 };
export const EAT_MIN = 10; // 버거를 받고 먹는 시간
export const DELIVER_MIN = 15; // 선반에서 기다릴 수 있는 시간. 지나면 주방 지원
export const SERVICE = {
  directMin: 20, carryMin: 30, // 직접 받은 주문과 들고 있는 음식도 무한정 기다리지 않는다.
  backupCleanMin: 75, // 오래 방치한 테이블의 정리 지원
  assistDay: 8, managerDay: 12, // 한 건 지원 → 반복 지원
  lowStock: 5, recentMin: 60,
};
export const WAIT_SEAT_MIN = 30; // 자리 기다리다 떠나는 시간
export const TAKEOUT_WAIT_MIN = 5; // 포장 음식이 계산대에서 건네주기를 기다리는 최대 시간 (추정)
export const WAIT_QUEUE_MIN = 60; // 조리 기다리다 떠나는 시간
export const SEAT_LOSS_CAP = 0.10; // 자리 때문에 떠나는 손님 상한 (그날 예상 손님 대비)

export const COOK = {
  baseRate: 14, baseWage: 96_000,
  staffRate: 10, staffWage: 18_000, staffMax: 2, staffUnlock: 7,
  fryRate: 12, // 치킨 버거는 튀김기가 따로 튀긴다 (주방 능력을 쓰지 않음)
};
export const ALBA = { wage: 12_000, unlock: 4, max: 5,
   cleanMin: 5, serveMin: 5, taskMin: 1 }; // taskMin: 알바가 일 하나(서빙·치우기)에 드는 시간, 끝나면 바로 다음 일. serveMin: 음식이 나온 뒤 알바가 가져가기 전 기다리는 시간
// 주문 받기: 주문을 받은 손님만 조리한다. 학생은 계산대에서 Space 한 번에 1명(게임 속 1분에 최대 1명).
export const ORDER = {
  walkMin: 2, // 문에서 계산대까지
  prepMin: 8, // 주문 후 자리에 앉고 버거가 나오기까지 걸리는 최소 시간
};
export const PLAYER_ORDER_MIN = 1; // 밸런스 시뮬레이션의 사장이 주문 1명에 쓰는 시간
export const PLAYER_ACTION_MIN = 6; // 사장이 걸어가 청소·서빙하는 데 드는 게임 속 시간
export const PLAYER_CLEAN_MIN = 2; // 영업 화면에서 학생이 자리에 도착한 뒤 치우는 데 드는 게임 속 시간
export const PLAY_SECONDS = 300; // 영업 직접 운영 시간 (실제 5분 = 게임 속 10시간)
export const RENT = 60_000; // 비용은 2026-12-21 선생님 결정으로 약 1.2배 (수학 답이 정수가 되게 맞춤)
// 영업 계획서 결정의 효과 (docs/공식.md). 상자: 9일부터 포장 손님 1명마다 겉넓이 × 1원 (가·나·다),
// 아이스크림: 10일부터 재료비 = 부피(π 앞 수) × 10원 (3단·2단·1단), 시식: 8일 버거 1개 = 8조각, 맛본 손님(최대 40명)의 절반이 불고기 손님으로,
// 광고 대상: 12일 맞으면 광고 효과 adHit배, 틀리면 adMiss배. 수치는 추정 (측정 아님)
export const MATH_FX = {
  boxFrom: 9, boxCost: [520, 576, 408], coneFrom: 10, coneCost: [320, 360],
  sampleDay: 8, samplePieces: 8, sampleMax: 40, sampleBack: 0.5, adDay: 12, adHit: 1.3, adMiss: 0.7,
};

export const BULK = [{ min: 100, off: 0.2 }, { min: 50, off: 0.1 }];
// 영업 중 재료 추가 주문: 값 1.2배, 주문하고 30분 뒤 도착
export const RESTOCK = { markup: 1.2, delayMin: 30 };

export type AdId = 'flyer' | 'online' | 'big';
// perHour: 5일(처음 광고하는 날) 1시간에 늘어나는 손님. range: AD_RANGE_DAY부터는 날마다 이 사이에서 정해지고 학생은 미리 모른다.
// 버거 1개 2,500원 남는다고 보면 전단지는 가장 적게 와도 이득, 온라인·대형은 손해~이득 (선생님 결정, 2026-12-17)
export const ADS: Record<AdId, { name: string; unlock: number; cost: number; hours: number; perHour: number; range: [number, number] }> = {
  flyer: { name: '전단지', unlock: 5, cost: 118_000, hours: 4, perHour: 5, range: [5, 7] },
  online: { name: '온라인', unlock: 5, cost: 366_000, hours: 6, perHour: 8, range: [6, 10] },
  big: { name: '대형', unlock: 12, cost: 936_000, hours: 10, perHour: 12, range: [10, 14] },
};
export const AD_RANGE_DAY = 6;

export type UpgradeId = 'box'; // 조리 기구 개선(70만 원)은 선생님 결정으로 뺐다 (2026-12-17)
export const UPGRADES: Record<UpgradeId, { name: string; unlock: number; cost: number; effect: string }> = {
  box: { name: '새 포장 상자', unlock: 9, cost: 400_000, effect: '버거를 팔 때마다 손님이 1,000원씩 더 내요. 손님 수는 그대로예요. 한 번 사면 되돌릴 수 없어요.' },
};
export const BOX_BASE_PLUS = 1000; // 새 포장 상자를 사면 버거 1개마다 손님이 더 내는 돈

// 영업 계획서 지원금 (문항마다): 처음에 맞히면 [0], 한 번 틀리고 맞히면 [1], 그 뒤로는 0원. 오늘 영업에 쓰이는 문항(decides)은 채점을 숨기고 보고서에서 준다
export const MATH_BONUS = [20_000, 10_000];
export const MATH_SHOW_AFTER = 5; // 정답 문항을 이만큼 틀리면 정답을 보여 준다 (그 답을 넣고 확인해야 넘어간다)

export type News = {
  title: string;
  talk: string; // 본점 매니저의 아침 이야기
  crowd?: number; // 손님 배율
  eatIn?: number; // 매장 비율 바꿈
  beefCost?: number; // 소고기 메뉴 재료비 배율
  evening?: number; // 17~19시 손님 배율
  group?: { from: string; menu: MenuId; qty: number; at: number; due: number; discount: number }; // 영업 중 at시에 갑자기 들어오는 단체 주문 (받기/거절)
  wage?: number; // 시급 배율
  sideRate?: Partial<Record<SideId, number>>;
  adMult?: number;
  ingredientCap?: number;
  fee?: { menu: MenuId; name: string; cost: number }; // 그 메뉴를 팔면 그날 드는 돈
  priceK?: number;
  flyerCost?: number;
};

// 날짜별 해금과 수학은 docs/기획서.md 15일 표 (선생님 표, 2026-12-15)
export const NEWS: Record<number, News> = {
  1: { title: '우리 동네 첫 수제버거 가게 개업!', talk: '오늘은 본점의 절반 정도가 올 거예요. 계산대 안쪽에서 Space로 한 명씩 주문을 받아요.' },
  2: { title: '하루 종일 폭우', talk: '비 오는 날엔 손님이 줄어요.', crowd: 0.8 },
  3: { title: '소고기 가격 상승', talk: '소고기 값이 올랐대요. 소고기 버거 재료비가 비싸질 거예요.', beefCost: 1.2 },
  4: { title: '맛집 블로거 저녁 방문 예고', talk: '저녁에 맛집 블로거가 온대요. 저녁 손님이 늘겠죠?', evening: 1.5 },
  5: { title: '오늘부터 광고를 할 수 있어요', talk: '오늘부터 광고를 할 수 있어요. 전단지와 온라인 광고 중 골라 보세요.' },
  6: { title: '치킨 버거 출시, 튀김기 대여', talk: '치킨 버거를 팔려면 오늘 튀김기를 빌려야 해요. 대여비가 드니 잘 따져 보세요.', fee: { menu: 'chicken', name: '튀김기 대여', cost: 142_500 } },
  7: { title: '직원을 둘 수 있어요', talk: '오늘부터 직원을 둘 수 있어요. 영업 중에 무슨 일이 생길지도 몰라요.', group: { from: '학교', menu: 'basic', qty: 30, at: 15, due: 17, discount: 0.9 } },
  8: { title: '불고기 버거 시식 행사', talk: '불고기 버거가 나왔어요. 시식 행사로 손님들께 맛을 보여 드려요.' },
  9: { title: '포장 손님 증가', talk: '요즘 포장해 가는 손님이 많대요. 포장 상자가 중요해졌어요.', eatIn: 0.25, group: { from: '동네 회사', menu: 'cheese', qty: 40, at: 13, due: 15, discount: 0.9 } },
  10: { title: '때 이른 무더위', talk: '벌써 덥네요. 시원한 음료랑 아이스크림이 잘 팔리겠어요.', sideRate: { soda: 1.5, cider: 1.5, icecream: 1.5 } },
  11: { title: '길 건너 경쟁 가게 등장', talk: '길 건너에 경쟁 가게가 생겼어요. 손님들이 가격을 더 꼼꼼히 볼 거예요.', priceK: 2.0, group: { from: '학원', menu: 'bulgogi', qty: 30, at: 16, due: 19, discount: 0.9 } },
  12: { title: 'SNS 햄버거 열풍', talk: 'SNS에서 햄버거가 유행이래요. 광고 효과도 더 좋을 거예요.', crowd: 1.2, adMult: 1.5 },
  13: { title: '인건비 상승', talk: '인건비가 올랐어요. 알바와 직원 시급이 비싸졌어요.', wage: 1.1 },
  14: { title: '지역 축제 개최', talk: '지역 축제가 열린대요. 오늘은 손님이 많을 거예요.', crowd: 1.3, group: { from: '축제 본부', menu: 'bulgogi', qty: 50, at: 14, due: 17, discount: 0.85 } },
  15: { title: '대규모 지역 행사', talk: '오늘은 마지막 날, 큰 행사가 있어요! 그동안 배운 걸 다 보여 주세요.', crowd: 1.5, group: { from: '행사 본부', menu: 'premium', qty: 60, at: 15, due: 18, discount: 0.85 } },
};
