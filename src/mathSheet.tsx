// D3 영업 계획서: 문항마다 [확인]을 누르면 바로 채점하고, 틀리면 정답과 풀이를 보여 준다
import { useRef, useState } from 'react';
import { Boss } from './art.tsx';
import { encodeLeaves, grade } from './math.ts';
import type { Fig, Q } from './math.ts';
import type { Ans } from './save.ts';
import { Guide } from './guide.tsx';
import type { MathTip } from './story.ts';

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
  if (q.kind === 'plot') return <Plot q={q} raw={raw} put={put} />;
  if (q.kind === 'choice') {
    return <div className="choices">{q.options!.map((o, i) => (
      <button key={i} className={'chip' + (raw[0] === String(i) ? ' picked' : '')} onClick={() => put(0, String(i))}>{o}</button>
    ))}</div>;
  }
  if (q.kind === 'stem') {
    return <table className="stem"><thead><tr><th>줄기</th><th>잎</th></tr></thead><tbody>{q.stems!.map((st, i) => (
      <tr key={st}><td>{st}</td><td><input className="ans" value={raw[i] ?? ''} onChange={(e) => put(i, e.target.value)} /></td></tr>
    ))}</tbody></table>;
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
// 좌표평면에 점 찍기: 누른 곳에서 가장 가까운 x 칸에, y는 snap 단위로 맞춰 점 하나
const PW = 560, PH = 330, PL = 84, PB = 44, PT = 14, PR = 24;
function Plot({ q, raw, put }: { q: Q; raw: string[]; put: (i: number, v: string) => void }) {
  const { xs, yMax, yStep, snap, x, y } = q.plot!;
  const gx = (v: number) => PL + (v / xs.at(-1)!) * (PW - PL - PR);
  const gy = (v: number) => PH - PB - (v / yMax) * (PH - PB - PT);
  const ys = Array.from({ length: yMax / yStep + 1 }, (_, i) => i * yStep);
  const click = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * PW, py = ((e.clientY - r.top) / r.height) * PH;
    const i = xs.reduce((b, v, j) => (Math.abs(gx(v) - px) < Math.abs(gx(xs[b]) - px) ? j : b), 0);
    const v = Math.round((((PH - PB - py) / (PH - PB - PT)) * yMax) / snap) * snap;
    put(i, String(Math.min(yMax, Math.max(0, v))));
  };
  return (
    <svg className="plot" viewBox={`0 0 ${PW} ${PH}`} width={PW} height={PH} onClick={click}>
      {ys.map((v) => <g key={v}><line x1={PL} x2={PW - PR} y1={gy(v)} y2={gy(v)} className="gl" /><text x={PL - 8} y={gy(v) + 5} textAnchor="end">{v.toLocaleString('ko-KR')}</text></g>)}
      {[0, ...xs].map((v) => <g key={v}><line x1={gx(v)} x2={gx(v)} y1={PT} y2={PH - PB} className="gl" /><text x={gx(v)} y={PH - PB + 20} textAnchor="middle">{v}</text></g>)}
      <line x1={PL} x2={PW - PR} y1={PH - PB} y2={PH - PB} className="ax" /><line x1={PL} x2={PL} y1={PT} y2={PH - PB} className="ax" />
      <text x={PW - PR} y={PH - 4} textAnchor="end" className="lbl">{x}</text>
      <text x={PL + 6} y={PT + 14} className="lbl">{y}</text>
      {xs.map((v, i) => raw[i] ? <circle key={v} cx={gx(v)} cy={gy(Number(raw[i]))} r={8} className="pt" /> : null)}
    </svg>
  );
}

export const toAns = (q: Q, raw: string[]): Ans => q.answer.map((_, i) => (q.kind === 'stem' ? encodeLeaves(raw[i] ?? '') : parseNum(raw[i] ?? '')));

// 답을 글로 (내 답·정답 보여 주기)
export function ansText(q: Q, a: Ans): string {
  const n = (v: number | null | undefined) => (v == null ? '□' : v.toLocaleString('ko-KR'));
  if (q.kind === 'sort') return [1, -1].map((s) => `${s > 0 ? '+' : '−'} ${q.cards!.filter((_, i) => a[i] === s).join(', ') || '없음'}`).join(' / ');
  if (q.kind === 'plot') return q.plot!.xs.map((x, i) => `(${x}, ${n(a[i])})`).join(' ');
  if (q.kind === 'stem') return q.stems!.map((st, i) => `${st} | ${a[i] == null ? '' : String(a[i]).slice(1).split('').join(' ')}`).join(' / ');
  if (q.kind === 'choice') return q.options![a[0] ?? -1] ?? '빈칸';
  if (q.kind === 'coef') return q.parts!.map((p, i) => p + (i < q.parts!.length - 1 ? n(a[i]) : '')).join('');
  return `${n(a[0])}${q.unit ?? ''}`;
}

// 문제와 함께 보는 그래프 (꺾은선: 누적 / 막대: 히스토그램)
export function FigView({ fig }: { fig: Fig }) {
  const W = 520, H = 190, L = 48, B = 40, T = 12, R = 12;
  const max = Math.ceil(Math.max(...fig.values) / 10) * 10, n = fig.values.length;
  const bars = fig.type === 'bars', step = (W - L - R) / (bars ? n : n - 1);
  const gx = (i: number) => L + i * step, gy = (v: number) => H - B - (v / max) * (H - B - T);
  const ys = Array.from({ length: max / (max > 50 ? 20 : 5) + 1 }, (_, i) => i * (max > 50 ? 20 : 5));
  return (
    <svg className="plot fig" viewBox={`0 0 ${W} ${H}`} width={W} height={H}>
      {ys.map((v) => <g key={v}><line x1={L} x2={W - R} y1={gy(v)} y2={gy(v)} className="gl" /><text x={L - 6} y={gy(v) + 4} textAnchor="end">{v}</text></g>)}
      {bars ? fig.values.map((v, i) => <g key={i}>
        <rect x={gx(i)} y={gy(v)} width={step} height={gy(0) - gy(v)} className="hbar" />
        <text x={gx(i) + step / 2} y={H - B + 16} textAnchor="middle" fontSize="11">{fig.labels[i]}</text></g>)
        : <>
          <polyline points={fig.values.map((v, i) => `${gx(i)},${gy(v)}`).join(' ')} className="ln" />
          {fig.values.map((v, i) => <g key={i}><circle cx={gx(i)} cy={gy(v)} r={4} className="pt" /><text x={gx(i)} y={H - B + 16} textAnchor="middle">{fig.labels[i]}</text></g>)}
        </>}
      <line x1={L} x2={W - R} y1={H - B} y2={H - B} className="ax" /><line x1={L} x2={L} y1={T} y2={H - B} className="ax" />
      <text x={W - R} y={H - 4} textAnchor="end" className="lbl">{fig.x}</text>
      <text x={L + 6} y={T + 14} className="lbl">{fig.y}</text>
    </svg>
  );
}

// 연습장: 오른쪽 답 칸 자리를 덮어 왼쪽 문제는 그대로 보인다. 닫아도 지우지 않고 숨기기만 해서 쓴 내용이 남는다
function Memo({ open, onClose }: { open: boolean; onClose: () => void }) {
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
    <div className="memo" style={open ? undefined : { display: 'none' }}>
      <canvas ref={ref} width={662} height={440} onPointerDown={(e) => { last.current = at(e); }} onPointerMove={move}
        onPointerUp={() => { last.current = null; }} onPointerLeave={() => { last.current = null; }} />
      <div className="row end">
        <button className="btn sub small" onClick={() => ref.current!.getContext('2d')!.clearRect(0, 0, 662, 440)}>지우기</button>
        <button className="btn sub small" onClick={onClose}>닫기</button>
      </div>
    </div>
  );
}

export function MathSheet({ qs, onSubmit, tips = [] }: { qs: Q[]; onSubmit: (a: Ans[]) => void; tips?: MathTip[] }) {
  const qOf = (t?: MathTip) => (t?.q === 'pin' ? Math.max(0, qs.findIndex((x) => x.decides)) : Math.min(t?.q ?? 0, qs.length - 1));
  const [i, setI] = useState(() => qOf(tips[0]));
  const [guiding, setGuiding] = useState(tips.length > 0);
  const [raw, setRaw] = useState<string[][]>(() => qs.map(() => []));
  const [memo, setMemo] = useState(false);
  const [used, setUsed] = useState(false); // 한 번 연 뒤로는 연습장을 계속 두어 쓴 것을 남긴다
  const [checked, setChecked] = useState<boolean[]>(() => qs.map(() => false)); // 확인한 문항은 답을 못 바꾼다
  const q = qs[i];
  const ans = qs.map((x, j) => toAns(x, raw[j]));
  const ok = qs.map((x, j) => grade(x, ans[j]));
  const left = checked.indexOf(false);
  return (
    <>
      <div className="math">
        <div className="card qcard" data-coach="qcard">
          <div className="row"><Boss size={86} pose="think" /><div className="jua big">{i + 1}. {q.title}</div></div>
          <div className="bubble big"><Mine text={q.text} /></div>
          {q.fig && <FigView fig={q.fig} />}
        </div>
        <div className="card answer" data-coach="answer">
          <div className="dots">{qs.map((_, j) => (
            <button key={j} className={'dot' + (j === i ? ' now' : '') + (checked[j] ? (ok[j] ? ' done' : ' miss') : '')} onClick={() => setI(j)}>{j + 1}</button>
          ))}</div>
          <div className={'ansWrap' + (checked[i] ? ' locked' : '')}>
            <AnswerInput key={i} q={q} raw={raw[i]} set={(r) => setRaw(raw.map((x, j) => (j === i ? r : x)))} />
          </div>
          {q.decides && <div className="decides" data-coach="pin">{q.decides}</div>}
          {checked[i] && (ok[i] ? <div className="feedback good">맞았어요!</div>
            : <div className="feedback bad"><div>정답: <b>{ansText(q, q.answer)}</b></div><div>{q.hint(ans[i])}</div></div>)}
        </div>
      </div>
      {used && <Memo open={memo} onClose={() => setMemo(false)} />}
      {guiding && <Guide steps={tips} onStep={(k) => setI(qOf(tips[k]))} onDone={() => setGuiding(false)} />}
      <div className="bottom">
        <button className="btn sub" style={{ marginRight: 'auto' }} onClick={() => { setUsed(true); setMemo(!memo); }}>{memo ? '✏️ 연습장 닫기' : '✏️ 연습장'}</button>
        <button className="btn sub" disabled={i === 0} onClick={() => setI(i - 1)}>← 이전</button>
        {!checked[i] ? <button className="btn" disabled={ans[i].some((v) => v == null)} onClick={() => setChecked(checked.map((c, j) => c || j === i))}>확인</button>
          : left < 0 ? <button className="btn" onClick={() => onSubmit(ans)}>영업 준비하러 가기 →</button>
          : <button className="btn" onClick={() => setI(i < qs.length - 1 && !checked[i + 1] ? i + 1 : left)}>다음 →</button>}
      </div>
    </>
  );
}
