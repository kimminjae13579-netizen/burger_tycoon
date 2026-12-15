// D3 수학 계획서 (맞았는지는 보여 주지 않는다)
import { useRef, useState } from 'react';
import type { Q } from './math.ts';
import type { Ans } from './save.ts';

export const parseNum = (s: string): number | null => {
  const v = s.replace(/[−–]/g, '-').replace(/,/g, '').trim();
  return v === '' || v === '-' || isNaN(Number(v)) ? null : Number(v);
};

// 문제 글: 줄바꿈과 {내 숫자} 밑줄
export function Mine({ text }: { text: string }) {
  return <>{text.split('\n').map((line, i) => (
    <div key={i}>{line.split(/\{(.+?)\}/).map((p, j) => (j % 2 ? <span key={j} className="mine">{p}</span> : p))}</div>
  ))}</>;
}

// 답 칸. raw는 칸마다 입력한 글자 (sort는 카드마다 '1' / '-1' / '')
export function AnswerInput({ q, raw, set }: { q: Q; raw: string[]; set: (r: string[]) => void }) {
  const [pick, setPick] = useState<number | null>(null);
  const put = (i: number, v: string) => { const n = [...raw]; n[i] = v; set(n); };
  if (q.kind === 'number') {
    return <div className="slots"><input className="ans" inputMode="decimal" value={raw[0] ?? ''} onChange={(e) => put(0, e.target.value)} />{q.unit}</div>;
  }
  if (q.kind === 'coef') {
    return <div className="slots">{q.parts!.map((p, i) => (
      <span key={i} className="row">{p}{i < q.parts!.length - 1 && <input className="ans short" inputMode="decimal" value={raw[i] ?? ''} onChange={(e) => put(i, e.target.value)} />}</span>
    ))}</div>;
  }
  const cards = q.cards!;
  const box = (sign: string, label: string) => (
    <div className="sortBox" onClick={() => { if (pick != null) { put(pick, sign); setPick(null); } }}>
      <div className="jua big">{label}</div>
      <div className="chips">{cards.map((c, i) => raw[i] === sign && (
        <button key={i} className="chip" onClick={(e) => { e.stopPropagation(); put(i, ''); }}>{c}</button>
      ))}</div>
    </div>
  );
  return <>
    <div className="chips">{cards.map((c, i) => !raw[i] && (
      <button key={i} className={'chip' + (pick === i ? ' picked' : '')} onClick={() => setPick(pick === i ? null : i)}>{c}</button>
    ))}</div>
    <div className="row sortRow">{box('1', '+')}{box('-1', '−')}</div>
  </>;
}
export const toAns = (q: Q, raw: string[]): Ans => q.answer.map((_, i) => parseNum(raw[i] ?? ''));

function Memo({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const last = useRef<[number, number] | null>(null);
  const at = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return [(e.clientX - r.left) * (ref.current!.width / r.width), (e.clientY - r.top) * (ref.current!.height / r.height)] as [number, number];
  };
  const move = (e: React.PointerEvent) => {
    if (!last.current) return;
    const p = at(e), g = ref.current!.getContext('2d')!;
    g.lineWidth = 3; g.lineCap = 'round'; g.strokeStyle = '#5B4636';
    g.beginPath(); g.moveTo(...last.current); g.lineTo(...p); g.stroke();
    last.current = p;
  };
  return (
    <div className="memo">
      <canvas ref={ref} width={1000} height={360} onPointerDown={(e) => { last.current = at(e); }} onPointerMove={move}
        onPointerUp={() => { last.current = null; }} onPointerLeave={() => { last.current = null; }} />
      <div className="row end">
        <button className="btn sub small" onClick={() => ref.current!.getContext('2d')!.clearRect(0, 0, 1000, 360)}>지우기</button>
        <button className="btn sub small" onClick={onClose}>닫기</button>
      </div>
    </div>
  );
}

export function MathSheet({ qs, onSubmit }: { qs: Q[]; onSubmit: (a: Ans[]) => void }) {
  const [i, setI] = useState(0);
  const [raw, setRaw] = useState<string[][]>(() => qs.map(() => []));
  const [memo, setMemo] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const q = qs[i];
  const ans = qs.map((x, j) => toAns(x, raw[j]));
  const empty = ans.map((a, j) => j + 1).filter((_, j) => ans[j].some((v) => v == null));
  return (
    <>
      <div className="math">
        <div className="card qcard">
          <div className="row"><div className="boss" style={{ width: 86, height: 86 }} /><div className="jua big">{i + 1}. {q.title}</div></div>
          <div className="bubble big"><Mine text={q.text} /></div>
        </div>
        <div className="card answer">
          <div className="dots">{qs.map((_, j) => (
            <button key={j} className={'dot' + (j === i ? ' now' : ans[j].every((v) => v != null) ? ' done' : '')} onClick={() => setI(j)}>{j + 1}</button>
          ))}</div>
          <AnswerInput key={i} q={q} raw={raw[i]} set={(r) => setRaw(raw.map((x, j) => (j === i ? r : x)))} />
        </div>
      </div>
      {memo && <Memo onClose={() => setMemo(false)} />}
      <div className="bottom">
        <button className="btn sub" style={{ marginRight: 'auto' }} onClick={() => setMemo(!memo)}>✏️ 연습장</button>
        <button className="btn sub" disabled={i === 0} onClick={() => setI(i - 1)}>← 이전</button>
        {i < qs.length - 1 ? <button className="btn" onClick={() => setI(i + 1)}>다음 →</button>
          : <button className="btn" onClick={() => setConfirm(true)}>수학 계획서 내기</button>}
      </div>
      {confirm && (
        <div className="modal">
          <div className="card dialog">
            {empty.length > 0 && <p className="jua big">{empty.join(', ')}번이 비어 있어요.</p>}
            <p className="jua big">내면 고칠 수 없어요.</p>
            <div className="row end">
              <button className="btn sub" onClick={() => setConfirm(false)}>취소</button>
              <button className="btn" onClick={() => onSubmit(ans)}>내기</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
