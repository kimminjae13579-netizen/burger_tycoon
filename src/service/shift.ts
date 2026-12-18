import {
  ADS,
  ALBA,
  HOURS,
  MENUS,
  NEWS,
  OPEN_HOUR,
  RESTOCK,
  SERVICE,
  SIDES,
  WAIT_QUEUE_MIN,
  WAIT_SEAT_MIN,
} from '../engine/config.ts';
import type { ItemId } from '../engine/config.ts';
import { isDrink, orderable, runDay } from '../engine/day.ts';
import type { Action, Customer, DayResult, Live, Plan, Priority, ShopState } from '../engine/day.ts';
import { advance, distance, door, layout, lineSpot } from './layout.ts';
import type { Point, Task, Duty } from './layout.ts';

export const end = HOURS * 60;
export const clock = (t: number) => OPEN_HOUR + Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
export const taskName = (j: Task) => {
  switch (j.kind) {
    case 'order':
      return '주문 받기';
    case 'store':
      return '재료 주문';
    case 'pick':
      return j.seat + 1 + '번 음식 들기';
    case 'serve':
      return j.seat + 1 + '번에 건네기';
    case 'clean':
      return j.seat + 1 + '번 치우기';
  }
};
export const roles = { order: '주문', serve: '서빙', clean: '청소' };
export const periods = [
  '아침 영업',
  '아침 영업',
  '점심 피크',
  '점심 피크',
  '오후 영업',
  '오후 영업',
  '오후 영업',
  '저녁 영업',
  '저녁 피크',
  '마감 준비',
];
export type Tone = 'coin' | 'bell' | 'clean' | 'notice';
export type Actor = Point & {
  id: number;
  path: Point[];
  seat?: number;
  job?: string; // 알바가 하는 일 (자리 번호·order·hand·counter)
  out?: boolean;
  seatedAt?: number;
  el?: HTMLDivElement | null;
  sp?: HTMLDivElement | null;
  flip?: boolean;
  face?: 'side' | 'front' | 'back'; // 보고 있는 방향 (대각선에서 바로 바뀌지 않도록 기억)
};
type Ticket = { task: Task; route: Point[]; stamp?: number };
const actor = (id: number, p: Point): Actor => ({ id, ...p, path: [] });
const atDesk = (i: number) => ({ x: 561 + (i % 3) * 66, y: 216 + Math.floor(i / 3) * 50 }); // 알바 대기 자리: 테이블(x 780~)과 겹치지 않게 두 줄로

// 실시간 입력과 이동은 화면에서 처리하고, 매출에 영향을 주는 행동만 분 단위로 기록한다.
export class ShiftGame {
  readonly log: Action[] = [];
  private engine: Generator<Live, DayResult>;
  live: Live;
  result?: DayResult;
  map: ReturnType<typeof layout>;
  me = actor(-1, { x: 562, y: 320 });
  visitors = new Map<Customer, Actor>();
  crew: (Actor | undefined)[] = [];
  private serial = 0;
  private line: Customer[] = [];
  private receipt: { t: number; menu: ItemId; drink?: ItemId }[] = [];
  private lastAction = -1;
  private cleaning?: number;
  private lastBanner = -99;
  private lastLoss = -99;
  private prevStock = new Set<ItemId>();
  banner = '';
  pop?: { t: number; amount: number };
  ready: number[] = [];
  dirty: number[] = [];
  stock: ItemId[];
  ad = '';
  duty?: Duty;
  ticket?: Ticket;
  private wait?: Point[]; // 사장(auto) 주문: 손님이 없어도 주문 자리로 가서 기다리는 길
  sound: (tone: Tone) => void = () => {};
  readonly state: ShopState;
  readonly plan: Plan;
  constructor(state: ShopState, plan: Plan) {
    this.state = state;
    this.plan = plan;
    this.engine = runDay(state, plan, this.log);
    this.live = this.engine.next().value as Live;
    this.map = layout(this.live.seats.length);
    this.stock = Object.keys(this.live.ing) as ItemId[];
    this.sync();
  }
  get t() {
    return this.live.t;
  }
  get hour() {
    return OPEN_HOUR + Math.floor(this.t / 60);
  }
  get waiting() {
    return this.line;
  }
  get busy() {
    return this.cleaning != null || this.lastAction === this.t;
  }
  get carried() {
    return this.live.carrying;
  }
  get canOrder() {
    return this.t + 1 + RESTOCK.delayMin < end;
  }
  get soldOut() {
    return (
      this.stock.filter((k) => k in MENUS).every((k) => !this.live.ing[k]) &&
      !this.live.deliveries.length &&
      !this.ready.length &&
      this.carried == null &&
      !this.log.some((a) => a.t > this.t && a.type === 'restock')
    );
  }
  get seatsFree() {
    return this.live.seats.filter((s) => s.state === 'clean').length;
  }
  get activeAlbas() {
    return this.live.albas.filter((a) => a != null).length;
  }
  get urgent() {
    return this.line.filter((c) => this.patience(c) >= 0.72).length;
  }
  patience(c: Customer) {
    const needsSeat = c.eatIn && !c.ordered && !this.seatsFree;
    return Math.min(1, (this.t - c.arrive) / (needsSeat ? WAIT_SEAT_MIN : WAIT_QUEUE_MIN));
  }
  recent(x: ItemId) {
    return this.receipt.filter((s) => s.menu === x || s.drink === x).length;
  }
  transit(x: ItemId) {
    return this.live.deliveries.reduce((n, p) => n + (p.qty[x] ?? 0), 0);
  }
  low(x: ItemId) {
    const remaining = (this.live.ing[x] ?? 0) + this.transit(x);
    return remaining <= Math.max(SERVICE.lowStock, Math.ceil((this.recent(x) * RESTOCK.delayMin) / SERVICE.recentMin));
  }
  get message() {
    return this.t - this.lastBanner < 8 ? this.banner : '';
  }
  say(s: string) {
    this.lastBanner = this.t;
    this.banner = s;
  }
  get customer() {
    return orderable(this.live.queue, this.live.seats, this.t);
  }
  // 알바가 서는 자리: 사장 자리보다 40 왼쪽. 몸(폭 66)과 스프라이트 여백이 테이블·의자와 겹치지 않게
  private beside(seat: number) {
    const g = this.map.goal({ kind: 'clean', seat });
    return { x: g.x - 40, y: g.y };
  }
  private snapshot(j: Task) {
    return 'seat' in j ? this.live.seats[j.seat].seatedAt : undefined;
  }
  valid(j: Task) {
    if (this.carried != null) return j.kind === 'serve' && this.carried === j.seat;
    switch (j.kind) {
      case 'order':
        return !!this.customer;
      case 'pick':
        return this.ready.includes(j.seat);
      case 'clean':
        return this.dirty.includes(j.seat);
      case 'store':
        return this.canOrder;
      default:
        return false;
    }
  }
  suggest(duty?: Duty): Task | undefined {
    if (this.carried != null) return { kind: 'serve', seat: this.carried };
    const clean: Task | undefined = this.dirty.length ? { kind: 'clean', seat: this.dirty[0] } : undefined;
    const pick: Task | undefined = this.ready.length ? { kind: 'pick', seat: this.ready[0] } : undefined;
    const order: Task | undefined = this.customer ? { kind: 'order' } : undefined;
    if (duty) return { clean, serve: pick, order }[duty];
    if (!this.seatsFree && clean) return clean;
    return pick || order || clean;
  }
  nearby(): Task | undefined {
    if (this.busy) return;
    const p = this.me;
    const options: Task[] = [];
    if (this.carried != null) options.push({ kind: 'serve', seat: this.carried });
    else {
      if (this.ready.length) options.push({ kind: 'pick', seat: this.ready[0] });
      if (this.customer) options.push({ kind: 'order' });
      for (const seat of this.dirty) options.push({ kind: 'clean', seat });
      if (this.canOrder) options.push({ kind: 'store' });
    }
    const dist = (j: Task) => distance(p, j.kind === 'clean' ? this.map.booths[j.seat] : this.map.goal(j));
    return options.filter((j) => this.map.near(p, j)).sort((a, b) => dist(a) - dist(b))[0];
  }
  stop() {
    this.ticket = undefined;
    this.duty = undefined;
    this.wait = undefined;
    this.live.holdOrders = false;
  }
  assign(duty: Duty) {
    if (this.state.day < SERVICE.assistDay) return;
    const prev = this.duty;
    this.stop();
    if (prev === duty) return;
    this.duty = duty;
    this.live.holdOrders = duty === 'order';
  }
  priority(priority: Priority) {
    if (this.state.day >= ALBA.unlock && this.plan.albas.length) {
      this.log.push({ t: this.t + 1, type: 'priority', priority });
      this.say('알바 · ' + roles[priority] + ' 우선');
    }
  }
  // 영업 중 들어온 단체 주문에 대답한다
  answerGroup(accept: boolean) {
    if (this.live.group?.state !== 'wait') return;
    this.log.push({ t: this.t + 1, type: 'group', accept });
    this.say(accept ? '단체 주문을 받았어요' : '단체 주문을 거절했어요');
  }
  // 포장: 계산대에 놓인 음식을 한 개 건네준다
  hand() {
    if (!this.live.counter.length) return;
    this.log.push({ t: this.t + 1, type: 'hand' });
    this.say('포장 건네기');
  }
  restock(qty: Plan['qty']) {
    if (!this.canOrder) return;
    this.log.push({ t: this.t + 1, type: 'restock', qty: { ...qty } });
    this.say(clock(this.t + 1 + RESTOCK.delayMin) + ' 재료 도착 예정');
  }
  // 키보드 동작은 이동 예약과 분리한다. 주문은 오직 이 경로에서만 접수한다.
  space() {
    this.stop();
    if (this.busy || this.t >= end - 1) return false;
    const task = this.nearby();
    if (task?.kind === 'store') return true;
    if (task) this.act(task);
    else if (this.customer && this.carried == null) this.say('계산대 안쪽 노란 칸에 서서 Space를 누르세요');
    return false;
  }
  go(task: Task, auto = false) {
    if (task.kind === 'order' && !auto) return; // 주문은 직접(Space)이나 사장 지원 [주문]으로만
    if (!this.valid(task) || this.busy || this.t >= end - 1) return;
    if (task.kind !== 'store' && this.map.near(this.me, task)) {
      this.act(task);
      return;
    }
    this.ticket = { task, stamp: this.snapshot(task), route: this.map.path(this.me, this.map.goal(task)) };
  }
  private act(j: Task) {
    if (j.kind === 'store' || this.busy || !this.valid(j) || !this.map.near(this.me, j)) return;
    this.lastAction = this.t;
    this.log.push({ t: this.t + 1, type: j.kind, ...('seat' in j ? { seat: j.seat } : {}) });
    if (j.kind === 'clean') {
      this.cleaning = j.seat;
      this.sound('clean');
    }
    if (j.kind === 'pick') this.sound('bell');
    if (j.kind === 'order') {
      const c = this.customer!;
      this.say(c.eatIn ? '매장 주문 접수 · 주방에서 조리 중' : isDrink(c.menu) ? '음료 주문 접수' : '포장 주문 접수');
      this.sound('bell');
    }
  }
  // 키를 누르면 자동 이동을 즉시 취소한다. 클릭으로 이동해도 도착 전에는 처리하지 않는다.
  walk(dt: number, dx: number, dy: number): boolean {
    if (dx || dy) this.stop();
    if (this.busy) return false;
    const m = this.me,
      step = dt * 0.395;
    if (dx || dy) {
      const speed = Math.min(step, 16) / Math.hypot(dx, dy);
      if (!this.map.blocked({ x: m.x + dx * speed, y: m.y })) m.x += dx * speed;
      if (!this.map.blocked({ x: m.x, y: m.y + dy * speed })) m.y += dy * speed;
      return false;
    }
    if (!this.ticket && this.duty) {
      const j = this.suggest(this.duty);
      if (j) this.go(j, true);
    }
    if (!this.ticket && this.duty === 'order' && this.carried == null) {
      if (this.map.near(m, { kind: 'order' })) this.wait = undefined;
      else {
        this.wait ??= this.map.path(m, this.map.goal({ kind: 'order' }));
        advance(m, this.wait, step);
        return false;
      }
    }
    if (!this.ticket) return false;
    const { task, route, stamp } = this.ticket;
    if (!this.valid(task) || this.snapshot(task) !== stamp) {
      this.ticket = undefined;
      return false;
    }
    const approach = task.kind === 'pick' && distance(m, this.map.goal(task)) > 56;
    if ((approach || !this.map.near(m, task)) && route.length) advance(m, route, step);
    if (approach && route.length) return false;
    if (this.map.near(m, task)) {
      this.ticket = undefined;
      if (task.kind === 'store') return true;
      this.act(task);
    } else if (!route.length) this.stop();
    return false;
  }
  tick() {
    if (this.result) return;
    const before = this.live.revenue,
      carried = this.carried;
    const waiting = this.live.seats.map((s) => s.state === 'ready');
    const r = this.engine.next();
    if (r.done) {
      this.result = r.value;
      return;
    }
    const l = (this.live = r.value);
    if (waiting.some((w, i) => w && l.seats[i].state === 'clean')) this.say('음식을 못 받은 손님이 떠났어요 · 직접 서빙해야 해요');
    if (this.cleaning != null && l.seats[this.cleaning].state !== 'cleaning') this.cleaning = undefined;
    if (carried != null && this.carried == null && l.sales.some((x) => x.seat === carried && !x.manual)) this.say('주방에서 대신 전달했어요');
    if (l.revenue > before) {
      this.pop = { t: this.t, amount: l.revenue - before };
      this.sound('coin');
    }
    this.sync();
  }
  close() {
    if (!this.soldOut) return;
    this.skip();
  }
  // 영업 건너뛰기: 남은 시간은 사장 손 없이(요리사·알바만) 끝까지 계산한다
  skip() {
    if (this.result) return;
    this.live.skipping = true;
    for (let r = this.engine.next(); ; r = this.engine.next())
      if (r.done) {
        this.result = r.value;
        return;
      }
  }
  private sync() {
    const l = this.live,
      t = l.t;
    this.line = l.queue.filter((c) => c.seat == null);
    this.ready = [];
    this.dirty = [];
    l.seats.forEach((s, i) => {
      if (s.state === 'dirty') this.dirty.push(i);
      if (s.state === 'ready' && this.carried !== i) this.ready.push(i);
      if (s.preparedAt === t && s.state === 'ready') this.sound('bell');
    });
    this.ready.sort(
      (i, j) => Number(l.seats[j].byPlayer) - Number(l.seats[i].byPlayer) || l.seats[i].until - l.seats[j].until
    );
    this.dirty.sort((i, j) => l.seats[i].until - l.seats[j].until);
    for (const s of l.sales) this.receipt.push({ t, menu: s.menu, drink: s.drink });
    while (this.receipt.length && this.receipt[0].t <= t - SERVICE.recentMin) this.receipt.shift();
    this.ad = this.plan.ads
      .filter((a) => a.at <= this.hour && this.hour < a.at + ADS[a.type].hours)
      .map((a) => ADS[a.type].name)
      .join(' · ');
    const notices: string[] = [];
    if (l.left && t - this.lastLoss > 21 && !this.message) {
      this.lastLoss = t;
      this.say(
        !this.seatsFree && this.dirty.length
          ? '빈자리가 없어요 · 청소가 필요해요'
          : this.stock.some((x) => !l.ing[x])
            ? '품절 메뉴가 있어요 · R로 재고 확인'
            : '손님이 대기하다 떠났어요'
      );
    }
    if (t % 60 === 0) {
      if (!t && this.state.day === SERVICE.assistDay) notices.push('2 서빙 · 3 청소 · 4 주문으로 사장(auto)이 계속 도와요 · 움직이면 취소돼요');
      if (t === 120 || t === 420 || t === 540) notices.push(periods[t / 60]);
      for (const [label, shifts] of [
        ['알바', this.plan.albas],
        ['직원', this.plan.staff],
      ] as const) {
        if (shifts.some((s) => s.from === this.hour)) notices.push(label + ' 출근');
        if (shifts.some((s) => s.to === this.hour)) notices.push(label + ' 퇴근');
      }
      if (this.plan.ads.some((a) => a.at === this.hour)) notices.push('광고 시작');
      if (this.hour === NEWS[this.state.day]?.group?.at && l.group) notices.push('📞 단체 주문이 들어왔어요!');
    }
    for (const x of this.stock) {
      if (!l.ing[x]) {
        if (!this.prevStock.has(x)) notices.push({ ...MENUS, ...SIDES }[x].name + ' 품절');
        this.prevStock.add(x);
      } else this.prevStock.delete(x);
    }
    if (l.restocked) notices.push('재료 도착');
    if (notices.length) {
      this.say(notices.slice(0, 2).join(' · '));
      this.sound('notice');
    }
    this.syncPeople();
  }

  private syncPeople() {
    const l = this.live;
    // 화면에 보이는 줄만 걷게 하되 대기 인원과 시간에는 전원을 포함한다.
    const visible = this.line.slice(0, 6);
    const entry = { x: 128, y: 684 };
    for (const c of l.queue) {
      const li = visible.indexOf(c);
      if (li < 0 && c.seat == null) continue;
      let a = this.visitors.get(c);
      if (!a) {
        a = actor(++this.serial, c.seat != null ? lineSpot(0) : door);
        this.visitors.set(c, a);
      }
      if (c.seat != null && a.seat == null) {
        a.seat = c.seat;
        a.seatedAt = l.seats[c.seat].seatedAt;
        const goal = this.map.goal({ kind: 'serve', seat: c.seat });
        a.path = [...this.map.path(a.y > 690 ? entry : a, goal), this.map.chair(c.seat)];
      } else if (li >= 0) a.path = [lineSpot(li)];
    }
    for (const [c, a] of this.visitors) {
      if (a.out) {
        if (!a.path.length) this.visitors.delete(c);
        continue;
      }
      const s = a.seat == null ? undefined : l.seats[a.seat];
      if (s && s.seatedAt === a.seatedAt && ['wait', 'ready', 'eating'].includes(s.state)) continue;
      if (!s && visible.includes(c)) continue;
      a.out = true;
      const p = a.seat == null ? a : this.map.goal({ kind: 'serve', seat: a.seat });
      a.path = [p === a ? { x: a.x, y: a.y } : p, ...this.map.path(p, entry), door];
    }
    l.albas.forEach((job, i) => {
      if (job == null) {
        this.crew[i] = undefined;
        return;
      }
      const a = (this.crew[i] ??= actor(i, atDesk(i)));
      const seat = typeof job === 'number' ? job : undefined;
      if (String(job) === a.job) return;
      const dest = seat != null ? this.beside(seat) : job === 'order' ? this.map.goal({ kind: 'order' }) : job === 'hand' ? this.map.goal({ kind: 'pick', seat: 0 }) : atDesk(i);
      a.path = this.map.path(a, dest);
      a.seat = seat;
      a.job = String(job);
    });
  }
}
