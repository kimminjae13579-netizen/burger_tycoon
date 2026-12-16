// 첫 영업 영상 (1일차를 처음 시작할 때): 가게 앞에서 나와 본점 매니저가 말풍선으로 이야기한다. 누르거나 Space·Enter로 다음 말, [건너뛰기]로 끝.
import { useEffect, useState } from 'react';
import { Walker } from './art.tsx';

type Who = 'me' | 'boss';
const LINES: { who: Who; text: string }[] = [
  { who: 'me', text: '드디어 내가 하고 싶은 햄버거 가게 창업을 성공했다! 열심히 일해서 햄버거 많이 팔아야지.' },
  { who: 'boss', text: '안녕하세요. 본점에서 나왔습니다. 햄버거 가게 창업 축하드립니다. 창업은 처음이시죠?' },
  { who: 'me', text: '네, 어디서부터 시작해야 할지 잘 모르겠어요.' },
  { who: 'boss', text: '제가 15일 동안 가게 운영을 도와드리겠습니다.' },
  { who: 'boss', text: '매일 아침 제가 그날 소식을 알려 드려요.' },
  { who: 'boss', text: '그다음 수학 계획서를 풀어요. 고른 답이 그날 영업 계획에 들어가요.' },
  { who: 'boss', text: '영업 계획서에서 메뉴 가격, 재료, 직원, 광고를 정해요.' },
  { who: 'boss', text: '영업 시간에는 사장님이 직접 가게를 돌아다니며 주문을 받고, 음식을 나르고, 자리를 치워요.' },
  { who: 'boss', text: '영업이 끝나면 보고서로 번 돈을 확인해요. 아쉬우면 다시하기로 그날을 다시 할 수 있어요.' },
  { who: 'me', text: '감사합니다. 잘 부탁드립니다!' },
];
const WALK_MS = 1600; // 매니저가 오른쪽에서 걸어 들어오는 시간 (CSS .introBoss.walking 과 같게)

export function Intro({ name, color, onDone }: { name: string; color: string; onDone: () => void }) {
  const [n, setN] = useState(0);
  const [arrived, setArrived] = useState(false);
  const bossIn = n >= 1;
  const waiting = n === 1 && !arrived; // 매니저가 걸어오는 동안은 말풍선을 띄우지 않는다
  useEffect(() => {
    if (!bossIn) return;
    const t = setTimeout(() => setArrived(true), WALK_MS);
    return () => clearTimeout(t);
  }, [bossIn]);
  const next = () => {
    if (waiting) return setArrived(true);
    if (n < LINES.length - 1) setN(n + 1); else onDone();
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.code !== 'Enter') return;
      e.preventDefault();
      next();
    };
    addEventListener('keydown', f);
    return () => removeEventListener('keydown', f);
  });
  const line = LINES[n];
  return (
    <div className="mainScene intro" onClick={next}>
      <div className="shopSign" style={{ background: color }}>{name}</div>
      <div className="shopDoor"><span className="leaf l" /><span className="leaf r" /></div>
      <div className={'introMe' + (n === 0 ? ' hop' : line.who === 'me' ? ' talking' : '')}><Walker who="me" /></div>
      {bossIn && <div className={'introBoss' + (arrived ? (line.who === 'boss' ? ' talking' : '') : ' walking')}><Walker who="boss" frame={arrived ? 0 : 8} /></div>}
      {!waiting && <div key={n} className={'introSay ' + line.who}><b>{line.who === 'me' ? '나' : '본점 매니저'}</b>{line.text}</div>}
      <button className="btn small introSkip" onClick={(e) => { e.stopPropagation(); onDone(); }}>건너뛰기 ▶▶</button>
      <div className="introHint">누르거나 Space</div>
    </div>
  );
}
