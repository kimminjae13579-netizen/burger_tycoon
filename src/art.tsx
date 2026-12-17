// 사람 그림 (public/art: 메뉴는 Figma 생성, 사람은 tools/make-people.ts로 만듦)
// public/art 그림 주소. 배포 주소가 /burger_tycoon/ 처럼 하위 폴더여도 맞게 BASE_URL을 붙인다
export const ART = import.meta.env.BASE_URL + 'art/';
export const ShopSign = ({ name }: { name: string }) => (
  <img className="shopSign" src={ART + 'shop-sign.svg'} alt={name} />
);

const CUSTOMERS = ['student', 'office', 'grandma', 'child', 'sporty', 'mom'];
export type Who = 'me' | 'boss' | 'alba' | 'cook' | 'staff' | { customer: number };
const name = (who: Who) => (typeof who === 'string' ? who : CUSTOMERS[Math.abs(who.customer) % CUSTOMERS.length]);

export const Person = ({ who, small }: { who: Who; small?: boolean }) => (
  <img className={'sprite' + (small ? ' small' : '')} alt="" src={`${ART}${name(who)}.svg`} />
);

// 본점 매니저 얼굴 동그라미 (위쪽 반만 보임). talk: 말하기, report: 보고서 들기, cheer: 환호, think: 생각하기
export const Boss = ({ size, pose = 'talk' }: { size: number; pose?: 'talk' | 'report' | 'cheer' | 'think' }) => (
  <div className="boss" style={{ width: size, height: size }}><img src={`${ART}boss_${pose}.svg`} alt="" /></div>
);

// 움직이는 사람: public/art/walk/<이름>.svg 한 장에 그림 15칸 (tools/make-people.ts WALK_FRAMES 순서).
// 칸 고르기는 setFrame으로 (매 화면 그리기마다 React를 거치지 않게)
export const FRAME = { front: 0, back: 4, side: 8, sit: 12, eat: 13 };
const FRAMES = 15;
export const setFrame = (el: HTMLElement | null | undefined, k: number) => { if (el && el.dataset.k !== String(k)) { el.dataset.k = String(k); el.style.backgroundPositionX = `${(k / (FRAMES - 1)) * 100}%`; } };
// 걷기 4칸 [서기, 걷기1, 서기, 걷기2] 중 지금 칸
export const stepOf = (now: number) => Math.floor(now / 130) % 4;
export const Walker = ({ who, small, frame = 0, spRef }: { who: Who; small?: boolean; frame?: number; spRef?: (el: HTMLDivElement | null) => void }) => (
  <div ref={spRef} className={'walker' + (small ? ' small' : '')} style={{ backgroundImage: `url(${ART}walk/${name(who)}.svg)`, backgroundPositionX: `${(frame / (FRAMES - 1)) * 100}%` }} />
);
