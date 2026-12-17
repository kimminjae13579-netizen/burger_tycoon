// 계획서 안내: 화면 위에 매니저 대화창을 띄우고, 설명하는 곳(data-coach 이름)을 빨간 점선으로 두른다. 나머지 화면은 흐리게.
// 단계를 넘길 때 onStep(다음 단계)로 부모가 탭·문제를 먼저 바꾸고, 바뀐 화면에서 자리를 잰다.
import { useLayoutEffect, useState } from 'react';
import { Boss } from './art.tsx';

type Box = { x: number; y: number; w: number; h: number };
const FRAME_W = 1280, FRAME_H = 720, TALK_W = 380, TALK_H = 150, GAP = 22;

// 대화창 자리: 가리키는 곳의 오른쪽 → 왼쪽 → 아래 → 위 순서로 들어가는 곳
function talkAt(b: Box | null): { left: number; top: number } {
  if (!b) return { left: (FRAME_W - TALK_W) / 2, top: FRAME_H - 84 - TALK_H - 20 };
  const midY = Math.min(Math.max(b.y + b.h / 2 - TALK_H / 2, 76), FRAME_H - 84 - TALK_H - 8);
  if (b.x + b.w + GAP + TALK_W <= FRAME_W - 12) return { left: b.x + b.w + GAP, top: midY };
  if (b.x - GAP - TALK_W >= 12) return { left: b.x - GAP - TALK_W, top: midY };
  const left = Math.min(Math.max(b.x + b.w / 2 - TALK_W / 2, 12), FRAME_W - TALK_W - 12);
  return b.y + b.h + GAP + TALK_H <= FRAME_H - 8 ? { left, top: b.y + b.h + GAP } : { left, top: Math.max(76, b.y - GAP - TALK_H) };
}

export function Guide({ steps, onStep, onDone }: { steps: { text: string; focus?: string }[]; onStep?: (n: number) => void; onDone: () => void }) {
  const [n, setN] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const focus = steps[n]?.focus;
  useLayoutEffect(() => {
    const el = focus && document.querySelector<HTMLElement>(`[data-coach="${focus}"]`);
    const frame = document.querySelector<HTMLElement>('.frame');
    if (!el || !frame) return setBox(null);
    const f = frame.getBoundingClientRect(), k = f.width / frame.offsetWidth; // 화면 배율을 나눠 1280×720 자리로
    // 가리키는 곳이 스크롤 칸 밖에 있으면 먼저 가운데로 내려서 전체가 보이게 한다 (scrollIntoView는 바깥 화면까지 밀어서 안 씀)
    for (let p = el.parentElement; p && p !== frame; p = p.parentElement) {
      if (!/auto|scroll/.test(getComputedStyle(p).overflowY) || p.scrollHeight <= p.clientHeight) continue;
      const pr = p.getBoundingClientRect(), e = el.getBoundingClientRect();
      if (e.top < pr.top || e.bottom > pr.bottom) p.scrollTop += ((e.top + e.bottom) / 2 - (pr.top + pr.bottom) / 2) / k;
      break;
    }
    const r = el.getBoundingClientRect();
    setBox({ x: (r.left - f.left) / k - 6, y: (r.top - f.top) / k - 6, w: r.width / k + 12, h: r.height / k + 12 });
  }, [n, focus]);
  const next = () => {
    if (n === steps.length - 1) return onDone();
    onStep?.(n + 1);
    setN(n + 1);
  };
  return (
    <>
      <div className={'guideDim' + (box ? '' : ' all')} style={box ? { left: box.x, top: box.y, width: box.w, height: box.h } : undefined} />
      <div className="guideTalk" style={talkAt(box)}>
        <Boss size={56} />
        <div className="guideText">{steps[n].text}</div>
        <button className="btn small teal" onClick={next}>{n < steps.length - 1 ? '다음 ▶' : '알겠어요'}</button>
      </div>
    </>
  );
}
