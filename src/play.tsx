// D4 영업 3분: 엔진을 1분씩 돌리고, 학생의 행동을 기록해 엔진에 넣는다.
// 조작: WASD(또는 화살표)로 걷기, Space로 가까운 일 하기 (주문 받기·버거 들기·치우기·가져다주기·재료 주문), Esc로 멈춤.
// shortcut: 캐릭터·가구는 CSS 도형으로 그린다. 9-6에서 그림으로 바꾼다.
import { useEffect, useRef, useState } from 'react';
import { ADS, COOK, DRINKS, HOURS, MENUS, SIDES, OPEN_HOUR, PLAY_SECONDS, RESTOCK, TABLES, WAIT_QUEUE_MIN } from './engine/config.ts';
import type { ItemId, MenuId } from './engine/config.ts';
import { isDrink, orderable, runDay, unitCost } from './engine/day.ts';
import type { Action, DayResult, Live, Plan, ShopState } from './engine/day.ts';
import { itemName, won } from './plan.tsx';

const MINUTE_MS_REAL = (PLAY_SECONDS * 1000) / (HOURS * 60);
// 개발 중 확인용: 주소에 ?fast 를 붙이면 10배 빠르게 (배포판에서는 꺼짐)
const MINUTE_MS = import.meta.env.DEV && location.search.includes('fast') ? MINUTE_MS_REAL / 10 : MINUTE_MS_REAL;
const SPEED = 0.38; // 걷는 속도 (px / ms)
const R = 18; // 캐릭터 몸 반지름

type Rect = { x: number; y: number; w: number; h: number };
type P = { x: number; y: number };
const KITCHEN: Rect = { x: 30, y: 100, w: 400, h: 96 };
const PASS: Rect = { x: 316, y: 170, w: 114, h: 26 }; // 주방 창구 (완성된 버거가 나오는 곳)
const COUNTER: Rect = { x: 30, y: 250, w: 300, h: 42 };
const STORE: Rect = { x: 220, y: 600, w: 110, h: 70 }; // 재료 주문 (전화와 상자)
const ORDER_ZONE: Rect = { x: 30, y: 196, w: 270, h: 54 }; // 계산대 안쪽
const tableRect = (i: number): Rect => ({ x: 530 + Math.floor(i / 4) * 180, y: 130 + (i % 4) * 135, w: 110, h: 70 });
const BOUNDS = { x0: 24, x1: 1256, y0: 110, y1: 690 };
const inRect = (p: P, r: Rect) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
const dist = (p: P, r: Rect) => Math.hypot(Math.max(r.x - p.x, 0, p.x - (r.x + r.w)), Math.max(r.y - p.y, 0, p.y - (r.y + r.h)));
const REACH = 34;

const SKIN = ['#ffd9b8', '#f5c49c', '#e8b48a', '#ffe0c7'];
const HAIR = ['#5B4636', '#2f2a28', '#c77d4a', '#e9b949', '#8b5a3c', '#d16d6d'];
const SHIRT = ['#8fb8de', '#b9a3d9', '#9ccf8f', '#f2a65a', '#e7838f', '#7fc8c0'];
const pick = <T,>(a: T[], n: number) => a[Math.abs(n) % a.length];
const clock = (t: number) => `${OPEN_HOUR + Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;

export function Chibi({ n, shirt, hair, hat, small }: { n: number; shirt?: string; hair?: string; hat?: 'cap' | 'chef'; small?: boolean }) {
  return (
    <div className={'chibi' + (small ? ' small' : '')} style={{ '--skin': pick(SKIN, n), '--hair': hair ?? pick(HAIR, n * 3 + 1), '--shirt': shirt ?? pick(SHIRT, n * 7 + 2) } as React.CSSProperties}>
      <div className="cbody" /><div className="chead" /><div className={hat ? `hat ${hat}` : 'hair'} />
    </div>
  );
}

type Target = { k: 'order' } | { k: 'pick' } | { k: 'store' } | { k: 'clean'; seat: number } | { k: 'serve'; seat: number };
const LABEL = { order: '주문 받기', pick: '버거 들기', store: '재료 주문', clean: '치우기', serve: '가져다주기' };
const TUTORIAL = [
  'WASD로 걸어 다녀. 계산대 안쪽에 서서 Space를 누르면 줄 선 손님의 주문을 받아.',
  '손님은 버거만, 콜라만, 세트로 사. 콜라만 사는 손님은 주문하면 바로 받아 간단다.',
  '주문을 받아야 요리사가 버거를 만들어. 아무도 안 받으면 요리사가 천천히 받는단다.',
  '다 먹고 떠난 자리는 더러워져. 가까이 가서 Space로 치워야 다음 손님이 앉을 수 있어.',
  '주방 창구에 버거가 나오면 Space로 들고, 기다리는 손님 자리에서 Space로 가져다줘.',
  '재료가 모자라면 📦에서 Space로 더 주문해. 값은 1.2배고, 30분 뒤에 와. 이제 해 보자!',
];
const ICON: Partial<Record<ItemId, string>> = { soda: '🥤', cider: '🫧', basic: '🍔', cheese: '🧀', chicken: '🍗', bulgogi: '🥩', shrimp: '🦐', premium: '👑' };

type Props = { state: ShopState; plan: Plan; tutorial: boolean; onFinish: (r: DayResult, log: Action[]) => void };

export function Play({ state, plan, tutorial, onFinish }: Props) {
  const [run, setRun] = useState(0);
  const [, rerender] = useState(0);
  const [paused, setPaused] = useState(false);
  const [tut, setTut] = useState(tutorial ? 0 : -1);
  const [done, setDone] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pop, setPop] = useState<{ n: number; text: string } | null>(null);
  const [prompt, setPrompt] = useState<string | null>(null);
  const log = useRef<Action[]>([]);
  const gen = useRef<Generator<Live, DayResult> | null>(null);
  const live = useRef<Live | null>(null);
  const me = useRef({ x: 230, y: 223, face: 1, carry: null as number | null, lock: null as number | null, lockAt: 0, lastOrder: 0 });
  const meEl = useRef<HTMLDivElement>(null);
  const keys = useRef(new Set<string>());
  const stop = useRef(false); // 멈춤·안내·끝 (걷기·일하기 막기)
  const soldOut = useRef(new Set<string>());
  const timers = useRef<number[]>([]);
  const ended = useRef(false);
  const lastRev = useRef(0);
  const pendingAt = useRef(-1); // 주문한 재료가 도착하는 게임 속 분
  const [shop, setShop] = useState<Partial<Record<ItemId, number>> | null>(null);
  stop.current = paused || done || tut >= 0 || !!shop;
  const refresh = () => rerender((x) => x + 1);
  const say = (text: string, low = false) => setMsg((cur) => (low && cur ? cur : text));
  const nowT = () => (live.current?.t ?? -1) + 1;
  const nextTut = () => setTut((v) => (v < TUTORIAL.length - 1 ? v + 1 : -1));

  // 하루 시작 (처음부터 다시 포함)
  useEffect(() => {
    log.current = [];
    gen.current = runDay(state, plan, log.current);
    live.current = null;
    me.current = { x: 230, y: 223, face: 1, carry: null, lock: null, lockAt: 0, lastOrder: 0 };
    soldOut.current = new Set();
    ended.current = false;
    lastRev.current = 0;
    pendingAt.current = -1;
    setDone(false);
    refresh();
    return () => { timers.current.forEach(clearTimeout); timers.current = []; };
  }, [run]);

  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(() => setMsg(null), 2500);
    return () => clearTimeout(id);
  }, [msg]);

  // 게임 시계: 1분씩
  useEffect(() => {
    if (paused || done || tut >= 0 || shop) return;
    const id = setInterval(() => {
      if (ended.current) return;
      const r = gen.current!.next();
      if (r.done) return finish(r.value);
      const L = (live.current = r.value);
      events(L);
      const m = me.current;
      if (m.lock != null && (!['dirty', 'cleaning'].includes(L.seats[m.lock].state) || performance.now() - m.lockAt > 3000)) m.lock = null;
      if (m.carry != null && L.seats[m.carry].state !== 'ready') m.carry = null; // 요리사가 먼저 가져다줌
      refresh();
    }, MINUTE_MS);
    return () => clearInterval(id);
  }, [paused, done, tut, run, !!shop]);

  function finish(r: DayResult) {
    ended.current = true;
    setDone(true);
    timers.current.push(window.setTimeout(() => onFinish(r, log.current), 1500));
  }
  // 버거를 다 팔면 남은 시간을 행동 없이 끝까지 돌린다 (그 뒤에 할 수 있는 일이 없어 결과가 같다)
  function closeEarly() {
    if (ended.current) return;
    let r = gen.current!.next();
    while (!r.done) r = gen.current!.next();
    finish(r.value);
  }

  function events(L: Live) {
    if (L.revenue > lastRev.current) setPop({ n: L.t, text: `+${won(L.revenue - lastRev.current)}` });
    lastRev.current = L.revenue;
    if (L.restocked) say('추가 재료가 도착했어요');
    if (L.t % 60 === 0) {
      const hour = OPEN_HOUR + L.t / 60;
      plan.albas.forEach((s) => { if (s.from === hour) say('알바가 출근했어요'); if (s.to === hour) say('알바가 퇴근했어요'); });
      if (state.day >= COOK.staffUnlock) plan.staff.forEach((s) => { if (s.from === hour) say('직원이 출근했어요'); if (s.to === hour) say('직원이 퇴근했어요'); });
      plan.ads.forEach((a) => { if (a.at === hour) say(`${ADS[a.type].name} 광고 시작!`); });
    }
    for (const [it, n] of Object.entries(L.ing)) {
      if ((it in MENUS || isDrink(it as ItemId)) && n === 0 && !soldOut.current.has(it)) { soldOut.current.add(it); say(`${itemName(it as ItemId)} 재료가 떨어졌어요`); }
    }
    if (L.left > 0) say('손님이 기다리다 떠났어요', true);
  }

  function findTarget(): Target | null {
    const L = live.current, m = me.current;
    if (!L || m.lock != null) return null;
    const c: [number, Target][] = [];
    if (inRect(m, ORDER_ZONE) && orderable(L.queue, L.seats)) c.push([0, { k: 'order' }]);
    if (dist(m, STORE) < REACH && nowT() + RESTOCK.delayMin < HOURS * 60) c.push([dist(m, STORE), { k: 'store' }]);
    if (m.carry == null && dist(m, PASS) < REACH && L.seats.some((s) => s.state === 'ready')) c.push([dist(m, PASS), { k: 'pick' }]);
    L.seats.forEach((s, i) => {
      const d = dist(m, tableRect(i));
      if (d >= REACH) return;
      if (s.state === 'dirty') c.push([d, { k: 'clean', seat: i }]);
      else if (s.state === 'ready' && m.carry === i) c.push([d, { k: 'serve', seat: i }]);
    });
    return c.sort((a, b) => a[0] - b[0])[0]?.[1] ?? null;
  }

  function act() {
    const tg = findTarget(), m = me.current, L = live.current;
    if (!tg || !L) return;
    const t = nowT();
    if (tg.k === 'order') {
      if (performance.now() - m.lastOrder < MINUTE_MS) return; // 게임 속 1분에 1명
      m.lastOrder = performance.now();
      log.current.push({ t, type: 'order' });
    } else if (tg.k === 'store') {
      setShop({});
      return;
    } else if (tg.k === 'pick') {
      const w = L.seats.map((s, i) => [s, i] as const).filter(([s]) => s.state === 'ready').sort((a, b) => a[0].until - b[0].until);
      if (w.length) m.carry = w[0][1];
    } else if (tg.k === 'clean') {
      log.current.push({ t, type: 'clean', seat: tg.seat });
      m.lock = tg.seat; m.lockAt = performance.now();
    } else {
      log.current.push({ t, type: 'serve', seat: tg.seat });
      m.carry = null;
    }
    refresh();
  }

  // 키보드
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (e.code === 'Space' || e.code === 'Enter') {
        if (e.repeat) return;
        if (tut >= 0) return nextTut();
        if (e.code === 'Enter' && allSold && !stop.current) return closeEarly();
        if (!stop.current && e.code === 'Space') act();
        return;
      }
      if (e.code === 'Escape' && shop) return setShop(null);
      if (e.code === 'Escape' && tut < 0 && !done) setPaused((p) => !p);
      keys.current.add(e.code);
    };
    const up = (e: KeyboardEvent) => { keys.current.delete(e.code); };
    const blur = () => keys.current.clear();
    addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', blur);
    return () => { removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', blur); };
  });

  // 걷기 (매 프레임, 화면 다시 그리기와 따로)
  useEffect(() => {
    let raf = 0, last = performance.now();
    const solid = (p: P) => dist(p, KITCHEN) < R || dist(p, COUNTER) < R || dist(p, STORE) < R || (live.current?.seats ?? []).some((_, i) => dist(p, tableRect(i)) < R - 4)
      || p.x < BOUNDS.x0 || p.x > BOUNDS.x1 || p.y < BOUNDS.y0 || p.y > BOUNDS.y1;
    const loop = (now: number) => {
      const dt = Math.min(50, now - last);
      last = now;
      const m = me.current, k = keys.current;
      let moving = false;
      if (!stop.current && m.lock == null) {
        const dx = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
        const dy = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
        if (dx || dy) {
          const step = (SPEED * dt) / Math.hypot(dx, dy);
          if (!solid({ x: m.x + dx * step, y: m.y })) m.x += dx * step;
          if (!solid({ x: m.x, y: m.y + dy * step })) m.y += dy * step;
          if (dx) m.face = dx;
          moving = true;
        }
      }
      const el = meEl.current;
      if (el) {
        el.style.left = `${m.x}px`;
        el.style.top = `${m.y}px`;
        el.style.setProperty('--face', String(m.face));
        el.classList.toggle('walking', moving);
      }
      const tg = findTarget();
      const p = tg ? LABEL[tg.k] : null;
      setPrompt((cur) => (cur === p ? cur : p));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [run]);

  const L = live.current;
  const m = me.current;
  const t = L?.t ?? 0;
  const seats = L?.seats ?? Array.from({ length: Math.max(state.tables ?? TABLES.start, state.day >= TABLES.unlock ? plan.tables : 0) }, () => ({ state: 'clean' as const, seatedAt: 0, until: 0, byPlayer: false }));
  const onPass = seats.filter((s, i) => s.state === 'ready' && i !== m.carry).length;
  const menus = (Object.keys(plan.prices) as MenuId[]).filter((x) => x in MENUS && MENUS[x].unlock <= state.day);
  const stock: ItemId[] = [...menus, ...DRINKS.filter((d) => plan.prices[d] != null && SIDES[d].unlock <= state.day)];
  const hour = OPEN_HOUR + Math.floor(t / 60);
  const cooks = 1 + (state.day >= COOK.staffUnlock ? plan.staff.filter((s) => s.from <= hour && hour < s.to).length : 0);
  const queue = (L?.queue ?? []).filter((c) => c.seat == null); // 주문하고 앉은 손님은 자리에서 그림
  const allSold = !!L && pendingAt.current <= t && menus.every((x) => (L.ing[x] ?? 0) === 0);

  return (
    <div className="floor">
      <div className="wall"><div className="awning" /></div>
      <div className="kitchen" style={{ left: KITCHEN.x, top: KITCHEN.y, width: KITCHEN.w, height: KITCHEN.h }}>
        <div className="grill" />
        <div className="cooks">{Array.from({ length: cooks }, (_, i) => <Chibi key={i} n={i + 40} hat="chef" shirt="#fff" small />)}</div>
      </div>
      <div className={'pass' + (onPass && m.carry == null ? ' ready' : '')} style={{ left: PASS.x, top: PASS.y, width: PASS.w, height: PASS.h }}>
        {'🍔'.repeat(Math.min(onPass, 4))}{onPass > 4 ? `+${onPass - 4}` : ''}
      </div>
      <div className="counter" style={{ left: COUNTER.x, top: COUNTER.y, width: COUNTER.w, height: COUNTER.h }}><span>계산대</span></div>
      <div className="floorDoor" />
      <div className="store" style={{ left: STORE.x, top: STORE.y, width: STORE.w, height: STORE.h }}>📦📞</div>

      {queue.slice(0, 18).map((c, i) => (
        <div key={i} className="spot" style={{ left: 66 + (i % 6) * 48, top: 335 + Math.floor(i / 6) * 74 }}>
          {!c.ordered && i < 6 && <span className="ask">{ICON[c.menu]}{c.drink ? ICON[c.drink] : ''}</span>}
          <Chibi n={c.arrive * 7 + i} small />
          <span className="wait"><i style={{ width: `${Math.min(100, ((t - c.arrive) / WAIT_QUEUE_MIN) * 100)}%` }} /></span>
        </div>
      ))}
      {queue.length > 18 && <div className="more" style={{ left: 66, top: 560 }}>+{queue.length - 18}명</div>}

      {seats.map((s, i) => {
        const r = tableRect(i);
        return (
          <div key={i} className={`table ${s.state}${m.carry === i ? ' target' : ''}`} style={{ left: r.x, top: r.y, width: r.w, height: r.h }}>
            <span className="chair l" /><span className="chair r" />
            <span className="tno">{i + 1}</span>
            {['wait', 'ready', 'eating'].includes(s.state) && <div className="seated"><Chibi n={s.seatedAt * 5 + i} small />{s.state === 'eating' ? <span className="plate">🍔</span> : <span className="ask">⏳</span>}</div>}
            {s.state === 'dirty' && <><span className="crumbs">🍟🥤</span><span className="alert">!</span></>}
            {s.state === 'cleaning' && <span className="sparkle">✨</span>}
          </div>
        );
      })}

      {(L?.albas ?? []).map((a, i) => a == null ? null : (
        <div key={i} className="spot" style={a === 'counter' ? { left: 70 + i * 46, top: 200 } : { left: tableRect(a).x - 40, top: tableRect(a).y + 10 }}>
          <Chibi n={i + 90} shirt="#F28C7C" hair="#5B4636" small />
        </div>
      ))}

      <div ref={meEl} className="meWrap">
        {m.carry != null && <span className="carry">🍔 {m.carry + 1}번</span>}
        {prompt && !stop.current && <span className="prompt"><b>Space</b> {prompt}</span>}
        <div className="flip"><Chibi n={3} shirt="#4FB3A9" hat="cap" /></div>
      </div>

      <div className="pill dayPill">{state.day}일차</div>
      <div className="clockBadge" style={{ '--p': `${(t / (HOURS * 60)) * 100}%` } as React.CSSProperties}><span>{clock(t)}</span></div>
      <div className="pill salesPill"><span className="coin" />{won(L?.revenue ?? 0)}
        <button className="sq" onClick={() => setPaused(true)} aria-label="멈춤">❚❚</button></div>
      {L?.group && <div className="pill groupPill">🏫 단체 주문 {L.group.done ? '완료!' : `${L.group.made} / ${L.group.qty}`}</div>}
      {pop && <div key={pop.n} className="pop">{pop.text}</div>}
      {msg && <div className="pill banner">{msg}</div>}
      {allSold && !done ? (
        <div className="pill stockPill">버거를 다 팔았어요! <button className="btn teal" onClick={closeEarly}>영업 마치기 <b className="key">Enter</b></button></div>
      ) : <div className="pill stockPill">
        {stock.map((x) => {
          const left = L?.ing[x] ?? plan.qty[x] ?? 0;
          const total = Math.max(plan.qty[x] ?? 0, left);
          return <div key={x} className="row">{ICON[x]} <span className="meter"><i style={{ width: `${total ? (left / total) * 100 : 0}%` }} /></span> {left}</div>;
        })}
      </div>}

      {tut >= 0 && (
        <div className="modal" onClick={nextTut}>
          <div className="row tutorial"><div className="boss" style={{ width: 150, height: 150 }} /><div className="bubble big">{TUTORIAL[tut]}</div></div>
        </div>
      )}
      {shop && (
        <div className="modal">
          <div className="card dialog restock">
            <p className="jua big">재료 추가 주문 <span className="muted small">{RESTOCK.delayMin}분 뒤 도착</span></p>
            {stock.map((x) => (
              <div className="row" key={x}>
                <span className="name">{ICON[x]} {itemName(x)}</span><span className="muted small">1개 {won(unitCost(x, state.day, plan) * RESTOCK.markup)}</span>
                <button className="sq" disabled={!shop[x]} onClick={() => setShop({ ...shop, [x]: (shop[x] ?? 0) - 10 })}>−</button>
                <span className="val">{shop[x] ?? 0}</span>
                <button className="sq" onClick={() => setShop({ ...shop, [x]: (shop[x] ?? 0) + 10 })}>+</button>
              </div>
            ))}
            <div className="row end">
              <b>{won(stock.reduce((s, x) => s + (shop[x] ?? 0) * unitCost(x, state.day, plan) * RESTOCK.markup, 0))}</b>
              <button className="btn sub" onClick={() => setShop(null)}>닫기</button>
              <button className="btn teal" disabled={!stock.some((x) => shop[x])} onClick={() => {
                const t = nowT();
                log.current.push({ t, type: 'restock', qty: shop });
                pendingAt.current = t + RESTOCK.delayMin;
                say('재료를 주문했어요');
                setShop(null);
              }}>주문하기</button>
            </div>
          </div>
        </div>
      )}
      {paused && !done && (
        <div className="modal">
          <div className="card dialog">
            <p className="jua big">잠깐 멈췄어요</p>
            <div className="row end">
              <button className="btn sub" onClick={() => { setPaused(false); setRun(run + 1); }}>처음부터 다시</button>
              <button className="btn teal" onClick={() => setPaused(false)}>계속하기</button>
            </div>
          </div>
        </div>
      )}
      {done && <div className="modal"><div className="endText">영업 끝!</div></div>}
    </div>
  );
}
