import type React from 'react';
// 영업 준비 탭 아이콘 (시안 B: 갈색 테두리 + 색 칠). 직접 그린 단순한 도형이다.
const B = '#5B4636';
const common = { stroke: B, strokeWidth: 1.8, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

const ICONS: Record<string, React.ReactElement> = {
  menu: (
    <>
      <path d="M5 14Q5 5.5 16 5.5T27 14Z" fill="#F2C14E" {...common} />
      <path d="M4.5 17.2Q7.5 14.4 10.5 17.2T16.5 17.2T22.5 17.2T27.5 17.2" fill="none" stroke="#4FB3A9" strokeWidth={2.4} strokeLinecap="round" />
      <rect x="5" y="19.2" width="22" height="4.2" rx="2.1" fill="#8B5A3C" {...common} />
      <path d="M5 25.4H27Q27 28.5 24 28.5H8Q5 28.5 5 25.4Z" fill="#F2C14E" {...common} />
    </>
  ),
  people: (
    <>
      <circle cx="16" cy="21" r="6.6" fill="#FBD9B8" {...common} />
      <circle cx="13.6" cy="21.2" r="0.9" fill={B} />
      <circle cx="18.4" cy="21.2" r="0.9" fill={B} />
      <path d="M9 13Q5.5 12.6 5.8 9Q6.2 5.6 10 5.8Q11.6 2.6 16 2.8T22 5.8Q25.8 5.6 26.2 9Q26.5 12.6 23 13Z" fill="#FFFEFA" {...common} />
      <rect x="9" y="12.6" width="14" height="3.2" rx="1" fill="#F28C7C" {...common} />
    </>
  ),
  ads: (
    <>
      <path d="M5.5 12.5H11L22 5.5V26.5L11 19.5H5.5Z" fill="#F2C14E" {...common} />
      <path d="M10 19.5L11.8 27.5H15.4L13.8 20.4" fill="#FFFEFA" {...common} />
      <path d="M25.5 11.5Q29 16 25.5 20.5" fill="none" stroke="#F28C7C" strokeWidth={2.2} strokeLinecap="round" />
    </>
  ),
  shop: (
    <>
      <rect x="6" y="13" width="20" height="14.5" rx="1.5" fill="#FFF4E0" {...common} />
      <rect x="13" y="19" width="6" height="8.5" rx="1" fill="#4FB3A9" {...common} />
      <path d="M4 12.6L7 4.8H25L28 12.6Q25 16.4 22 12.6Q19 16.4 16 12.6Q13 16.4 10 12.6Q7 16.4 4 12.6Z" fill="#F28C7C" {...common} />
    </>
  ),
};

export function TabIcon({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true" className="tabIcon">
      {ICONS[id]}
    </svg>
  );
}
