// 개발용: 15일 영업 계획서 한눈에 보기 (주소에 ?math). 지난 기록이 없을 때 문제.
import { NEWS } from './engine/config.ts';
import { makeQuestions } from './math.ts';
import type { Q } from './math.ts';
import { firstPlan } from './plan.tsx';
import { FigView, Mine } from './mathSheet.tsx';

const KIND = { number: '숫자', coef: '빈칸 숫자', sort: '카드 나누기', plot: '점 찍기', choice: '객관식', stem: '줄기와 잎' };
const n = (v: number) => v.toLocaleString('ko-KR');
const answer = (q: Q) =>
  q.kind === 'choice' ? q.options![q.answer[0]]
  : q.kind === 'sort' ? q.cards!.map((c, i) => `${c} ${q.answer[i] > 0 ? '+' : '−'}`).join(', ')
  : q.kind === 'plot' ? q.answer.map((y, i) => `(${q.plot!.xs[i]}, ${n(y)})`).join(' ')
  : q.kind === 'stem' ? q.stems!.map((s, i) => `${s} | ${String(q.answer[i]).slice(1).split('').join(' ')}`).join('  /  ')
  : q.kind === 'coef' ? q.parts!.map((p, i) => p + (i < q.answer.length ? n(q.answer[i]) : '')).join('')
  : `${n(q.answer[0])}${q.unit ?? ''}`;

export function MathAll() {
  return (
    <div className="sheet mathAll">
      <h1 className="jua">영업 계획서 15일 모음</h1>
      {Array.from({ length: 15 }, (_, i) => i + 1).map((d) => (
        <section key={d} className="card">
          <h2 className="jua">{d}일차 · {NEWS[d].title}</h2>
          {makeQuestions(d, firstPlan(), []).map((q, j) => (
            <div key={j} className="maq">
              <div className="jua">{j + 1}. {q.title} <span className="muted small">({KIND[q.kind]})</span></div>
              <Mine text={q.text} />
              {q.fig && <FigView fig={q.fig} />}
              {q.options && <div className="muted">보기: {q.options.join(' / ')}</div>}
              <div className="goodText">{q.free ? `정답 없음 (결정 문항, 예시 답: ${answer(q)})` : `정답: ${answer(q)}`}</div>
              <div className="muted">힌트: {q.hint(q.answer.map(() => 0))}</div>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
