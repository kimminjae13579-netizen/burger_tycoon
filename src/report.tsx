// D5 매니저의 보고서 + S5 지난 보고서
import { useState } from 'react';
import { DAYS, HOURS, MENUS, NEWS, OPEN_HOUR, ORDER_MIX } from './engine/config.ts';
import type { ItemId, MenuId } from './engine/config.ts';
import { unitCost } from './engine/day.ts';
import type { DayResult, Plan } from './engine/day.ts';
import { Boss } from './art.tsx';
import { grade } from './math.ts';
import type { Q } from './math.ts';
import { AnswerInput, toAns } from './mathSheet.tsx';
import { itemName, won } from './plan.tsx';
import type { Ans, DayRow } from './save.ts';

// 매니저 한마디: 손해가 큰 원인부터 2개, 정답 대신 질문으로 (docs/상세기획.md 1-1)
export function ownerSays(day: number, plan: Plan, r: DayResult): string[] {
  const menus = (Object.keys(r.sold) as ItemId[]).filter((x) => x in MENUS) as MenuId[];
  const avg = menus.length ? menus.reduce((s, x) => s + (plan.prices[x] ?? 0), 0) / menus.length : 0;
  const out: [number, string][] = [];
  if (r.lost.capacity) out.push([r.lost.capacity * avg, `주방이 밀려서 손님 ${r.lost.capacity}명이 그냥 돌아갔어요. 만드는 손이 모자랐던 건 아닐까요?`]);
  const first = (Object.entries(r.soldOutAt) as [ItemId, number][]).sort((a, b) => a[1] - b[1])[0];
  if (r.lost.ingredient && first) {
    const h = OPEN_HOUR + Math.floor(first[1] / 60);
    out.push([r.lost.ingredient * avg, `${itemName(first[0])} 재료가 ${h}시에 떨어졌어요. 몇 개면 충분했을까요?`]);
  }
  const waste = (Object.entries(r.waste) as [ItemId, number][]).filter(([, n]) => n > 0);
  const wasteN = waste.reduce((s, [, n]) => s + n, 0);
  if (wasteN) out.push([waste.reduce((s, [it, n]) => s + n * unitCost(it, day, plan), 0), `재료 ${wasteN}개를 버렸네요. 아깝지 않나요?`]);
  if (r.lost.seat) out.push([r.lost.seat * avg, `앉을 자리가 없어서 ${r.lost.seat}명이 떠났어요. 테이블이 몇 개 필요했을까요?`]);
  const lines = out.sort((a, b) => b[0] - a[0]).slice(0, 2).map((x) => x[1]);
  if (r.bonus > 0) lines.push('예상한 판매량이 실제와 거의 같았어요! 계산을 잘하셨네요.');
  if (!lines.length) lines.push(r.profit >= 0 ? '오늘 장사 정말 잘하셨어요!' : '오늘은 왜 손해가 났을까요? 영수증을 같이 봐요.');
  return lines;
}

function MathReview({ qs, row, readOnly, onRetry }: { qs: Q[]; row: DayRow; readOnly: boolean; onRetry: (i: number, a: Ans) => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const [raw, setRaw] = useState<string[]>([]);
  const shown = (q: Q, a: Ans) => q.kind === 'sort' ? '카드 나누기' : q.kind === 'plot' ? '점 찍기' : q.kind === 'stem' ? '줄기와 잎 그림' : q.kind === 'choice' ? (q.options![a[0] ?? -1] ?? '빈칸') : q.kind === 'coef'
    ? q.parts!.map((p, i) => p + (i < a.length ? (a[i]?.toLocaleString('ko-KR') ?? '□') : '')).join('') : a[0] == null ? '빈칸' : `${a[0].toLocaleString('ko-KR')}${q.unit ?? ''}`;
  return (
    <div className="sec card">
      <h4>✏️ 수학 계획서 돌아보기</h4>
      {qs.map((q, i) => {
        const a = row.math_answers?.[i] ?? [];
        const ok = row.math_result?.[i] ?? false;
        const re = row.math_retry?.[i];
        return (
          <div className="q" key={i}>
            <span className={ok ? 'ok' : 'no'}>{ok ? '✓' : '✗'}</span><span>{i + 1}. {q.title}</span><span className="muted">{shown(q, a)}</span>
            {!ok && <div className="qhint">
              🧑‍🍳 {q.hint(a)}
              {re ? <div className={re.ok ? 'goodText' : ''}>{re.ok ? '🧑‍🍳 이제 맞았어요!' : `🧑‍🍳 아쉬워요. ${q.hint(re.ans)}`}</div>
                : !readOnly && (open === i
                  ? <div className="retry"><AnswerInput q={q} raw={raw} set={setRaw} /><button className="mini" onClick={() => { onRetry(i, toAns(q, raw)); setOpen(null); }}>내기</button></div>
                  : <div><button className="mini" onClick={() => { setOpen(i); setRaw([]); }}>다시 풀어 보기</button></div>)}
            </div>}
          </div>
        );
      })}
    </div>
  );
}

type Props = { row: DayRow; qs: Q[]; cashBefore: number; readOnly?: boolean; onRetry?: (i: number, a: Ans) => void };

export function Report({ row, qs, cashBefore, readOnly = false, onRetry = () => {} }: Props) {
  const r = row.result!;
  const g = NEWS[row.day].group;
  const max = Math.max(1, ...r.hourlyArrivals);
  const c = r.cost;
  const costRows: [string, number][] = [['재료비', c.ingredient], ['포장 상자', c.pack ?? 0], ['요리사 · 임대료', c.fixed], ['알바 · 직원', c.labor], ['광고', c.ads], ['테이블 구입', c.tables], [NEWS[row.day]?.fee?.name ?? '기타', c.fee ?? 0], ['가게 개선', c.upgrades]];
  return (
    <div className="report">
      <div className="side">
        <Boss size={120} pose={r.profit >= 0 ? 'report' : 'think'} />
        <div className="bubble">오늘 <b>{r.burgersSold}개</b>를 팔았네요.<br />{r.profit >= 0 ? <><b>{won(r.profit)}</b>을 벌었어요!</> : <>그런데 <b>{won(-r.profit)}</b> 손해예요.<br />왜 그랬을까요?</>}</div>
        <div className="bubble"><b>💬 매니저 한마디</b>{ownerSays(row.day, row.plan, r).map((l, i) => <div key={i} className="say">"{l}"</div>)}</div>
      </div>
      <div className="scroll">
        <div className="sec receipt">
          <h4>🧾 {row.day}일차 장사</h4>
          {(Object.entries(r.sold) as [ItemId, number][]).map(([it, n]) => <div className="rrow" key={it}><span>{itemName(it)} {n}개</span><span>+{won(n * (row.plan.prices[it] ?? 0))}</span></div>)}
          {r.sets > 0 && <div className="rrow minus"><span>세트 할인 {r.sets}개</span><span>−{won(r.sets * ORDER_MIX.setDiscount)}</span></div>}
          {g && row.plan.group && (r.groupDone
            ? <div className="rrow"><span>단체 주문 {g.qty}개</span><span>+{won(g.qty * (row.plan.prices[g.menu] ?? MENUS[g.menu].base) * g.discount)}</span></div>
            : <div className="rrow minus"><span>단체 주문 {g.due}시까지 못 만듦</span><span>+0원</span></div>)}
          {costRows.filter(([, v]) => v > 0).map(([l, v]) => <div className="rrow minus" key={l}><span>{l}</span><span>−{won(v)}</span></div>)}
          <div className="rrow total"><span>순이익</span><span className={r.profit < 0 ? 'down' : ''}>{won(r.profit)}</span></div>
          {r.bonus > 0 && <div className="rrow"><span>예상 보너스</span><span>+{won(r.bonus)}</span></div>}
          <div className="rrow total"><span>자산</span><span>{won(cashBefore + r.profit + r.bonus)}</span></div>
        </div>
        <div className="colStack">
          <div className="sec card">
            <h4>🎯 계획 vs 실제</h4>
            <div className="vs">
              <span /><span className="h">예상</span><span className="h">실제</span>
              <span>버거 판매량</span><span>{row.plan.predict}개</span><span>{r.burgersSold}개</span>
            </div>
            {r.bonus > 0 && <span className="stamp">예상 보너스 +{won(r.bonus)}</span>}
          </div>
          <div className="sec card">
            <h4>⏰ 시간대별 손님과 판매</h4>
            <div className="chart">{r.hourlyArrivals.map((n, h) => (
              <div key={h} className="barCol" style={{ height: `${(n / max) * 100}%` }}><i style={{ height: `${n ? (Math.min(n, r.hourlySold[h]) / n) * 100 : 0}%` }} /></div>
            ))}</div>
            <div className="xl">{Array.from({ length: HOURS }, (_, h) => <span key={h}>{OPEN_HOUR + h}</span>)}</div>
          </div>
        </div>
        {qs.length > 0 && <MathReview qs={qs} row={row} readOnly={readOnly} onRetry={onRetry} />}
      </div>
    </div>
  );
}

export function PastReports({ rows, onOpen, onRetryFrom }: { rows: DayRow[]; onOpen: (d: number) => void; onRetryFrom: (d: number) => void }) {
  const done = rows.filter((d) => d.active && d.result).sort((a, b) => a.day - b.day);
  const max = Math.max(1, ...done.map((d) => Math.abs(d.profit!)));
  const [ask, setAsk] = useState<number | null>(null);
  return (
    <div className="past">
      <div className="pastChart">{Array.from({ length: DAYS }, (_, i) => {
        const d = done.find((x) => x.day === i + 1);
        const p = d?.profit ?? 0;
        return <div key={i} className="pcol"><div className={'pbar' + (p < 0 ? ' neg' : '')} style={{ height: `${(Math.abs(p) / max) * 45}%` }} /><span>{i + 1}</span></div>;
      })}</div>
      <div className="dayCards">{done.map((d) => (
        <div key={d.day} className="card dayCard">
          <div className="jua big">{d.day}일차</div>
          <div className={d.profit! < 0 ? 'down' : ''}>{won(d.profit!)}</div>
          {d.math_result && <div className="muted small">수학 {d.math_result.filter(Boolean).length}/{d.math_result.length}</div>}
          <div className="row"><button className="btn sub small" onClick={() => onOpen(d.day)}>보기</button><button className="btn sub small" onClick={() => setAsk(d.day)}>다시하기</button></div>
        </div>
      ))}</div>
      {ask != null && (
        <div className="modal">
          <div className="card dialog">
            <p className="jua big">{ask}일부터 다시 해요. {ask}일 이후 기록은 모두 지워져요.</p>
            <div className="row end">
              <button className="btn sub" onClick={() => setAsk(null)}>취소</button>
              <button className="btn" onClick={() => onRetryFrom(ask)}>다시하기</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
export const gradeAll = (qs: Q[], a: Ans[]) => qs.map((q, i) => grade(q, a[i] ?? []));
