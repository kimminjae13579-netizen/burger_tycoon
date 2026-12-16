// D4 영업 3분: 엔진을 1분씩 돌리고, 학생의 행동을 기록해 엔진에 넣는다.
// 조작: WASD(또는 화살표)로 걷기, Space로 가까운 일 하기 (주문 받기·버거 들기·치우기·가져다주기·재료 주문), Esc로 멈춤.
// 손님은 엔진의 줄·자리 상태를 따라 화면에서만 걷는다 (문 → 계산대 줄 → 자리 → 문). 걷는 시간은 결과에 영향이 없다.
import { useEffect, useRef, useState } from 'react';
import { ADS, COOK, DRINKS, HOURS, MENUS, SIDES, OPEN_HOUR, PLAY_SECONDS, RESTOCK, TABLES, WAIT_QUEUE_MIN } from './engine/config.ts';
import type { ItemId, MenuId } from './engine/config.ts';
import { isDrink, orderable, runDay, unitCost } from './engine/day.ts';
import type { Action, Customer, DayResult, Live, Plan, ShopState } from './engine/day.ts';
import { Boss, FRAME, Person, setFrame, stepOf, Walker } from './art.tsx';
import { ICON, itemName, won } from './plan.tsx';

const MINUTE_MS_REAL = (PLAY_SECONDS * 1000) / (HOURS * 60);
// 개발 중 확인용: 주소에 ?fast 를 붙이면 10배 빠르게 (배포판에서는 꺼짐)
const MINUTE_MS = import.meta.env.DEV && location.search.includes('fast') ? MINUTE_MS_REAL / 10 : MINUTE_MS_REAL;
const SPEED = 0.38; // 걷는 속도 (px / ms)
const R = 18; // 캐릭터 몸 반지름

type Rect = { x: number; y: number; w: number; h: number };
type P = { x: number; y: number };
const KITCHEN: Rect = { x: 30, y: 100, w: 460, h: 130 };
const SHELF: Rect = { x: 30, y: 230, w: 460, h: 38 }; // 주방 앞 선반: 완성된 음식이 칸마다 나온다
const SLOTS = 6;
const slotRect = (k: number): Rect => ({ x: SHELF.x + 8 + k * 75, y: SHELF.y, w: 68, h: SHELF.h }); // public/art/shelf.svg 칸과 같은 자리
const COUNTER: Rect = { x: 30, y: 348, w: 300, h: 42 };
const STORE: Rect = { x: 350, y: 615, w: 110, h: 70 }; // 재료 주문 (전화와 상자)
const ORDER_ZONE: Rect = { x: 24, y: 308, w: 312, h: 40 }; // 계산대 안쪽
const tableRect = (i: number): Rect => ({ x: 580 + Math.floor(i / 4) * 225, y: 128 + (i % 4) * 140, w: 110, h: 70 });
// 의자와 앉은 손님까지 테이블에 포함해, 다가가도 손님을 가리지 않는다.
const tableArea = (i: number): Rect => {
  const r = tableRect(i);
  return { ...r, x: r.x - 34, w: r.w + 34 + 22 };
};
const BOUNDS = { x0: 24, x1: 1256, y0: 110, y1: 690 };
// 손님 길: 문 → 줄 자리 → (통로 → 테이블 아래 틈) → 왼쪽 의자
const DOOR: P = { x: 75, y: 700 };
const AISLE_X = 520;
const WALK_PX_MIN = 180; // 손님 걷는 속도 (px / 게임 속 1분). 가장 먼 자리까지 약 7분
const LINE_MAX = 18; // 화면에 그리는 줄 손님 수
const spotOf = (i: number): P => ({ x: 66 + (i % 6) * 48, y: 436 + Math.floor(i / 6) * 70 });
const chairOf = (i: number): P => ({ x: tableRect(i).x - 12, y: tableRect(i).y + 40 });
const gapY = (i: number) => tableRect(i).y + tableRect(i).h + 35;
const toChair = (a: P, i: number): P[] => [{ x: AISLE_X, y: a.y }, { x: AISLE_X, y: gapY(i) }, { x: chairOf(i).x, y: gapY(i) }, chairOf(i)];
const toDoor = (a: P, seat?: number): P[] => seat == null ? [{ x: a.x, y: DOOR.y }, DOOR]
  : [{ x: a.x, y: gapY(seat) }, { x: AISLE_X, y: gapY(seat) }, { x: AISLE_X, y: DOOR.y }, DOOR];
// 알바 길: 지금 테이블 아래 틈 → 통로 → (갈 테이블 아래 틈) → 목적지
const route = (a: Actor, to: P, toSeat?: number): P[] => [
  ...(a.seat != null ? [{ x: a.x, y: gapY(a.seat) }] : []),
  { x: AISLE_X, y: a.seat != null ? gapY(a.seat) : a.y },
  ...(toSeat != null ? [{ x: AISLE_X, y: gapY(toSeat) }, { x: to.x, y: gapY(toSeat) }] : [{ x: AISLE_X, y: to.y }]),
  to,
];
const albaSpot = (i: number, job: number | 'counter'): P => (job === 'counter' ? { x: 70 + i * 46, y: 326 } : { x: tableRect(job).x + tableRect(job).w + 30, y: tableRect(job).y + 40 });
type Dir = 'front' | 'back' | 'side';
type Actor = { id: number; x: number; y: number; path: P[]; seat?: number; seatedAt?: number; out?: boolean; dir: Dir; face: number; el?: HTMLDivElement | null; sp?: HTMLDivElement | null };
// 움직인 방향 → 그림 방향 (옆모습은 오른쪽을 보고, 왼쪽이면 뒤집음)
const dirOf = (dx: number, dy: number): [Dir, number] | null => (!dx && !dy ? null : Math.abs(dx) >= Math.abs(dy) ? ['side', dx < 0 ? -1 : 1] : [dy < 0 ? 'back' : 'front', 1]);
const inRect = (p: P, r: Rect) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
const dist = (p: P, r: Rect) => Math.hypot(Math.max(r.x - p.x, 0, p.x - (r.x + r.w)), Math.max(r.y - p.y, 0, p.y - (r.y + r.h)));
const REACH = 48;

const clock = (t: number) => `${OPEN_HOUR + Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;


type Target = { k: 'order'; customer: Customer } | { k: 'pick'; seat: number } | { k: 'store' } | { k: 'clean'; seat: number } | { k: 'serve'; seat: number };
const LABEL = { order: '주문 받기', pick: '음식 들기', store: '재료 주문', clean: '치우기', serve: '가져다주기' };
function label(tg: Target) {
  if (tg.k === 'order') {
    const kind = tg.customer.eatIn ? '매장' : isDrink(tg.customer.menu) ? '음료' : '포장';
    return `${kind} ${LABEL.order}`;
  }
  if (tg.k === 'store') return LABEL.store;
  return `${tg.seat + 1}번 ${LABEL[tg.k]}`;
}
const TUTORIAL = [
  'WASD나 방향키로 걸어요. 손님이 계산대에 오면 안쪽에서 Space로 주문을 받아요.',
  '매장 손님이 자리에 앉으면 주방 앞 선반에 음식이 나와요. 선반 쪽으로 올라가서 Space로 들어요.',
  '음식과 같은 번호의 테이블로 가서 Space로 건네주세요. 직접 받은 주문은 사장님이 가져다줘야 해요.',
  '손님이 다 먹고 떠나면 테이블에 느낌표가 떠요. 옆에서 Space로 치워 주세요.',
  '포장 손님과 음료만 사는 손님은 계산대에서 받아 가요. 밀린 주문은 요리사도 도와줘요.',
  '재료가 모자라면 📦에서 Space로 더 주문하세요. 값은 1.2배고, 30분 뒤에 와요. 이제 해 봐요!',
];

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
  const me = useRef({ x: 230, y: 326, face: 1, dir: 'front' as Dir, carry: null as number | null, lock: null as number | null, lastOrder: -1 });
  const actors = useRef(new Map<Customer, Actor>());
  const nextId = useRef(0);
  const slots = useRef<(number | null)[]>(Array(SLOTS).fill(null)); // 선반 칸마다 놓인 음식의 자리 번호
  const menuOf = useRef<Record<number, ItemId>>({}); // 자리 번호 → 시킨 메뉴
  const albas = useRef<(Actor & { job?: number | 'counter' })[]>([]);
  const meEl = useRef<HTMLDivElement>(null);
  const meSp = useRef<HTMLDivElement | null>(null);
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
    me.current = { x: 230, y: 326, face: 1, dir: 'front', carry: null, lock: null, lastOrder: -1 };
    actors.current = new Map();
    slots.current = Array(SLOTS).fill(null);
    menuOf.current = {};
    albas.current = [];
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
      if (m.lock != null && L.seats[m.lock].state !== 'cleaning') m.lock = null;
      sync(L);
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

  // 엔진 상태 → 손님 그림의 갈 곳, 선반 칸
  function sync(L: Live) {
    for (const s of L.sales) if (s.seat >= 0) menuOf.current[s.seat] = s.menu;
    const A = actors.current;
    const line = L.queue.filter((c) => c.seat == null);
    for (const c of L.queue) {
      let a = A.get(c);
      if (!a) A.set(c, (a = { id: nextId.current++, x: DOOR.x, y: DOOR.y, path: [], dir: 'back', face: 1 }));
      if (c.seat != null && a.seat == null) Object.assign(a, { seat: c.seat, seatedAt: L.seats[c.seat].seatedAt, path: toChair(a, c.seat) });
      else if (c.seat == null) a.path = [spotOf(Math.min(line.indexOf(c), LINE_MAX - 1))];
    }
    const inQueue = new Set(L.queue);
    for (const [c, a] of A) {
      if (a.out) continue;
      const s = a.seat != null ? L.seats[a.seat] : undefined;
      const sitting = !!s && s.seatedAt === a.seatedAt && ['wait', 'ready', 'eating'].includes(s.state);
      if (sitting || (inQueue.has(c) && a.seat == null)) continue;
      a.out = true; // 다 먹었거나, 포장해 갔거나, 기다리다 떠남
      a.path = toDoor(a, a.seat);
    }
    // 알바: 출근하면 문에서 계산대로, 치울 자리가 생기면 그 테이블 옆으로, 퇴근하면 문으로
    L.albas.forEach((job, i) => {
      let a = albas.current[i];
      if (job == null) { if (a && !a.out) Object.assign(a, { out: true, path: route(a, DOOR), job: undefined, seat: undefined }); return; }
      if (!a || (a.out && !a.path.length)) a = albas.current[i] = { id: -1 - i, ...DOOR, path: [], dir: 'back', face: 1 };
      if (a.job === job && !a.out) return;
      const to = albaSpot(i, job);
      Object.assign(a, { out: false, job, path: route(a, to, job === 'counter' ? undefined : job) });
      a.seat = job === 'counter' ? undefined : job;
    });
    const sl = slots.current, m = me.current;
    sl.forEach((seat, k) => { if (seat != null && (L.seats[seat].state !== 'ready' || m.carry === seat)) sl[k] = null; });
    L.seats.forEach((s, i) => {
      if (s.state !== 'ready' || m.carry === i || sl.includes(i)) return;
      const k = sl.indexOf(null);
      if (k >= 0) sl[k] = i; // 칸이 모자라면 기다렸다 나옴 (안 들면 요리사가 가져다줌)
    });
  }

  function findTarget(): Target | null {
    const L = live.current, m = me.current;
    if (!L || m.lock != null) return null;
    if (m.carry != null) {
      return dist(m, tableArea(m.carry)) < REACH ? { k: 'serve', seat: m.carry } : null;
    }
    if (inRect(m, ORDER_ZONE) && m.lastOrder !== nowT()) {
      const customer = orderable(L.queue, L.seats, L.t);
      if (customer) return { k: 'order', customer };
    }
    const c: [number, Target][] = [];
    if (dist(m, STORE) < REACH && nowT() + RESTOCK.delayMin < HOURS * 60) c.push([dist(m, STORE), { k: 'store' }]);
    // 선반 앞에서는 가장 가까운 음식을 집는다. 계산대 안내와 겹치지 않게 한다.
    if (m.y < ORDER_ZONE.y && dist(m, SHELF) < REACH) {
      slots.current.forEach((seat, k) => {
        if (seat != null) c.push([dist(m, slotRect(k)), { k: 'pick', seat }]);
      });
    }
    L.seats.forEach((s, i) => {
      if (s.state !== 'dirty') return;
      const d = dist(m, tableArea(i));
      if (d < REACH) c.push([d, { k: 'clean', seat: i }]);
    });
    return c.sort((a, b) => a[0] - b[0])[0]?.[1] ?? null;
  }

  function act() {
    const tg = findTarget(), m = me.current, L = live.current;
    if (!tg || !L) return;
    const t = nowT();
    setPrompt(null);
    if (tg.k === 'order') {
      m.lastOrder = t;
      log.current.push({ t, type: 'order' });
    } else if (tg.k === 'store') {
      setShop({});
      return;
    } else if (tg.k === 'pick') {
      log.current.push({ t, type: 'pick', seat: tg.seat });
      m.carry = tg.seat;
      slots.current = slots.current.map((s) => (s === tg.seat ? null : s));
    } else if (tg.k === 'clean') {
      log.current.push({ t, type: 'clean', seat: tg.seat });
      m.lock = tg.seat;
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
    const solid = (p: P) => dist(p, KITCHEN) < R || dist(p, SHELF) < R || dist(p, COUNTER) < R || dist(p, STORE) < R || (live.current?.seats ?? []).some((_, i) => dist(p, tableArea(i)) < R - 4)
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
          const d = dirOf(dx, dy)!;
          m.dir = d[0];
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
      setFrame(meSp.current, FRAME[m.dir] + (moving ? stepOf(now) : 0));
      // 손님·알바 걷기 (게임 속 시간에 맞춰, 멈추면 같이 멈춤). 돌려주는 값: 이번에 걸었는지
      const walk = (a: Actor) => {
        let step = stop.current ? 0 : (WALK_PX_MIN / MINUTE_MS) * dt, walking = false;
        const x0 = a.x, y0 = a.y;
        while (a.path.length && step > 0) {
          const p = a.path[0], d = Math.hypot(p.x - a.x, p.y - a.y);
          walking = true;
          if (d <= step) { a.x = p.x; a.y = p.y; step -= d; a.path.shift(); }
          else { a.x += ((p.x - a.x) / d) * step; a.y += ((p.y - a.y) / d) * step; step = 0; }
        }
        const d = dirOf(a.x - x0, a.y - y0);
        if (d) [a.dir, a.face] = d;
        if (a.el) { a.el.style.left = `${a.x}px`; a.el.style.top = `${a.y}px`; a.el.style.display = a.out && !a.path.length ? 'none' : ''; }
        return walking;
      };
      const show = (a: Actor, k: number, flip: boolean) => { setFrame(a.sp, k); if (a.sp) a.sp.style.transform = flip ? 'scaleX(-1)' : ''; };
      for (const [c, a] of actors.current) {
        const walking = walk(a);
        if (a.out && !a.path.length) { actors.current.delete(c); continue; }
        const st = a.seat != null && !a.out && !a.path.length ? live.current?.seats[a.seat]?.state : undefined;
        show(a, st === 'eating' ? FRAME.eat + (Math.floor(now / 300) % 2) : st ? FRAME.sit : walking ? FRAME[a.dir] + stepOf(now) : FRAME.front, walking && a.dir === 'side' && a.face < 0);
      }
      for (const a of albas.current) {
        if (!a) continue;
        const walking = walk(a);
        const atTable = !walking && a.job != null && a.job !== 'counter'; // 테이블 오른쪽에 서서 왼쪽(테이블)을 보고 치움
        show(a, walking ? FRAME[a.dir] + stepOf(now) : atTable ? FRAME.side : FRAME.front, walking ? a.dir === 'side' && a.face < 0 : atTable);
      }
      const tg = findTarget();
      if (el && tg) {
        el.classList.toggle('promptBelow', m.y < 190 || tg.k === 'order');
        el.style.setProperty('--prompt-shift', `${Math.max(100, Math.min(1180, m.x)) - m.x}px`);
      }
      const p = tg ? label(tg) : null;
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
  const menus = (Object.keys(plan.prices) as MenuId[]).filter((x) => x in MENUS && MENUS[x].unlock <= state.day);
  const stock: ItemId[] = [...menus, ...DRINKS.filter((d) => plan.prices[d] != null && SIDES[d].unlock <= state.day)];
  const hour = OPEN_HOUR + Math.floor(t / 60);
  const cooks = 1 + (state.day >= COOK.staffUnlock ? plan.staff.filter((s) => s.from <= hour && hour < s.to).length : 0);
  const queue = (L?.queue ?? []).filter((c) => c.seat == null); // 계산대 줄 (주문하고 자리를 받은 손님은 자리로 감)
  const allSold = !!L && pendingAt.current <= t && menus.every((x) => (L.ing[x] ?? 0) === 0);

  return (
    <div className="floor">
      <div className="wall"><div className="awning" /></div>
      <div className="kitchen" style={{ left: KITCHEN.x, top: KITCHEN.y, width: KITCHEN.w, height: KITCHEN.h }}>
        <div className="cooks">{Array.from({ length: cooks }, (_, i) => <Person key={i} who={i ? 'staff' : 'cook'} small />)}</div>
      </div>
      <div className="shelf" style={{ left: SHELF.x, top: SHELF.y, width: SHELF.w, height: SHELF.h }} />
      {slots.current.map((seat, k) => seat == null ? null : (
        <div key={k} className={'dish' + (m.carry == null ? ' ready' : '')} style={{ left: slotRect(k).x, top: slotRect(k).y, width: slotRect(k).w, height: slotRect(k).h }}>
          {ICON[menuOf.current[seat] ?? 'basic']}<b>{seat + 1}</b>
        </div>
      ))}
      <div className="counter" style={{ left: COUNTER.x, top: COUNTER.y, width: COUNTER.w, height: COUNTER.h }}><span>계산대</span></div>
      <div className="floorDoor" />
      <div className="store" style={{ left: STORE.x, top: STORE.y, width: STORE.w, height: STORE.h }} />

      {[...actors.current].map(([c, a]) => {
        const li = queue.indexOf(c);
        const st = a.seat != null && !a.out ? seats[a.seat]?.state : undefined;
        const here = !a.path.length;
        return (
          <div key={a.id} ref={(el) => { a.el = el; }} className="spot actor" style={{ left: a.x, top: a.y, display: li >= LINE_MAX ? 'none' : undefined }}>
            {li >= 0 && li < 6 && !c.ordered && <span className="ask">{ICON[c.menu]}{c.drink ? ICON[c.drink] : ''}</span>}
            {st && here && st !== 'eating' && <span className="ask"><img className="ico" src="/art/wait.svg" alt="" /></span>}
            <Walker who={{ customer: a.id }} small spRef={(el) => { a.sp = el; }} />
            {li >= 0 && <span className="wait"><i style={{ width: `${Math.min(100, ((t - c.arrive) / WAIT_QUEUE_MIN) * 100)}%` }} /></span>}
          </div>
        );
      })}
      {queue.length > LINE_MAX && <div className="more" style={{ left: 66, top: 610 }}>+{queue.length - LINE_MAX}명</div>}

      {seats.map((s, i) => {
        const r = tableRect(i);
        return (
          <div key={i} className={`table ${s.state}${m.carry === i ? ' target' : ''}`} style={{ left: r.x, top: r.y, width: r.w, height: r.h }}>
            <span className="chair l" /><span className="chair r" />
            <span className="tno">{i + 1}</span>
            {s.state === 'eating' && ICON[menuOf.current[i] ?? 'basic']}
            {s.state === 'dirty' && <><img className="crumbs" src="/art/trash.svg" alt="" /><span className="alert">!</span></>}
            {s.state === 'cleaning' && <img className="sparkle" src="/art/sparkle.svg" alt="" />}
          </div>
        );
      })}

      {albas.current.map((a, i) => a && (
        <div key={'alba' + i} ref={(el) => { a.el = el; }} className="spot actor" style={{ left: a.x, top: a.y }}>
          <Walker who="alba" small spRef={(el) => { a.sp = el; }} />
        </div>
      ))}

      <div ref={meEl} className="meWrap">
        {m.carry != null && <span className="carry">{ICON[menuOf.current[m.carry] ?? 'basic']} {m.carry + 1}번</span>}
        {prompt && !stop.current && <span className="prompt"><b>Space</b> {prompt}</span>}
        <div className="flip"><Walker who="me" spRef={(el) => { meSp.current = el; }} /></div>
      </div>

      <div className="pill dayPill"><small>DAY</small>{state.day}일차</div>
      <div className="clockBadge" style={{ '--p': `${(t / (HOURS * 60)) * 100}%` } as React.CSSProperties}><small>TIME</small>{clock(t)}</div>
      <div className="pill salesPill"><div><small>오늘 매출</small>{won(L?.revenue ?? 0)}</div>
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
          <div className="row tutorial"><Boss size={150} /><div className="bubble big">{TUTORIAL[tut]}</div></div>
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
