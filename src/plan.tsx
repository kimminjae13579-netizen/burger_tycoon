// D2 영업 준비
import { ART } from './art.tsx';
import { FigView } from './mathSheet.tsx';
import { TabIcon } from './tabIcons.tsx';
import { useState } from 'react';
import { Guide } from './guide.tsx';
import type { CoachStep } from './story.ts';
import { ADS, ALBA, BULK, COOK, HOURS, MATH_FX, MENUS, NEWS, OPEN_HOUR, PRICE_STEP, SIDES, TABLES, UPGRADES } from './engine/config.ts';
import type { AdId, ItemId, UpgradeId } from './engine/config.ts';
import { adRange, basePrice, unitCost, unlockedMenus, unlockedSides } from './engine/day.ts';
import type { DayResult, Plan, Shift } from './engine/day.ts';

export const won = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`;
const CLOSE = OPEN_HOUR + HOURS;
// 메뉴 그림 (public/art, Figma에서 만든 SVG). 글자 크기에 맞춰 커진다
export const ICON = Object.fromEntries((['basic', 'cheese', 'chicken', 'bulgogi', 'shrimp', 'premium', 'soda', 'cider', 'fries', 'icecream'] as ItemId[])
  .map((it) => [it, <img className="ico" src={`${ART}${it}.svg`} alt="" />])) as Record<ItemId, React.ReactElement>;
export const itemName = (it: ItemId) => (it in MENUS ? MENUS[it as keyof typeof MENUS].name : SIDES[it as keyof typeof SIDES].name);
const unlockOf = (it: ItemId) => (it in MENUS ? MENUS[it as keyof typeof MENUS].unlock : SIDES[it as keyof typeof SIDES].unlock);

export const firstPlan = (): Plan => ({
  prices: { basic: MENUS.basic.base, soda: SIDES.soda.base }, qty: { basic: 50, soda: 30 }, albas: [], staff: [], ads: [], buy: [], tables: TABLES.start,
});

type StepProps = { value: number; step: number; min: number; max: number; set: (v: number) => void; show?: (v: number) => string };
function Stepper({ value, step, min, max, set, show }: StepProps) {
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  return (
    <div className="stepper">
      <button className="sq" disabled={value <= min} onClick={() => set(clamp(value - step))}>−</button>
      {show ? <span className="val">{show(value)}</span>
        : <input className="val" type="number" value={value} onChange={(e) => set(clamp(Math.floor(Number(e.target.value) || 0)))} />}
      <button className="sq" disabled={value >= max} onClick={() => set(clamp(value + step))}>+</button>
    </div>
  );
}
const Toggle = ({ on, set }: { on: boolean; set: (v: boolean) => void }) => (
  <button className={'toggle' + (on ? ' on' : '')} onClick={() => set(!on)} aria-pressed={on} />
);
const New = ({ show }: { show: boolean }) => (show ? <span className="new">NEW</span> : null);
const hourOf = (h: number) => `${h}시`;
// 영업 계획서에서 정한 칸: 안의 버튼을 모두 못 누르게
const Lock = ({ on, children }: { on: boolean; children: React.ReactNode }) => (on ? <fieldset className="lock" disabled>{children}</fieldset> : <>{children}</>);
const LockTag = ({ show }: { show: boolean }) => (show ? <span className="lockTag">🔒 영업 계획서</span> : null);

type Tab = 'menu' | 'people' | 'ads' | 'shop';

type Props = { day: number; cash: number; prev?: DayResult; owned: UpgradeId[]; tables: number; initial: Plan; onSubmit: (p: Plan) => void; coach?: CoachStep[]; locked?: string[] };

const CUM_GRAPH_DAY = 5; // 4일 영업 계획서가 누적 그래프 문제

export function PlanSheet({ day, cash, prev, owned, tables, initial, onSubmit, coach = [], locked = [] }: Props) {
  const L = (k: string) => locked.includes(k);
  // 그날 나온 메뉴는 모두 판다 (켜기 스위치 없음). 영업 계획서 📌에서 안 팔기로 한 메뉴(menu: 잠금)만 뺀다
  const sellAll = (src: Plan) => {
    const p = structuredClone(src);
    for (const it of [...unlockedMenus(day), ...unlockedSides(day)] as ItemId[])
      if (p.prices[it] == null && !L('menu:' + it)) { p.prices[it] = basePrice(it, owned); p.qty[it] ??= it in MENUS ? 50 : 30; }
    return p;
  };
  const [plan, setPlan] = useState<Plan>(() => sellAll(initial));
  const [tab, setTab] = useState<Tab>(coach[0]?.tab ?? 'menu');
  const [guiding, setGuiding] = useState(coach.length > 0);
  const [confirm, setConfirm] = useState(false);
  const up = (f: (p: Plan) => void) => setPlan((p) => { const n = structuredClone(p); f(n); return n; });

  const news = NEWS[day];
  const items: ItemId[] = [...unlockedMenus(day), ...unlockedSides(day)];
  const selling = items.filter((it) => plan.prices[it] != null);
  const ads = (Object.keys(ADS) as AdId[]).filter((a) => ADS[a].unlock <= day);
  const upgrades = (Object.keys(UPGRADES) as UpgradeId[]).filter((u) => UPGRADES[u].unlock <= day);
  const wage = news.wage ?? 1;
  const cap = news.ingredientCap ?? 999;

  const tabs: [Tab, string, boolean][] = [
    ['menu', '메뉴·가격', true],
    ['people', '알바', day >= ALBA.unlock],
    ['ads', '광고', ads.length > 0],
    ['shop', '가게', day >= TABLES.unlock || upgrades.length > 0],
  ];

  const shiftRows = (kind: 'albas' | 'staff', label: string, max: number, pay: number) => (
    <Lock on={L(kind)}><div className="block" data-coach={kind}>
      <div className="row head"><span className="name">{label} <LockTag show={L(kind)} /></span><span className="muted">시급 {won(pay * wage)}{kind === 'staff' && <small className="staffNote"> · 주방 조리 속도가 빨라집니다</small>}</span></div>
      {plan[kind].map((s, i) => (
        <div className="row" key={i}>
          <span className="name">{label} {i + 1}</span>
          <Stepper value={s.from} step={1} min={OPEN_HOUR} max={s.to - 1} show={hourOf} set={(v) => up((p) => { p[kind][i].from = v; })} />
          <span>~</span>
          <Stepper value={s.to} step={1} min={s.from + 1} max={CLOSE} show={hourOf} set={(v) => up((p) => { p[kind][i].to = v; })} />
          <button className="btn sub small" onClick={() => up((p) => { p[kind].splice(i, 1); })}>빼기</button>
        </div>
      ))}
      {plan[kind].length < max && (
        <button className="btn sub small" onClick={() => up((p) => { p[kind].push({ from: 11, to: 15 }); })}>+ {label}</button>
      )}
    </div></Lock>
  );

  const bars: { label: string; s: Shift; color: string; text: string }[] = [
    ...plan.albas.map((s, i) => ({ label: `알바 ${i + 1}`, s, color: 'var(--coral)', text: `${s.from}~${s.to}시` })),
    ...plan.staff.map((s, i) => ({ label: `직원 ${i + 1}`, s, color: 'var(--teal)', text: `${s.from}~${s.to}시` })),
    ...plan.ads.map((a) => ({ label: '광고', s: { from: a.at, to: Math.min(CLOSE, a.at + ADS[a.type].hours) }, color: 'var(--mustard)', text: `${ADS[a.type].name} ${ADS[a.type].hours}시간` })),
  ];

  return (
    <>
      <div className="plan">
        <div className="tabs">
          {tabs.filter((t) => t[2]).map(([id, label]) => (
            <button key={id} data-coach={'tab-' + id} className={'tab' + (tab === id ? ' on' : '')} onClick={() => setTab(id)}><TabIcon id={id} />{label}</button>
          ))}
        </div>

        <div className="form" data-coach="form">
          {tab === 'menu' && <>
            <h3 data-coach="bulk">오늘 팔 메뉴 <span className="muted small">재료 {BULK.slice().reverse().map((b) => `${b.min}개 이상 ${b.off * 100}%`).join(' · ')} 할인</span></h3>
            {day >= MATH_FX.boxFrom && <div className="muted small">포장 손님 1명마다 포장비 {won(MATH_FX.boxCost[plan.box ?? 0])}이 들어요 (포장 상자 값)</div>}
            <div className="menuRow both head muted small"><span /><span /><span>가격</span><span>재료 (개){cap < 999 ? ` · 최대 ${cap}개` : ''}</span></div>
            {items.map((it) => {
              const base = basePrice(it, owned);
              const on = plan.prices[it] != null;
              return (
                <div className="menuRow both" key={it} data-coach={'row-' + it}>
                  <div className="icon">{ICON[it]}</div>
                  <div><div className="name">{itemName(it)} <New show={unlockOf(it) === day} /><LockTag show={L('price:' + it) || L('menu:' + it) || L('qty:' + it)} /></div><div className="muted small">재료 1세트 {won(unitCost(it, day, plan))}</div>{prev && <div className="muted small prevSold">어제 {prev.sold[it] ?? 0}개 팔림 · 남은 {prev.waste[it] ?? 0}개</div>}</div>
                  {on ? <Lock on={L('price:' + it)}><Stepper value={plan.prices[it]!} step={PRICE_STEP} min={base / 2} max={base * 2} show={won} set={(v) => up((p) => { p.prices[it] = v; })} /></Lock> : <span />}
                  {on ? <div data-coach={'ing-' + it}><Lock on={L('qty:' + it)}><Stepper value={plan.qty[it] ?? 0} step={5} min={0} max={cap} set={(v) => up((p) => { p.qty[it] = v; })} /></Lock></div>
                    : <span className="muted small">영업 계획서에서 안 팔기로 했어요</span>}
                </div>
              );
            })}
          </>}

          {tab === 'people' && <>
            <h3>알바</h3>
            {shiftRows('albas', '알바', ALBA.max, ALBA.wage)}
            {day >= COOK.staffUnlock && shiftRows('staff', '직원', COOK.staffMax, COOK.staffWage)}
          </>}

          {tab === 'ads' && <>
            <h3>광고</h3>
            {ads.map((a) => {
              const i = plan.ads.findIndex((x) => x.type === a);
              const cost = a === 'flyer' && news.flyerCost ? news.flyerCost : ADS[a].cost;
              return (
                <div className="menuRow" key={a}>
                  <div className="icon">📣</div>
                  <div><div className="name">{ADS[a].name} <New show={ADS[a].unlock === day} /><LockTag show={L('ads')} /></div><div className="muted small">{won(cost)} · {ADS[a].hours}시간 · 1시간에 손님 {adRange(a, day)[0] === adRange(a, day)[1] ? adRange(a, day)[0] : `${adRange(a, day)[0]}~${adRange(a, day)[1]}`}명 더</div></div>
                  {i >= 0 ? <Stepper value={plan.ads[i].at} step={1} min={OPEN_HOUR} max={CLOSE - 1} show={(v) => `${v}시 시작`} set={(v) => up((p) => { p.ads[i].at = v; })} /> : <span />}
                  <div className="right"><Lock on={L('ads')}><Toggle on={i >= 0} set={(v) => up((p) => { if (v) p.ads.push({ type: a, at: 11 }); else p.ads.splice(i, 1); })} /></Lock></div>
                </div>
              );
            })}
          </>}

          {tab === 'shop' && <>
            <h3>가게</h3>
            <div className="menuRow" data-coach="tables">
              <div className="icon">🪑</div>
              <div><div className="name">테이블 <New show={day === TABLES.unlock} /><LockTag show={L('tables')} /></div><div className="muted small">1개 {won(TABLES.price)} · 지금 {tables}개</div></div>
              <Lock on={L('tables')}><Stepper value={Math.max(tables, plan.tables)} step={1} min={tables} max={Math.min(TABLES.max, tables + Math.max(0, Math.floor(cash / TABLES.price)))} set={(v) => up((p) => { p.tables = v; })} /></Lock>
              <div className="muted small right">{plan.tables > tables ? won((plan.tables - tables) * TABLES.price) : ''}</div>
            </div>
            {upgrades.map((u) => (
              <div className="menuRow" key={u} data-coach={'up-' + u}>
                <div className="icon">🛠️</div>
                <div><div className="name">{UPGRADES[u].name} <New show={UPGRADES[u].unlock === day} /></div><div className="muted small">{won(UPGRADES[u].cost)} · {UPGRADES[u].effect}</div></div>
                <span />
                <div className="right">{owned.includes(u) ? <span className="muted">보유 중</span>
                  : <Toggle on={plan.buy.includes(u)} set={(v) => { if (v && !window.confirm(`${UPGRADES[u].name} (${won(UPGRADES[u].cost)})\n\n한 번 사면 되돌릴 수 없어요. 사시겠어요?`)) return; up((p) => { p.buy = v ? [...p.buy, u] : p.buy.filter((x) => x !== u); }); }} />}</div>
              </div>
            ))}
          </>}

          <div className="tip">{news.title}</div>
        </div>

        <div className="timeline" data-coach="timeline">
          <p className="hoursNote">영업 10시~20시 (10시간)</p>
          <h4>오늘 시간표</h4>
          <div className="hours"><span />{Array.from({ length: HOURS }, (_, i) => <span key={i}>{OPEN_HOUR + i}</span>)}</div>
          {bars.length === 0 && <div className="lane grid-bg"><span className="lbl" /></div>}
          {bars.map((b, i) => (
            <div className="lane grid-bg" key={i}>
              <span className="lbl">{b.label}</span>
              <div className="bar" style={{ gridColumn: `${b.s.from - OPEN_HOUR + 2} / ${b.s.to - OPEN_HOUR + 2}`, background: b.color }}>{b.text}</div>
            </div>
          ))}
          {/* 4일 누적 그래프 문제 다음 날부터: 어제 온 손님을 모두 더해 간 그래프 */}
          {prev && day >= CUM_GRAPH_DAY && <>
            <h4 className="cumTitle">어제 온 손님과 판 음식 (누적)</h4>
            <FigView fig={{ type: 'line', labels: Array.from({ length: HOURS + 1 }, (_, i) => `${OPEN_HOUR + i}`), x: '시각', y: '누적(명·개)', name: '온 손님', name2: '판 음식(세트는 1개)',
              values: prev.hourlyArrivals.reduce((a, n) => [...a, a.at(-1)! + n], [0]).map(Math.round),
              values2: prev.hourlySold.reduce((a, n) => [...a, a.at(-1)! + n], [0]).map(Math.round) }} />
          </>}
        </div>
      </div>

      <div className="bottom">
        <button className="btn sub" onClick={() => setPlan(sellAll(initial))}>어제와 같게</button>
        <button className="btn" data-coach="submit" disabled={selling.length === 0} onClick={() => setConfirm(true)}>제출 →</button>
      </div>

      {guiding && <Guide steps={coach} onStep={(k) => setTab(coach[k].tab)} onDone={() => setGuiding(false)} />}
      {confirm && (
        <div className="modal">
          <div className="card dialog">
            <p className="jua big">제출하면 오늘 계획은 고칠 수 없어요.</p>
            <div className="row end">
              <button className="btn sub" onClick={() => setConfirm(false)}>취소</button>
              <button className="btn" onClick={() => onSubmit(plan)}>제출</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
