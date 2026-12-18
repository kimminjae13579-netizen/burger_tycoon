import { ART, Walker, FRAME, setFrame, stepOf } from '../art.tsx';
import { COOK, NEWS, ORDER } from '../engine/config.ts';
import { ICON, itemName, won } from '../plan.tsx';
import type { Actor, ShiftGame } from './shift.ts';
import { clock } from './shift.ts';
import { Counter, Room } from './room.tsx';
import type { Task } from './layout.ts';
import { advance } from './layout.ts';

const art = (name: string) => <img src={ART + name + '.svg'} alt="" />;

function paint(a: Actor, dx: number, dy: number, now: number, pose?: number) {
  if (!a.el) return;
  a.el.style.transform = 'translate(' + a.x + 'px,' + a.y + 'px)';
  const moving = !!(dx || dy);
  // 대각선(가로와 세로가 비슷)에서는 방향을 바꾸지 않는다. 한쪽이 1.5배 이상 클 때만 바뀌어 그림이 깜빡이지 않는다
  if (moving) {
    const ax = Math.abs(dx), ay = Math.abs(dy);
    if (ax > 1.5 * ay) a.face = 'side';
    else if (ay > 1.5 * ax) a.face = dy > 0 ? 'front' : 'back';
    if (a.face === 'side' && dx) a.flip = dx < 0;
  }
  const face = a.face ?? 'front';
  const start = face === 'side' ? FRAME.side : face === 'front' ? FRAME.front : FRAME.back;
  setFrame(a.sp, pose ?? (moving ? start + stepOf(now) : FRAME.front));
  if (a.sp) a.sp.style.transform = pose == null && moving && a.face === 'side' && a.flip ? 'scaleX(-1)' : '';
}

// React 매분 갱신과 별개로 걷는 그림만 매 프레임 움직인다.
// 손님·알바 걸음 속도 (px/ms). 플레이어(0.38~0.395)보다 느려야 한다. 영업 시간이 바뀌어도 걸음은 그대로.
const VISITOR_PX_MS = 0.24, CREW_PX_MS = 0.3;
export function animate(g: ShiftGame, dt: number, now: number, mx: number, my: number) {
  paint(g.me, mx, my, now);
  if (g.me.el) g.me.el.style.zIndex = g.me.x < 260 && g.me.y < 350 ? '2' : ''; // 계산대 안쪽에서는 모니터 뒤로 서서 모니터를 가리지 않게
  for (const a of g.visitors.values()) {
    const { dx, dy } = advance(a, a.path, dt * VISITOR_PX_MS);
    const seat = a.seat != null && !a.path.length && !a.out ? g.live.seats[a.seat] : undefined;
    paint(
      a,
      dx,
      dy,
      now,
      seat ? (seat.state === 'eating' ? FRAME.eat + (Math.floor(now / 320) % 2) : FRAME.sit) : undefined
    );
  }
  for (const a of g.crew) {
    if (!a) continue;
    const { dx, dy } = advance(a, a.path, dt * CREW_PX_MS);
    paint(a, dx, dy, now, a.seat != null && !a.path.length ? FRAME.side : undefined);
    if (a.el) a.el.style.zIndex = a.x < 485 && a.y < 310 ? '2' : '7';
  }
}

function Person({ a, who, kids }: { a: Actor; who: 'alba' | 'me' | { customer: number }; kids?: React.ReactNode }) {
  return (
    <div
      className={'svcPerson ' + (typeof who === 'string' ? who : 'guest') + (a.out ? ' out' : '')}
      ref={(el) => {
        a.el = el;
      }}
      style={{ transform: 'translate(' + a.x + 'px,' + a.y + 'px)' }}
    >
      <Walker
        who={who}
        spRef={(el) => {
          a.sp = el;
        }}
      />
      {kids}
    </div>
  );
}

type Props = {
  game: ShiftGame;
  dispatch: (j: Task) => void;
  stock: () => void;
};
export function Floor({ game: g, dispatch, stock }: Props) {
  const l = g.live,
    t = g.t,
    map = g.map,
    carry = g.carried;
  const next = g.ticket?.task ?? g.suggest();
  const target = next && 'seat' in next ? next.seat : undefined;
  const chefs =
    g.state.day < COOK.staffUnlock ? 0 : g.plan.staff.filter((s) => s.from <= g.hour && g.hour < s.to).length;
  const first = g.customer;
  const food =
    g.stock.length <= 3 ? g.stock : [0, 1, 2].map((i) => g.stock[(i + Math.floor(t / 30) * 3) % g.stock.length]);
  const working = l.queue.filter((c) => c.ordered);
  const hot = working[0];
  const due = NEWS[g.state.day]?.group?.due;
  const sign =
    l.group && !l.group.done
      ? '단체 ' + l.group.made + ' / ' + l.group.qty + ' · ' + (due && g.hour >= due ? '미완료' : due + '시까지')
      : l.group?.done
        ? '단체 완료'
        : g.ad
          ? g.ad + ' 광고 중'
          : '';
  return (
    <main className={'svcRoom' + (g.state.day === 2 ? ' rain' : '')}>
      <Room />
      <div className="menuBoard">
        {food.map((x) => (
          <div key={x} className={l.ing[x] ? '' : 'empty'}>
            {ICON[x]}
            <span>{l.ing[x] ? g.plan.prices[x]?.toLocaleString('ko-KR') : '품절'}</span>
          </div>
        ))}
      </div>
      <div className={'kitchenTeam' + (working.length ? ' cooking' : '')}>
        {art('cook')}
        {Array.from({ length: chefs }, (_, i) => (
          <img key={i} alt="조리 직원" src={ART + 'staff.svg'} />
        ))}
      </div>
      {hot && !g.ready.length && (
        <div className="grillInfo">
          {ICON[hot.menu]} 조리 중 {working.length}건
          <i
            style={{
              width:
                (hot.seat == null ? 75 : Math.min(100, ((t - l.seats[hot.seat].seatedAt) / ORDER.prepMin) * 100)) + '%',
            }}
          />
        </div>
      )}
      {g.crew.map((a) => a && <Person key={'staff' + a.id} a={a} who="alba" />)}
      <Counter waiting={g.waiting.length} />
      <div className={'takeZone' + (first ? ' waiting' : '')}>
        {map.near(g.me, { kind: 'order' }) ? '' : '주문 위치'}
      </div>
      <span className="staffEntry">← 계산대 안쪽</span>
      {g.ready.slice(0, 2).map((i, k) => {
        const s = l.seats[i];
        return (
          <button
            key={i}
            className={'tray ' + (k ? 'second' : 'primary')}
            disabled={carry != null}
            aria-label={i + 1 + '번 ' + itemName(s.menu!) + ' 들기'}
            onClick={() => dispatch({ kind: 'pick', seat: i })}
          >
            {ICON[s.menu!]}
            <b>{i + 1}</b>
          </button>
        );
      })}
      {g.ready.length > 2 && <span className="trayExtra">+{g.ready.length - 2}</span>}
      <button className="svcStore" onClick={stock}>
        <span>{l.deliveries.length ? clock(l.deliveries[0].at) + ' 도착' : '재료 주문'}</span>
        {art('store')}
      </button>
      {l.seats.map((s, i) => {
        const b = map.booths[i],
          active = target === i;
        const job: Task | undefined =
          s.state === 'dirty'
            ? { kind: 'clean', seat: i }
            : s.state === 'ready'
              ? carry === i
                ? { kind: 'serve', seat: i }
                : { kind: 'pick', seat: i }
              : undefined;
        return (
          <button
            key={i}
            style={{ left: b.x, top: b.y, width: map.half * 2 + 12 }}
            className={'booth ' + s.state + (active ? ' marked' : '')}
            aria-label={
              i +
              1 +
              '번 ' +
              {
                clean: '빈자리',
                eating: '식사 중',
                ready: carry === i ? '서빙' : '음식 준비 완료',
                wait: '조리 중',
                dirty: '청소',
                cleaning: '청소 중',
              }[s.state]
            }
            disabled={!job || (carry != null && i !== carry)}
            onClick={() => job && dispatch(job)}
          >
            <span className="boothNo">{i + 1}</span>
            {s.state === 'wait' && art('wait')}
            {s.state === 'ready' && <strong>{i + 1}</strong>}
            {s.state === 'eating' && (
              <span className="onPlate">
                {ICON[s.menu!]}
                {s.drink && ICON[s.drink]}
              </span>
            )}
            {s.state === 'dirty' && (
              <>
                {art('trash')}
                <b>!</b>
              </>
            )}
            {s.state === 'cleaning' && art('sparkle')}
            {s.state === 'eating' && (
              <em key={s.until} className="like">
                ♥
              </em>
            )}
          </button>
        );
      })}
      {[...g.visitors].map(([c, a]) => {
        const pos = g.waiting.indexOf(c);
        return (
          <Person
            key={a.id}
            a={a}
            who={{ customer: a.id }}
            kids={
              pos >= 0 && (
                <>
                  <span className={'patience' + (g.patience(c) > 0.72 ? ' late' : '')}>
                    <i style={{ width: (1 - g.patience(c)) * 100 + '%' }} />
                  </span>
                </>
              )
            }
          />
        );
      })}
      {first && (
        <span className="guestAsk">
          {ICON[first.menu]}
          {first.drink && ICON[first.drink]}
          <small>{first.eatIn ? '매장' : '포장'}</small>
        </span>
      )}
      <Person
        a={g.me}
        who="me"
        kids={
          carry != null && (
            <span className="inHand">
              {ICON[l.seats[carry].menu!]} {carry + 1}번
            </span>
          )
        }
      />
      {sign && <div className="svcSign">{sign}</div>}
      {g.message && (
        <div className="svcToast" key={g.message}>
          {g.message}
        </div>
      )}
      {g.pop && (
        <div className="earn" key={g.pop.t}>
          +{won(g.pop.amount)}
        </div>
      )}
    </main>
  );
}
