// 본점 매니저 대화 내용 (글만 고치면 화면에 바로 반영). 정답을 알려 주지 않고, 생각할 거리를 묻는다. 나(가게 주인)를 '사장님'이라 부르며 존댓말.
// 계획서 위에 대화창을 띄우고 focus(화면의 data-coach 이름)를 빨간 점선으로 가리킨다. 나머지는 흐리게 (src/guide.tsx)
// 영업 준비: tab = 그 탭을 열고 가리킴
export type CoachStep = { tab: 'menu' | 'ing' | 'people' | 'ads' | 'shop' | 'predict'; text: string; focus?: string };
// 영업 계획서: q = 몇 번 문제를 열지 (0부터, 'pin' = 답이 오늘 장사에 들어가는 문제)
export type MathTip = { text: string; focus: 'qcard' | 'pin' | 'answer'; q: number | 'pin' };

// 영업 준비를 처음 열 때 생각해 볼 것 (매일)
export const THINK_PLAN: Record<number, CoachStep[]> = {
  1: [
    { tab: 'menu', focus: 'form', text: '첫날이라 손님이 얼마나 올지 아무도 몰라요. 그래도 가격과 재료 수는 정해야겠죠?' },
    { tab: 'ing', focus: 'ing-soda', text: '손님은 버거만, 콜라만, 또는 세트로 사요. 콜라는 몇 개 준비할까요?' },
    { tab: 'menu', focus: 'row-basic', text: '기본 버거 가격은 영업 계획서에서 답한 값으로 정해졌어요. 그 가격에 손님이 얼마나 올지 생각하며 재료를 사 보세요.' },
  ],
  2: [
    { tab: 'ing', focus: 'form', text: '어제 보고서를 떠올려 볼까요? 재료가 남았나요, 모자랐나요?' },
    { tab: 'ing', focus: 'form', text: '비가 오면 손님이 줄어요. 어제만큼 재료를 사도 될까요?' },
    { tab: 'ing', focus: 'ing-cheese', text: '치즈 버거 가격은 영업 계획서에서 답한 값으로 정해졌어요. 치즈 버거 재료는 몇 개 살까요?' },
  ],
  3: [
    { tab: 'shop', focus: 'tables', text: '테이블은 영업 계획서에서 답한 개수만큼 사요. 자리가 늘면 점심 손님을 더 받을 수 있어요.' },
    { tab: 'shop', focus: 'up-tools', text: '조리 기구를 개선하면 버거를 더 빨리 만들어요. 70만 원을 쓸 만할까요?' },
    { tab: 'ing', focus: 'ing-basic', text: '소고기 값이 올라서 기본·치즈 버거 재료비가 비싸졌어요.' },
  ],
  4: [
    { tab: 'people', focus: 'timeline', text: '알바 1명은 영업 계획서에서 답한 시간에 일해요. 그 시간에 손님이 정말 많은지 오른쪽 시간표에서 보세요.' },
    { tab: 'ing', focus: 'form', text: '맛집 블로거 덕분에 저녁 손님이 늘 거래요. 저녁 재료도 넉넉할까요?' },
  ],
  5: [
    { tab: 'ads', focus: 'form', text: '오늘부터 광고를 할 수 있어요. 전단지는 20% 할인 중이에요.' },
    { tab: 'ads', focus: 'form', text: '광고는 영업 계획서에서 고른 것을 해요. 몇 시에 시작하면 늘어난 손님을 다 받을 수 있을까요?' },
  ],
  6: [
    { tab: 'ing', focus: 'ing-chicken', text: '치킨 버거를 팔지는 영업 계획서에서 정했어요. 판다면 치킨 버거 재료를 몇 개 살까요?' },
    { tab: 'ing', focus: 'ing-cider', text: '사이다도 새로 나왔어요. 음료 손님은 콜라와 사이다를 반씩 골라요.' },
  ],
  7: [
    { tab: 'people', focus: 'staff', text: '오늘부터 직원을 둘 수 있어요. 직원은 버거를 만들어 주지만 시급이 알바보다 비싸요.' },
    { tab: 'menu', focus: 'group', text: '직원은 영업 계획서에서 답한 수만큼 15~17시에 일해요. 그 손으로 단체 주문 30개를 받을까요?' },
  ],
  8: [
    { tab: 'ing', focus: 'ing-bulgogi', text: '시식 버거도 불고기 재료로 만들어요. 시식 버거 수만큼 불고기 재료를 더 사야 해요.' },
    { tab: 'menu', focus: 'form', text: '오늘은 시식 행사만 있고 특별한 일은 없어요. 지금까지 배운 걸 모두 써 보세요.' },
  ],
  9: [
    { tab: 'menu', focus: 'form', text: '포장 손님이 많은 날이에요. 테이블이 덜 붐비겠죠?' },
    { tab: 'shop', focus: 'up-box', text: '포장 손님마다 영업 계획서에서 고른 상자를 써요. 새 포장 상자 개선을 사면 포장 손님이 더 와요. 40만 원을 쓸 만할까요?' },
  ],
  10: [
    { tab: 'ing', focus: 'form', text: '무더위라 음료와 아이스크림이 1.5배 더 팔린대요. 재료를 넉넉히 준비할까요?' },
    { tab: 'menu', focus: 'form', text: '감자튀김과 아이스크림이 새로 나왔어요.' },
  ],
  11: [
    { tab: 'menu', focus: 'form', text: '근처에 경쟁 가게가 생겼어요. 오늘은 값을 올리면 손님이 평소보다 더 많이 줄어요.' },
    { tab: 'menu', focus: 'row-shrimp', text: '새우 버거 가격은 영업 계획서에서 고른 대푯값으로 정해졌어요.' },
  ],
  12: [
    { tab: 'ads', focus: 'form', text: 'SNS에서 우리 가게가 화제예요! 손님이 늘고 광고 효과도 1.5배래요.' },
    { tab: 'ads', focus: 'form', text: '대형 광고가 새로 생겼어요. 비싸지만 오래 가요.' },
  ],
  13: [
    { tab: 'people', focus: 'form', text: '인건비가 10% 올랐어요. 알바와 직원을 꼭 필요한 시간에만 부르면 좋겠죠?' },
    { tab: 'people', focus: 'timeline', text: '점심 손님 비율을 떠올리며 근무 시간을 정해 보세요.' },
  ],
  14: [
    { tab: 'menu', focus: 'row-premium', text: '지역 축제라 손님이 1.3배 와요. 프리미엄 버거도 새로 나왔어요.' },
    { tab: 'ing', focus: 'ing-premium', text: '프리미엄 버거 재료는 영업 계획서에서 답한 개수만큼 사요. 가격은 여기서 정해요.' },
  ],
  15: [
    { tab: 'menu', focus: 'form', text: '마지막 날이에요! 손님이 1.5배 오는 대규모 행사가 있어요.' },
    { tab: 'predict', focus: 'predict', text: '지금까지의 기록을 떠올려 보고, 가장 좋은 계획을 세워 보세요.' },
  ],
};

// 영업 계획서를 처음 열 때 생각해 볼 것 (매일)
export const THINK_MATH: Record<number, MathTip[]> = {
  1: [
    { focus: 'qcard', q: 'pin', text: '가격에 따라 손님이 얼마나 오는지 보고 따져 봐요.' },
    { focus: 'pin', q: 'pin', text: '답 칸 아래에 이런 안내가 있는 문제는 사장님 답이 오늘 장사에 그대로 들어가요. 잘 따져 보세요!' },
    { focus: 'answer', q: 0, text: '가게에 들어오는 돈은 +, 나가는 돈은 −로 생각해 보세요. 부호를 붙여 모두 더하면 순이익이에요.' },
  ],
  2: [
    { focus: 'qcard', q: 0, text: '오늘은 새로 나온 치즈 버거의 가격을 따져 봐요.' },
    { focus: 'qcard', q: 0, text: '줄어든 것은 −로, 몇 배인지는 소수로 나타내 보세요.' },
  ],
  3: [
    { focus: 'qcard', q: 0, text: '오늘은 테이블 수와 매출의 관계를 그래프로 그려 봐요.' },
    { focus: 'qcard', q: 0, text: 'x가 2배, 3배가 되면 y도 2배, 3배가 되는 관계, 기억나세요?' },
  ],
  4: [
    { focus: 'qcard', q: 0, text: '오늘부터 알바를 부를 수 있어요. 언제 부를지 그래프를 보고 따져 봐요.' },
  ],
  5: [
    { focus: 'qcard', q: 0, text: '광고비를 쓰면 손님이 늘어요. 광고비를 벌려면 손님이 몇 명 더 와야 할지, 방정식으로 따져 봐요.' },
  ],
  6: [
    { focus: 'qcard', q: 0, text: '치킨 버거를 팔려면 튀김기를 빌려야 해요. 몇 개를 팔아야 본전인지 따져 봐요.' },
  ],
  7: [
    { focus: 'qcard', q: 0, text: '사람이 늘면 버거를 만드는 시간이 어떻게 바뀔까요? 반비례를 떠올려 보세요.' },
  ],
  8: [
    { focus: 'qcard', q: 0, text: '불고기 버거 시식 행사를 해요. 둥근 버거를 부채꼴로 잘라 봐요.' },
  ],
  9: [
    { focus: 'qcard', q: 0, text: '포장 손님이 많은 날이에요. 포장 상자의 겉넓이를 비교해 봐요.' },
  ],
  10: [
    { focus: 'qcard', q: 0, text: '무더위라 아이스크림이 잘 팔릴 거예요. 구의 부피로 재료를 따져 봐요.' },
  ],
  11: [
    { focus: 'qcard', q: 0, text: '새우 버거 가격을 정하려고 손님들에게 물어봤어요. 대푯값으로 정리해 봐요.' },
  ],
  12: [
    { focus: 'qcard', q: 0, text: '광고를 누구에게 할까요? 손님 나이를 줄기와 잎 그림으로 정리해 봐요.' },
  ],
  13: [
    { focus: 'qcard', q: 0, text: '손님 수가 다른 두 가게를 비교하려면 어떻게 할까요? 상대도수를 떠올려 보세요.' },
  ],
  14: [
    { focus: 'qcard', q: 0, text: '프리미엄 버거를 살 손님이 얼마나 될까요? 히스토그램을 읽어 봐요.' },
  ],
  15: [
    { focus: 'qcard', q: 0, text: '마지막 날이에요. 지금까지 우리 가게 기록으로 질문을 세우고 답을 찾아봐요.' },
  ],
};

// 영업 준비 매니저 안내 (그날 처음 쓸 때만): 탭을 하나씩 짚어 주며 설명
export const COACH: Record<number, CoachStep[]> = {
  1: [
    { tab: 'menu', text: '여기서 오늘 팔 메뉴와 가격을 정해요. 기본 버거 가격은 영업 계획서에서 답한 값이라 🔒 잠겨 있어요.', focus: 'row-basic' },
    { tab: 'menu', text: '세트(버거 + 콜라)는 두 가격을 더한 것보다 500원 싸게 팔려요.', focus: 'form' },
    { tab: 'ing', text: '버거 1개에 재료 1세트, 콜라 1잔에 콜라 1개가 들어요. 적게 사면 떨어지고, 많이 사면 남은 건 버려야 해요.', focus: 'ing-basic' },
    { tab: 'ing', text: '많이 살수록 할인도 돼요. 50개, 100개를 넘으면 1개 값이 싸져요. 모자라면 영업 중에 더 주문할 수도 있어요.', focus: 'bulk' },
    { tab: 'predict', text: '오늘 버거가 몇 개 팔릴지 예상해 보세요. 실제와 10% 안으로 맞으면 본점에서 보너스 2만 원을 드려요.', focus: 'predict' },
    { tab: 'predict', text: '오른쪽은 오늘 시간표예요. 손님은 점심(12~13시)과 저녁(18~19시)에 많이 와요.', focus: 'timeline' },
    { tab: 'menu', text: '다 정했으면 제출을 누르세요. 제출하면 오늘 계획은 고칠 수 없어요.', focus: 'submit' },
  ],
  2: [
    { tab: 'menu', text: '치즈 버거가 새로 나왔어요. 가격은 영업 계획서에서 답한 값으로 정해졌어요 (🔒).', focus: 'row-cheese' },
    { tab: 'ing', text: '치즈 버거 재료도 따로 사야 해요.', focus: 'ing-cheese' },
    { tab: 'menu', text: '다 정했으면 제출을 누르세요.', focus: 'submit' },
  ],
  3: [
    { tab: 'shop', text: '가게 탭이 생겼어요. 테이블은 영업 계획서에서 답한 만큼 사요 (🔒). 한 번 사면 계속 써요.', focus: 'tables' },
    { tab: 'shop', text: '조리 기구를 개선하면 버거를 더 빨리 만들어요. 이것도 한 번 사면 끝이에요.', focus: 'up-tools' },
    { tab: 'menu', text: '다 정했으면 제출을 누르세요.', focus: 'submit' },
  ],
  4: [
    { tab: 'people', text: '오늘부터 알바를 부를 수 있어요. 주문은 사장님이 직접 받고, 알바는 서빙과 청소를 도와줘요. 대신 시급이 들어요.', focus: 'albas' },
    { tab: 'people', text: '오늘 알바는 영업 계획서에서 답한 시간에 일해요 (🔒). 오른쪽 시간표에 근무 시간이 막대로 나와요.', focus: 'timeline' },
    { tab: 'menu', text: '다 정했으면 제출을 누르세요.', focus: 'submit' },
  ],
  5: [
    { tab: 'ads', text: '광고 탭이 생겼어요. 어떤 광고를 할지는 영업 계획서에서 골랐어요 (🔒).', focus: 'form' },
    { tab: 'ads', text: '시작 시각은 여기서 정해요. 그때부터 몇 시간 동안 손님이 더 와요.', focus: 'form' },
    { tab: 'menu', text: '다 정했으면 제출을 누르세요.', focus: 'submit' },
  ],
  7: [
    { tab: 'people', text: '오늘부터 직원이 있어요. 영업 계획서에서 답한 수만큼 15~17시에 일해요 (🔒).', focus: 'staff' },
    { tab: 'menu', text: '단체 주문도 여기서 받을지 정해요. 정한 시각까지 못 만들면 돈을 못 받고 재료만 써요.', focus: 'group' },
    { tab: 'menu', text: '다 정했으면 제출을 누르세요.', focus: 'submit' },
  ],
};
