// D5 매니저의 보고서 + S5 지난 보고서
import { ADS, BOX_BASE_PLUS, DAYS, HOURS, MENUS, NEWS, OPEN_HOUR, ORDER_MIX } from './engine/config.ts';
import type { ItemId, MenuId } from './engine/config.ts';
import { unitCost } from './engine/day.ts';
import type { DayResult, Plan } from './engine/day.ts';
import { Boss } from './art.tsx';
import { grade } from './math.ts';
import type { Q } from './math.ts';
import { ansText } from './mathSheet.tsx';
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
  if (!lines.length) lines.push(r.profit >= 0 ? '오늘 장사 정말 잘하셨어요!' : '오늘은 왜 손해가 났을까요? 영수증을 같이 봐요.');
  return lines;
}

// 다시 풀기 없이 보기만 한다. 📌 오늘 영업에 쓰인 문항은 여기서 처음 맞았는지 알려 준다
function MathReview({ qs, row }: { qs: Q[]; row: DayRow }) {
  return (
    <div className="sec card mathReview">
      <h4>✏️ 영업 계획서 돌아보기</h4>
      {qs.map((q, i) => {
        const a = row.math_answers?.[i] ?? [];
        const ok = row.math_result?.[i] ?? false, fixed = ok && !!row.math_tries?.[i];
        if (q.free) return ( // 채점하지 않는 문항: 내 답만
          <div className="q" key={i}>
            <span>·</span><span>{i + 1}. {q.title} 📌</span>
            <div className="qhint"><div>내 답: {ansText(q, a)}</div></div>
          </div>
        );
        return (
          <div className="q" key={i}>
            <span className={ok ? 'ok' : 'no'}>{ok ? '✓' : '✗'}</span><span>{i + 1}. {q.title}{fixed && ' (고쳐서 맞힘)'}{q.decides && ' 📌'}</span>
            <div className="qhint">
              <div>내 답: {ansText(q, a)}</div>
              {!ok && <><div className="goodText">정답: {ansText(q, q.answer)}</div><div>{q.hint(a)}</div></>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

type Props = { row: DayRow; qs: Q[]; cashBefore: number; mathBonus?: number };

export function Report({ row, qs, cashBefore, mathBonus = 0 }: Props) {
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
        <div className="colStack"><div className="sec receipt">
          <h4>🧾 {row.day}일차 장사</h4>
          {(Object.entries(r.sold) as [ItemId, number][]).map(([it, n]) => <div className="rrow" key={it}><span>{itemName(it)} {n}개</span><span>+{won(n * ((row.plan.prices[it] ?? 0) + (it in MENUS && r.owned.includes('box') ? BOX_BASE_PLUS : 0)))}</span></div>)}
          {r.sets > 0 && <div className="rrow minus"><span>세트 할인 {r.sets}개</span><span>−{won(r.sets * ORDER_MIX.setDiscount)}</span></div>}
          {g && (r.groupAccepted
            ? (r.groupDone
              ? <div className="rrow"><span>{g.from} 단체 주문 {g.qty}개</span><span>+{won(g.qty * ((row.plan.prices[g.menu] ?? MENUS[g.menu].base) + (r.owned.includes('box') ? BOX_BASE_PLUS : 0)) * g.discount)}</span></div>
              : <div className="rrow minus"><span>{g.from} 단체 주문 {g.due}시까지 못 만듦</span><span>+0원</span></div>)
            : <div className="rrow"><span className="muted">{g.from} 단체 주문 {g.qty}개 (거절하거나 대답 안 함)</span><span>+0원</span></div>)}
          {costRows.filter(([, v]) => v > 0).map(([l, v]) => <div className="rrow minus" key={l}><span>{l}</span><span>−{won(v)}</span></div>)}
          {row.plan.adRoll && row.plan.ads.length > 0 && <div className="muted small">오늘 광고 손님: {row.plan.ads.map((a) => `${ADS[a.type].name} 1시간에 ${row.plan.adRoll?.[a.type] ?? '?'}명`).join(' · ')}</div>}
          <div className="rrow total"><span>순이익</span><span className={r.profit < 0 ? 'down' : 'up'}>{won(r.profit)}</span></div>
          {mathBonus > 0 && <div className="rrow"><span>수학 지원금</span><span>+{won(mathBonus)}</span></div>}
          <div className="rrow total"><span>자산</span><span>{won(cashBefore + r.profit + mathBonus)}</span></div>
        </div>
          <div className="sec card">
            <h4>⏰ 시간대별 손님과 판매</h4>
            <div className="chart">{r.hourlyArrivals.map((n, h) => (
              <div key={h} className="barCol" style={{ height: `${(n / max) * 100}%` }}><i style={{ height: `${n ? (Math.min(n, r.hourlySold[h]) / n) * 100 : 0}%` }} /></div>
            ))}</div>
            <div className="xl">{Array.from({ length: HOURS }, (_, h) => <span key={h}>{OPEN_HOUR + h}</span>)}</div>
          </div>
        </div>
        {qs.length > 0 && <MathReview qs={qs} row={row} />}
      </div>
    </div>
  );
}

// 지난 날은 보기만 한다 (다시하기는 오늘 보고서에서만)
export function PastReports({ rows, onOpen }: { rows: DayRow[]; onOpen: (d: number) => void }) {
  const done = rows.filter((d) => d.active && d.result).sort((a, b) => a.day - b.day);
  const max = Math.max(1, ...done.map((d) => Math.abs(d.profit!)));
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
          {d.math_result && <div className="muted small">수학 {d.math_result.filter((v) => v === true).length}/{d.math_result.filter((v) => v !== null).length}</div>}
          <div className="row"><button className="btn sub small" onClick={() => onOpen(d.day)}>보기</button></div>
        </div>
      ))}</div>
    </div>
  );
}
export const gradeAll = (qs: Q[], a: Ans[]) => qs.map((q, i) => (q.free ? null : grade(q, a[i] ?? [])));
