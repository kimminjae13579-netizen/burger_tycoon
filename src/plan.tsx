// D2 영업 계획서
import { useState } from 'react';
import { Boss } from './art.tsx';
import type { CoachStep } from './story.ts';
import { ADS, ALBA, BULK, COOK, HOURS, MENUS, NEWS, OPEN_HOUR, PRICE_STEP, SIDES, TABLES, UPGRADES } from './engine/config.ts';
import type { AdId, ItemId, UpgradeId } from './engine/config.ts';
import { basePrice, unitCost, unlockedMenus, unlockedSides } from './engine/day.ts';
import type { Plan, Shift } from './engine/day.ts';

export const won = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`;
const CLOSE = OPEN_HOUR + HOURS;
// 메뉴 그림 (public/art, Figma에서 만든 SVG). 글자 크기에 맞춰 커진다
export const ICON = Object.fromEntries((['basic', 'cheese', 'chicken', 'bulgogi', 'shrimp', 'premium', 'soda', 'cider', 'fries', 'icecream'] as ItemId[])
  .map((it) => [it, <img className="ico" src={`/art/${it}.svg`} alt="" />])) as Record<ItemId, React.ReactElement>;
export const itemName = (it: ItemId) => (it in MENUS ? MENUS[it as keyof typeof MENUS].name : SIDES[it as keyof typeof SIDES].name);
const unlockOf = (it: ItemId) => (it in MENUS ? MENUS[it as keyof typeof MENUS].unlock : SIDES[it as keyof typeof SIDES].unlock);

export const firstPlan = (): Plan => ({
  prices: { basic: MENUS.basic.base, soda: SIDES.soda.base }, qty: { basic: 50, soda: 30 }, albas: [], staff: [], ads: [], buy: [], tables: TABLES.start, predict: 0,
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
// 수학 계획서에서 정한 칸: 안의 버튼을 모두 못 누르게
const Lock = ({ on, children }: { on: boolean; children: React.ReactNode }) => (on ? <fieldset className="lock" disabled>{children}</fieldset> : <>{children}</>);
const LockTag = ({ show }: { show: boolean }) => (show ? <span className="lockTag">🔒 수학 계획서</span> : null);

type Tab = 'menu' | 'ing' | 'people' | 'ads' | 'shop' | 'predict';

type Props = { day: number; owned: UpgradeId[]; tables: number; initial: Plan; onSubmit: (p: Plan) => void; coach?: CoachStep[]; locked?: string[] };

export function PlanSheet({ day, owned, tables, initial, onSubmit, coach = [], locked = [] }: Props) {
  const L = (k: string) => locked.includes(k);
  const [plan, setPlan] = useState<Plan>(() => structuredClone(initial));
  const [tab, setTab] = useState<Tab>(coach[0]?.tab ?? 'menu');
  const [step, setStep] = useState(0);
  const nextStep = () => { const n = step + 1; setStep(n); if (coach[n]) setTab(coach[n].tab); };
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
    ['menu', '🍔 메뉴·가격', true],
    ['ing', '🥬 재료', true],
    ['people', '🧑‍🍳 사람', day >= ALBA.unlock],
    ['ads', '📣 광고', ads.length > 0],
    ['shop', '🏠 가게', day >= TABLES.unlock || upgrades.length > 0],
    ['predict', '🎯 예상', true],
  ];

  const shiftRows = (kind: 'albas' | 'staff', label: string, max: number, pay: number) => (
    <Lock on={L(kind)}><div className="block">
      <div className="row head"><span className="name">{label} <LockTag show={L(kind)} /></span><span className="muted">시급 {won(pay * wage)}</span></div>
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
            <button key={id} className={'tab' + (tab === id ? ' on' : '')} onClick={() => setTab(id)}>{label}</button>
          ))}
        </div>

        <div className="form">
          {tab === 'menu' && <>
            <h3>오늘 팔 메뉴와 가격</h3>
            {items.map((it) => {
              const base = basePrice(it, owned);
              const on = plan.prices[it] != null;
              return (
                <div className="menuRow" key={it}>
                  <div className="icon">{ICON[it]}</div>
                  <div><div className="name">{itemName(it)} <New show={unlockOf(it) === day} /><LockTag show={L('price:' + it) || L('menu:' + it)} /></div><div className="muted small">재료 1세트 {won(unitCost(it, day, plan))}</div></div>
                  {on ? <Lock on={L('price:' + it)}><Stepper value={plan.prices[it]!} step={PRICE_STEP} min={base / 2} max={base * 2} show={won} set={(v) => up((p) => { p.prices[it] = v; })} /></Lock> : <span />}
                  <div className="muted small right">본점 가격 {won(base)} <Lock on={L('price:' + it) || L('menu:' + it)}><Toggle on={on} set={(v) => up((p) => {
                    if (v) { p.prices[it] = base; p.qty[it] ??= 0; } else delete p.prices[it];
                  })} /></Lock></div>
                </div>
              );
            })}
            {news.group && (
              <div className="menuRow">
                <div className="icon">🏫</div>
                <div><div className="name">단체 주문 받기 <New show /></div>
                  <div className="muted small">{itemName(news.group.menu)} {news.group.qty}개 · {news.group.at}시~{news.group.due}시에 만들기 · {Math.round((1 - news.group.discount) * 100)}% 할인 · 재료는 따로 준비</div></div>
                <span />
                <div className="right"><Toggle on={!!plan.group} set={(v) => up((p) => { p.group = v; })} /></div>
              </div>
            )}
          </>}

          {tab === 'ing' && <>
            <h3>재료 <span className="muted small">{BULK.slice().reverse().map((b) => `${b.min}개 이상 ${b.off * 100}%`).join(' · ')} 할인</span></h3>
            {selling.map((it) => (
              <div className="menuRow" key={it}>
                <div className="icon">{ICON[it]}</div>
                <div><div className="name">{itemName(it)} <LockTag show={L('qty:' + it)} /></div><div className="muted small">1세트 {won(unitCost(it, day, plan))}</div></div>
                <Lock on={L('qty:' + it)}><Stepper value={plan.qty[it] ?? 0} step={10} min={0} max={cap} set={(v) => up((p) => { p.qty[it] = v; })} /></Lock>
                <div className="muted small right">{cap < 999 ? `최대 ${cap}개` : ''}</div>
              </div>
            ))}
          </>}

          {tab === 'people' && <>
            <h3>사람</h3>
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
                  <div><div className="name">{ADS[a].name} <New show={ADS[a].unlock === day} /><LockTag show={L('ads')} /></div><div className="muted small">{won(cost)} · {ADS[a].hours}시간</div></div>
                  {i >= 0 ? <Stepper value={plan.ads[i].at} step={1} min={OPEN_HOUR} max={CLOSE - 1} show={(v) => `${v}시 시작`} set={(v) => up((p) => { p.ads[i].at = v; })} /> : <span />}
                  <div className="right"><Lock on={L('ads')}><Toggle on={i >= 0} set={(v) => up((p) => { if (v) p.ads.push({ type: a, at: 11 }); else p.ads.splice(i, 1); })} /></Lock></div>
                </div>
              );
            })}
          </>}

          {tab === 'shop' && <>
            <h3>가게</h3>
            <div className="menuRow">
              <div className="icon">🪑</div>
              <div><div className="name">테이블 <New show={day === TABLES.unlock} /><LockTag show={L('tables')} /></div><div className="muted small">1개 {won(TABLES.price)} · 지금 {tables}개</div></div>
              <Lock on={L('tables')}><Stepper value={Math.max(tables, plan.tables)} step={1} min={tables} max={Math.max(tables, TABLES.max)} set={(v) => up((p) => { p.tables = v; })} /></Lock>
              <div className="muted small right">{plan.tables > tables ? won((plan.tables - tables) * TABLES.price) : ''}</div>
            </div>
            {upgrades.map((u) => (
              <div className="menuRow" key={u}>
                <div className="icon">🛠️</div>
                <div><div className="name">{UPGRADES[u].name} <New show={UPGRADES[u].unlock === day} /></div><div className="muted small">{won(UPGRADES[u].cost)}</div></div>
                <span />
                <div className="right">{owned.includes(u) ? <span className="muted">보유 중</span>
                  : <Toggle on={plan.buy.includes(u)} set={(v) => up((p) => { p.buy = v ? [...p.buy, u] : p.buy.filter((x) => x !== u); })} />}</div>
              </div>
            ))}
          </>}

          {tab === 'predict' && <>
            <h3>예상</h3>
            <div className="menuRow">
              <div className="icon">🎯</div>
              <div className="name">버거 예상 판매량</div>
              <Stepper value={plan.predict} step={10} min={0} max={9999} set={(v) => up((p) => { p.predict = v; })} />
              <span />
            </div>
          </>}

          <div className="tip">{news.title}</div>
        </div>

        <div className="timeline">
          <h4>오늘 시간표</h4>
          <div className="hours"><span />{Array.from({ length: HOURS }, (_, i) => <span key={i}>{OPEN_HOUR + i}</span>)}</div>
          {bars.length === 0 && <div className="lane grid-bg"><span className="lbl" /></div>}
          {bars.map((b, i) => (
            <div className="lane grid-bg" key={i}>
              <span className="lbl">{b.label}</span>
              <div className="bar" style={{ gridColumn: `${b.s.from - OPEN_HOUR + 2} / ${b.s.to - OPEN_HOUR + 2}`, background: b.color }}>{b.text}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="bottom">
        <button className="btn sub" onClick={() => setPlan(structuredClone(initial))}>어제와 같게</button>
        <button className="btn" disabled={selling.length === 0} onClick={() => setConfirm(true)}>제출 →</button>
      </div>

      {step < coach.length && (
        <div className="coach">
          <Boss size={70} />
          <div className="bubble">{coach[step].text}</div>
          <button className="btn small teal" onClick={nextStep}>{step < coach.length - 1 ? '다음 ▶' : '알겠어요'}</button>
        </div>
      )}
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
