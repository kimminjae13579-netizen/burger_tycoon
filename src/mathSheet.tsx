// D3 영업 계획서: 문항마다 [확인]을 누르면 바로 채점한다. 틀리면 힌트를 보고 고쳐서 다시 확인, 맞혀야 다음 문항으로 (지원금: 처음 맞히면 전부, 한 번 틀리고 맞히면 절반, 그 뒤 0원)
// 오늘 영업에 쓰이는 문항(decides)은 맞았는지 알려 주지 않고 한 번만 낸다 → 결과와 지원금은 보고서에서
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { MATH_BONUS, MATH_SHOW_AFTER } from './engine/config.ts';
import { Boss } from './art.tsx';
import { encodeLeaves, grade } from './math.ts';
import type { Fig, Q } from './math.ts';
import type { Ans } from './save.ts';
import { Guide } from './guide.tsx';
import type { MathTip } from './story.ts';

// 묻는 문장이 시작하는 줄: 처음 나오는 '?'·'~세요' 줄부터 끝까지, 그리고 그 문장으로 이어지는 앞줄 ('~면', '~의'처럼 안 끝난 줄)
export function askFrom(lines: string[]): number {
  let k = lines.findIndex((l) => /\?|세요\.?$/.test(l.trim()));
  if (k < 0) return lines.length;
  while (k > 0 && /(면|의|는|고|때|서|며)$/.test(lines[k - 1].trim()) && !/[→:]/.test(lines[k - 1])) k--;
  return k;
}

export const parseNum = (s: string): number | null => {
  const v = s.replace(/[−–]/g, '-').replace(/,/g, '').trim();
  return v === '' || v === '-' || isNaN(Number(v)) ? null : Number(v);
};

// 문제 글: 줄바꿈과 {내 숫자} 밑줄. 묻는 문장 줄은 qline (영업 계획서에서 검정으로)
export function Mine({ text }: { text: string }) {
  const lines = text.split('\n'), k = askFrom(lines);
  return <>{lines.map((line, i) => (
    <div key={i} className={i >= k ? 'qline' : undefined}>{line.split(/\{(.+?)\}/).map((p, j) => (j % 2 ? <span key={j} className="mine">{p}</span> : p))}</div>
  ))}</>;
}

// 잎 칸: 칸 하나에 숫자 하나. 스페이스를 누르면 오른쪽에 새 칸이 생기고, 지우기로 빈 칸을 되돌려요
function LeafCells({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const init = value.replace(/\D/g, '').split('');
  const [cells, setCells] = useState<string[]>(init.length ? init : ['']);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const [focus, setFocus] = useState<number | null>(null);
  useEffect(() => { if (focus != null) { refs.current[focus]?.focus(); setFocus(null); } }, [focus, cells.length]);
  const update = (next: string[]) => { setCells(next); onChange(next.filter(Boolean).join(' ')); };
  return <div className="leafRow">{cells.map((c, j) => (
    <input key={j} ref={(el) => { refs.current[j] = el; }} className="ans leaf" inputMode="numeric" maxLength={1} value={c}
      onChange={(e) => { const d = e.target.value.replace(/\D/g, '').slice(-1); const n = [...cells]; n[j] = d; update(n); }}
      onKeyDown={(e) => {
        if (e.key === ' ') {
          e.preventDefault();
          if (j === cells.length - 1) { if (c) { update([...cells, '']); setFocus(j + 1); } } else setFocus(j + 1);
        } else if (e.key === 'Backspace' && !c && j > 0) {
          e.preventDefault();
          const n = cells.filter((_, k) => k !== j); update(n); setFocus(j - 1);
        } else if (e.key === 'ArrowLeft' && j > 0) setFocus(j - 1);
        else if (e.key === 'ArrowRight' && j < cells.length - 1) setFocus(j + 1);
      }} />
  ))}</div>;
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
    return <>
      <div className="muted small">잎을 쓸 때 스페이스바를 누르면 다음 입력칸이 생겨요.</div>
      <table className="stem"><thead><tr><th>줄기</th><th>잎</th></tr></thead><tbody>{q.stems!.map((st, i) => (
      <tr key={st}><td>{st}</td><td><LeafCells value={raw[i] ?? ''} onChange={(v) => put(i, v)} /></td></tr>
    ))}</tbody></table>
    </>;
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
  const bars = fig.type === 'bars';
  const W = 520, H = bars ? 190 : 210, L = 48, B = 40, T = bars ? 12 : 30, R = 14; // 꺾은선은 점 위에 값을 써서 위 여백을 더 둔다
  // 눈금 간격: 값이 커져도(영업 준비의 어제 손님 그래프) 가로줄이 6줄 안팎이 되게
  const top = Math.max(1, ...fig.values, ...(fig.values2 ?? [])), unit = [5, 10, 20, 25, 50, 100, 200, 250, 500].find((u) => u >= top / 6) ?? 1000;
  const max = Math.ceil(top / unit) * unit, n = fig.values.length;
  const step = (W - L - R) / (bars ? n : n - 1);
  const gx = (i: number) => L + i * step, gy = (v: number) => H - B - (v / max) * (H - B - T);
  const ys = Array.from({ length: max / unit + 1 }, (_, i) => i * unit);
  return (
    <svg className="plot fig" viewBox={`0 0 ${W} ${H}`} width={W} height={H}>
      {ys.map((v) => <g key={v}><line x1={L} x2={W - R} y1={gy(v)} y2={gy(v)} className="gl" /><text x={L - 6} y={gy(v) + 4} textAnchor="end">{v}</text></g>)}
      {bars ? fig.values.map((v, i) => <g key={i}>
        <rect x={gx(i)} y={gy(v)} width={step} height={gy(0) - gy(v)} className="hbar" />
        <text x={gx(i) + step / 2} y={H - B + 16} textAnchor="middle" fontSize="11">{fig.labels[i]}</text></g>)
        : <>
          <polyline points={fig.values.map((v, i) => `${gx(i)},${gy(v)}`).join(' ')} className="ln" />
          {fig.values2 && <>
            <polyline points={fig.values2.map((v, i) => `${gx(i)},${gy(v)}`).join(' ')} className="ln ln2" />
            {fig.values2.map((v, i) => <g key={i}><circle cx={gx(i)} cy={gy(v)} r={4} className="pt pt2" /><text x={gx(i)} y={gy(v) - 9 - (Math.abs(gy(v) - gy(fig.values[i] ?? 0)) < 15 ? 14 : 0)} textAnchor="middle" className="pv pv2">{v}</text></g>)}
          </>}
          {fig.values.map((v, i) => <g key={i}><circle cx={gx(i)} cy={gy(v)} r={4} className="pt" /><text x={gx(i)} y={gy(v) - 9} textAnchor="middle" className="pv">{v}</text><text x={gx(i)} y={H - B + 16} textAnchor="middle">{fig.labels[i]}</text></g>)}
        </>}
      <line x1={L} x2={W - R} y1={H - B} y2={H - B} className="ax" /><line x1={L} x2={L} y1={T} y2={H - B} className="ax" />
      <text x={W - R} y={H - 4} textAnchor="end" className="lbl">{fig.x}</text>
      <text x={L + 6} y={bars ? T + 14 : 14} className="lbl">{fig.y}</text>
      {fig.values2 && <text x={W - R} y={14} textAnchor="end" className="lbl"><tspan className="k1">● {fig.name}</tspan>{'  '}<tspan className="k2">● {fig.name2}</tspan></text>}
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

// 계산기: 연습장처럼 오른쪽 답 칸 자리를 덮는다. 닫아도 숫자를 지우지 않는다 (15일차 평균처럼 계산이 많은 문제용)
const OPS: Record<string, (a: number, b: number) => number> = { '+': (a, b) => a + b, '−': (a, b) => a - b, '×': (a, b) => a * b, '÷': (a, b) => a / b };
const shown = (v: number) => (Number.isFinite(v) ? String(Number(v.toPrecision(12))) : '오류');
function Calc({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [text, setText] = useState('0');
  const [acc, setAcc] = useState<number | null>(null);
  const [op, setOp] = useState<string | null>(null);
  const [fresh, setFresh] = useState(true); // 다음 숫자 키가 화면을 새로 시작하는지
  const digit = (d: string) => { setText(fresh || text === '0' || text === '오류' ? d : text.length < 12 ? text + d : text); setFresh(false); };
  const dot = () => { if (fresh || text === '오류') { setText('0.'); setFresh(false); } else if (!text.includes('.')) setText(text + '.'); };
  const run = () => (op && acc != null && !fresh ? OPS[op](acc, Number(text)) : Number(text));
  const operate = (o: string) => { if (text === '오류') return; const v = run(); setText(shown(v)); setAcc(v); setOp(o); setFresh(true); };
  const equals = () => { if (!op || acc == null || fresh) return; setText(shown(run())); setAcc(null); setOp(null); setFresh(true); };
  const clear = () => { setText('0'); setAcc(null); setOp(null); setFresh(true); };
  const back = () => { if (!fresh && text !== '오류') setText(text.length > 1 ? text.slice(0, -1) : '0'); };
  const keys: [string, () => void, string?][] = [
    ['C', clear, 'fn'], ['⌫', back, 'fn'], ['÷', () => operate('÷'), 'op'], ['×', () => operate('×'), 'op'],
    ['7', () => digit('7')], ['8', () => digit('8')], ['9', () => digit('9')], ['−', () => operate('−'), 'op'],
    ['4', () => digit('4')], ['5', () => digit('5')], ['6', () => digit('6')], ['+', () => operate('+'), 'op'],
    ['1', () => digit('1')], ['2', () => digit('2')], ['3', () => digit('3')], ['=', equals, 'eq'],
    ['0', () => digit('0')], ['.', dot],
  ];
  return (
    <div className="calc" style={open ? undefined : { display: 'none' }}>
      <div className="calcScreen"><small>{op && acc != null ? shown(acc) + ' ' + op : ''}</small>{text}</div>
      <div className="calcKeys">
        {keys.map(([k, f, c]) => <button key={k} className={'ck ' + (c ?? '') + (k === '0' ? ' zero' : '') + (k === '=' ? ' tall' : '')} onClick={f}>{k}</button>)}
      </div>
      <div className="row end"><button className="btn sub small" onClick={onClose}>닫기</button></div>
    </div>
  );
}

// 저장된 답을 다시 답 칸 글자로 (다시하기 때 맞힌 문항을 그대로 두려고)
const toRaw = (q: Q, a: Ans = []): string[] => a.map((v) => (v == null ? '' : q.kind === 'stem' ? String(v).slice(1).split('').join(' ') : String(v)));

// carry: 오늘 다시하기 전에 낸 답. 맞힌 정답 문항은 답·틀린 횟수(지원금)를 그대로 두고, 📌 결정 문항부터 다시 푼다
export function MathSheet({ qs, onSubmit, tips = [], top, carry, calc }: { qs: Q[]; onSubmit: (a: Ans[], wrong: number[]) => void; tips?: MathTip[]; top?: (earned: number) => ReactNode; calc?: boolean; carry?: { answers: Ans[]; tries?: number[] } }) {
  const kept = qs.map((x, j) => !!carry && !x.decides && grade(x, carry.answers[j] ?? []));
  const qOf = (t?: MathTip) => (t?.q === 'pin' ? Math.max(0, qs.findIndex((x) => x.decides)) : Math.min(t?.q ?? 0, qs.length - 1));
  const [i, setI] = useState(() => (carry ? Math.max(0, kept.indexOf(false)) : qOf(tips[0])));
  const [guiding, setGuiding] = useState(!carry && tips.length > 0);
  const [raw, setRaw] = useState<string[][]>(() => qs.map((x, j) => (kept[j] ? toRaw(x, carry!.answers[j]) : [])));
  const [memo, setMemo] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [used, setUsed] = useState(false); // 한 번 연 뒤로는 연습장을 계속 두어 쓴 것을 남긴다
  const [done, setDone] = useState<boolean[]>(kept); // 맞혔거나, 결정 문항을 냈으면 답을 못 바꾼다
  const [wrong, setWrong] = useState<number[]>(() => qs.map((_, j) => (kept[j] ? carry!.tries?.[j] ?? 0 : 0))); // 틀린 횟수 (고쳐서 다시 확인할 수 있다)
  const q = qs[i];
  const ans = qs.map((x, j) => toAns(x, raw[j]));
  const ok = qs.map((x, j) => grade(x, ans[j]));
  // 정답 문항은 맞혀야, 결정 문항은 내야 다음으로 넘어간다 (선생님 결정)
  const pass = done;
  const left = pass.indexOf(false);
  const prize = (j: number) => MATH_BONUS[wrong[j]] ?? 0;
  const earned = qs.reduce((s, x, j) => s + (done[j] && !x.decides ? prize(j) : 0), 0);
  const put = <T,>(xs: T[], v: T) => xs.map((x, j) => (j === i ? v : x));
  const check = () => (q.decides || ok[i] ? setDone(put(done, true)) : setWrong(put(wrong, wrong[i] + 1)));
  const dot = (j: number) => (done[j] ? (qs[j].decides ? ' sent' : ' done') : wrong[j] ? ' miss' : '');
  let feedback: ReactNode = null;
  if (done[i] && q.free) feedback = <div className="feedback sent">답을 냈어요. 이 답대로 오늘 영업해요.</div>;
  else if (done[i] && q.decides) feedback = <div className="feedback sent">답을 냈어요. 맞았는지는 영업이 끝난 뒤 보고서에서 알려 줄게요.</div>;
  else if (done[i]) feedback = <div className="feedback good">맞았어요!{prize(i) > 0 && <span className="prize">지원금 +{prize(i).toLocaleString('ko-KR')}원</span>}</div>;
  else if (wrong[i]) feedback = <div className="feedback bad">
    <div><b>틀렸어요.</b> {prize(i) > 0 ? `고쳐서 다시 확인해 보세요. 지금 맞히면 지원금 ${prize(i).toLocaleString('ko-KR')}원이에요.` : wrong[i] >= MATH_SHOW_AFTER ? '풀이를 보고 다시 계산해서 답 칸에 넣은 뒤 확인하세요.' : '지원금은 없지만, 맞혀야 다음 문제로 갈 수 있어요. 힌트를 보고 고쳐 보세요.'}</div>
    {wrong[i] >= MATH_SHOW_AFTER && <div style={{ whiteSpace: 'pre-line' }}><b>풀이</b>{'\n'}{(q.solve ?? q.hint)(ans[i])}</div>}
    <div>{q.hint(ans[i])}</div>
  </div>;
  return (
    <>
      {top?.(earned)}
      <div className="math">
        <div className="card qcard" data-coach="qcard">
          <div className="row"><Boss size={86} pose="think" /><div className="jua big">{i + 1}. {q.title}</div></div>
          <div className="bubble big"><Mine text={q.text} /></div>
          {q.fig && <FigView fig={q.fig} />}
        </div>
        <div className="card answer" data-coach="answer">
          <div className="dots">{qs.map((_, j) => (
            <button key={j} className={'dot' + (j === i ? ' now' : '') + dot(j)} disabled={left >= 0 && j > left} onClick={() => setI(j)}>{j + 1}</button>
          ))}</div>
          <div className={'ansWrap' + (done[i] ? ' locked' : '')} inert={done[i]}>
            <AnswerInput key={i} q={q} raw={raw[i]} set={(r) => setRaw(put(raw, r))} />
          </div>
          {q.decides && <div className="decides" data-coach="pin">{q.decides}</div>}
          {feedback}
        </div>
      </div>
      {used && <Memo open={memo} onClose={() => setMemo(false)} />}
      {calc && <Calc open={calcOpen} onClose={() => setCalcOpen(false)} />}
      {guiding && <Guide steps={tips} onStep={(k) => setI(qOf(tips[k]))} onDone={() => setGuiding(false)} />}
      <div className="bottom">
        <div style={{ marginRight: 'auto', display: 'flex', gap: 12 }}>
          <button className="btn sub" onClick={() => { setUsed(true); setCalcOpen(false); setMemo(!memo); }}>{memo ? '✏️ 연습장 닫기' : '✏️ 연습장'}</button>
          {calc && <button className="btn sub" onClick={() => { setMemo(false); setCalcOpen(!calcOpen); }}>{calcOpen ? '계산기 닫기' : '계산기'}</button>}
        </div>
        <button className="btn sub" disabled={i === 0} onClick={() => setI(i - 1)}>← 이전</button>
        {!done[i] && <button className="btn" disabled={ans[i].some((v) => v == null)} onClick={check}>{wrong[i] ? '다시 확인' : '확인'}</button>}
        {pass[i] && (left < 0 ? <button className="btn" onClick={() => onSubmit(ans, wrong)}>영업 준비하러 가기 →</button>
          : <button className="btn" onClick={() => setI(i < qs.length - 1 && !pass[i + 1] ? i + 1 : left)}>다음 →</button>)}
      </div>
    </>
  );
}
