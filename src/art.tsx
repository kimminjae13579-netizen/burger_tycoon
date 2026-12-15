// 사람 그림 (public/art: me·메뉴는 Figma 생성, 나머지 사람은 tools/make-people.ts로 만듦)
const CUSTOMERS = ['student', 'office', 'grandma', 'child', 'sporty', 'mom'];
export type Who = 'me' | 'alba' | 'cook' | 'staff' | { customer: number };

export const Person = ({ who, small }: { who: Who; small?: boolean }) => (
  <img className={'sprite' + (small ? ' small' : '')} alt="" src={`/art/${typeof who === 'string' ? who : CUSTOMERS[Math.abs(who.customer) % CUSTOMERS.length]}.svg`} />
);

// 사장님 얼굴 동그라미 (위쪽 반만 보임). talk: 말하기, report: 보고서 들기, cheer: 환호, think: 생각하기
export const Boss = ({ size, pose = 'talk' }: { size: number; pose?: 'talk' | 'report' | 'cheer' | 'think' }) => (
  <div className="boss" style={{ width: size, height: size }}><img src={`/art/boss_${pose}.svg`} alt="" /></div>
);
