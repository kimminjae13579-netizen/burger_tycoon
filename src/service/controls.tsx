import { useState } from 'react';
import { ALBA, NEWS, RESTOCK, SERVICE } from '../engine/config.ts';
import type { ItemId } from '../engine/config.ts';
import { unitCost } from '../engine/day.ts';
import { ICON, itemName, won } from '../plan.tsx';
import { ART, Boss } from '../art.tsx';
import { clock, roles, taskName } from './shift.ts';
import type { ShiftGame } from './shift.ts';
import type { Duty, Task } from './layout.ts';

export function StockDialog({ game: g, close }: { game: ShiftGame; close: () => void }) {
  const [qty, set] = useState<Partial<Record<ItemId, number>>>({});
  const cost = (x: ItemId) => unitCost(x, g.state.day, g.plan) * RESTOCK.markup;
  const sum = g.stock.reduce((s, x) => s + (qty[x] ?? 0) * cost(x), 0);
  const max = NEWS[g.state.day]?.ingredientCap ?? 999;
  const at = clock(g.t + 1 + RESTOCK.delayMin);
  return (
    <div className="modal">
      <div
        className={'svcDialog svcStock' + (g.stock.length > 8 ? ' compact' : '')}
        role="dialog"
        aria-label="재고와 추가 주문"
      >
        <h2>
          재고와 추가 주문 <span>영업 일시정지</span>
        </h2>
        <p>
          {g.canOrder
            ? '지금 주문하면 ' + at + ' 도착 · 평소 원가의 ' + RESTOCK.markup + '배'
            : '마감까지 30분 이하라 추가 주문이 어려워요.'}
        </p>
        <div className="svcGrid labels">
          <span>메뉴</span>
          <span>남은 수량</span>
          <span>최근 {Math.min(g.t + 1, SERVICE.recentMin)}분 판매</span>
          <span>배송 중</span>
          <span>추가 단가</span>
          <span>주문 수량</span>
        </div>
        {g.stock.map((x) => {
          const n = qty[x] || 0,
            left = g.live.ing[x] ?? 0;
          const change = (v: number) => set({ ...qty, [x]: Math.max(0, Math.min(max, v)) });
          return (
            <div key={x} className="svcGrid">
              <span>
                {ICON[x]} {itemName(x)}
              </span>
              <strong className={g.low(x) ? 'danger' : ''}>{left ? left + '개' : '품절'}</strong>
              <span>{g.recent(x)}개</span>
              <span>{g.transit(x) || '–'}</span>
              <span>{won(cost(x))}</span>
              <div>
                <button aria-label={itemName(x) + ' 빼기'} disabled={!n} onClick={() => change(n - 10)}>
                  −
                </button>
                <b>{n}</b>
                <button
                  aria-label={itemName(x) + ' 더하기'}
                  disabled={!g.canOrder || n >= max}
                  onClick={() => change(n + 10)}
                >
                  +
                </button>
              </div>
            </div>
          );
        })}
        <div className="svcActions">
          <strong>합계 {won(sum)}</strong>
          <button onClick={close}>닫기</button>
          <button
            className="go"
            disabled={!sum || !g.canOrder}
            onClick={() => {
              g.restock(qty);
              close();
            }}
          >
            주문하기
          </button>
        </div>
      </div>
    </div>
  );
}

export function ServiceGuide({
  game: g,
  start,
  restart,
  first,
}: {
  game: ShiftGame;
  start: () => void;
  restart: () => void;
  first: boolean;
}) {
  return (
    <div className="modal">
      <div className="svcDialog svcGuide" role="dialog" aria-label="영업 안내">
        <div className="guideTitle">
          <Boss size={95} />
          <div>
            <h2>{first ? '첫 손님을 맞아 볼까요?' : '잠깐 쉬어 가요'}</h2>
            <p>방향키나 WASD로 걸어요. Space는 지금 서 있는 곳에서만 일해요.</p>
          </div>
        </div>
        <div className="guideSteps">
          <div>
            <img src={ART + 'counter.svg'} alt="" />
            <b>1 · 주문</b>오른쪽 통로에서 왼쪽으로 들어가 노란 주문 칸에서 Space로 한 명씩 받아요.
          </div>
          <div>
            <img src={ART + 'basic.svg'} alt="" />
            <b>2 · 픽업과 서빙</b>픽업대에서 음식을 들고 같은 번호의 자리에 건네요.
          </div>
          <div>
            <img src={ART + 'sparkle.svg'} alt="" />
            <b>3 · 청소</b>느낌표가 뜬 자리를 치우면 다음 손님이 앉아요.
          </div>
        </div>
        <p>
          포장과 음료는 자동 전달돼요. 밀린 서빙은 주방이 도와줘요. 재고 확인과 발주는 <kbd>R</kbd>을 누르세요.
        </p>
        {g.state.day >= ALBA.unlock && (
          <p>
            알바의 우선 업무는 <kbd>Q</kbd> 서빙 · <kbd>E</kbd> 청소로 바꿀 수 있어요.
          </p>
        )}
        {g.state.day >= SERVICE.assistDay && (
          <p>
            사장 지원은 <kbd>2</kbd> 서빙 · <kbd>3</kbd> 청소.{' '}
            {g.state.day >= SERVICE.managerDay ? '반복해서 돕고, 직접 움직이면 멈춰요.' : '한 건을 돕고 멈춰요.'}
          </p>
        )}
        <div className="svcActions">
          {!first && <button onClick={restart}>영업 처음부터</button>}
          <button className="go" onClick={start}>
            {first ? '영업 시작' : '계속하기'}　Space
          </button>
        </div>
      </div>
    </div>
  );
}

type ToolbarProps = {
  game: ShiftGame;
  target?: Task;
  dispatch: (job: Task) => void;
  refresh: () => void;
  stock: () => void;
};
export function Toolbar({ game: g, target, dispatch, refresh, stock }: ToolbarProps) {
  const { day } = g.state;
  const shift = g.plan.albas.filter((a) => a.from > g.hour).sort((a, b) => a.from - b.from)[0];
  const low = g.stock.find((x) => g.low(x) && !g.transit(x));
  const delivery = g.live.deliveries[0];
  const extra = g.stock.length > 5;
  const task = g.ticket?.task || target || g.suggest();
  const status =
    g.carried != null
      ? '음식 운반 중'
      : g.seatsFree === 0
        ? '빈자리 없음'
        : '빈자리 ' + g.seatsFree + ' / ' + g.live.seats.length;
  return (
    <footer className="svcFoot">
      <button className={'inventory' + (extra ? ' many' : '')} onClick={stock} aria-label="재고 확인과 추가 주문">
        <span>
          {g.stock.map((x) => (
            <span key={x} className={g.low(x) ? 'danger' : ''}>
              {ICON[x]}
              {g.live.ing[x] || '품절'}
            </span>
          ))}
        </span>
        <small>
          <kbd>R</kbd>{' '}
          {delivery
            ? clock(delivery.at) + ' 도착 예정'
            : low
              ? itemName(low) + (g.live.ing[low] ? ' 부족' : ' 품절')
              : '재고 확인 · 추가 주문'}
        </small>
      </button>
      <div className="svcCommand">
        <button
          onClick={() => {
            if (g.ticket) {
              g.stop();
              refresh();
            } else if (task && task.kind !== 'order') dispatch(task);
          }}
          disabled={!g.ticket && (!task || g.busy || task.kind === 'order')}
        >
          {g.ticket ? (
            taskName(g.ticket.task) + ' · 취소'
          ) : g.busy ? (
            '처리 중…'
          ) : task ? (
            <>
              {task.kind === 'order' && !target ? (
                '계산대 안쪽으로 이동'
              ) : (
                <>
                  <kbd>{target ? 'Space' : '이동'}</kbd> {taskName(task)}
                </>
              )}
            </>
          ) : g.live.queue.some((c) => c.ordered) ? (
            '주방에서 조리 중'
          ) : (
            '손님 맞을 준비 완료'
          )}
        </button>
        <small>
          {status}　·　서빙 {g.ready.length}　·　청소 {g.dirty.length}
        </small>
        {g.live.group?.state === 'wait' && g.hour >= (NEWS[g.state.day]?.group?.at ?? 99) && (
          <div className="groupOffer">
            <b>📞 {NEWS[g.state.day].group!.from}에서 단체 주문!</b>
            <span>
              {itemName(NEWS[g.state.day].group!.menu)} {NEWS[g.state.day].group!.qty}개 · {NEWS[g.state.day].group!.due}시까지 ·{' '}
              {Math.round((1 - NEWS[g.state.day].group!.discount) * 100)}% 할인
            </span>
            <span>
              <button onClick={() => { g.answerGroup(true); refresh(); }}>받기</button>
              <button onClick={() => { g.answerGroup(false); refresh(); }}>거절</button>
            </span>
          </div>
        )}
        <button
          className="handBtn"
          disabled={!g.live.counter.length}
          onClick={() => {
            g.hand();
            refresh();
          }}
        >
          🥡 포장 건네주기 ({g.live.counter.length})
        </button>
      </div>
      <div className="svcRoles">
        {day < ALBA.unlock ? (
          <>
            <div>방향키 / WASD　이동</div>
            <small>주문은 계산대 안쪽에서 Space</small>
          </>
        ) : (
          <div>
            <span>
              {!g.plan.albas.length
                ? '알바 미고용'
                : g.activeAlbas
                  ? '알바 ' + g.activeAlbas + '명 우선'
                  : shift
                    ? '알바 ' + shift.from + '시 출근'
                    : '알바 퇴근'}
            </span>
            {!!g.plan.albas.length &&
              (['serve', 'clean', 'order'] as const).map((p) => (
                <button
                  key={p}
                  aria-pressed={g.live.priority === p}
                  onClick={() => {
                    g.priority(p);
                    refresh();
                  }}
                >
                  {roles[p]}
                </button>
              ))}
          </div>
        )}
        {day >= SERVICE.assistDay ? (
          <div>
            <span>{day >= SERVICE.managerDay ? '사장 반복' : '사장(auto)'}</span>
            {(Object.keys(roles) as Duty[]).map((d) => (
              <button
                key={d}
                aria-pressed={g.duty === d}
                onClick={() => {
                  g.assign(d);
                  refresh();
                }}
              >
                {roles[d]}
              </button>
            ))}
          </div>
        ) : (
          day >= ALBA.unlock && (
            <small>{g.plan.albas.length ? 'Q 서빙 · E 청소' : '아침에 근무 시간을 정해 보세요'}</small>
          )
        )}
      </div>
    </footer>
  );
}
