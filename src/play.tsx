// 영업 화면. 하루 계산은 runDay, 영업 입력·동선은 ShiftGame에서 관리한다.
import { useEffect, useRef, useState } from 'react';
import { HOURS, PLAY_SECONDS } from './engine/config.ts';
import type { Action, DayResult, Plan, ShopState } from './engine/day.ts';
import { clock, end, periods, ShiftGame } from './service/shift.ts';
import type { Task } from './service/layout.ts';
import { animate, Floor } from './service/floor.tsx';
import { ServiceGuide, StockDialog, Toolbar } from './service/controls.tsx';
import { ShopSound } from './service/sound.ts';
import { ICON, won } from './plan.tsx';
import './service/service.css';

const speed = import.meta.env.DEV && location.search.includes('fast') ? 10 : 1;
const minuteMs = (PLAY_SECONDS * 1000) / (HOURS * 60) / speed;
type Props = {
  state: ShopState;
  plan: Plan;
  tutorial: boolean;
  name?: string;
  color?: string;
  onFinish: (r: DayResult, log: Action[]) => void;
  onRetry?: () => void; // 영업이 끝난 화면의 [다시하기] (오늘 영업 계획서부터)
};
type Panel = 'guide' | 'pause' | 'stock' | null;

export function Play(props: Props) {
  const [run, setRun] = useState(0);
  // 일시정지의 [영업 계획서부터 다시]: 오늘 영업 계획서(📌 영업에 쓰이는 문항)부터 다시 한다. onRetry가 없으면 10시부터 다시
  const restart = props.onRetry
    ? () => { if (window.confirm('지금 영업을 그만두고 영업 계획서부터 다시 해요.\n맞힌 문항은 그대로 두고, 오늘 영업에 쓰이는 문항(📌)부터 다시 풀어요.')) props.onRetry!(); }
    : () => setRun((n) => n + 1);
  return <Day key={run} {...props} tutorial={props.tutorial && !run} restart={restart} />;
}

function Day({ state, plan, tutorial, name, color, restart, onFinish, onRetry }: Props & { restart: () => void }) {
  const [g] = useState(() => new ShiftGame(state, plan));
  const [audio] = useState(() => new ShopSound());
  const [panel, setPanel] = useState<Panel>(tutorial ? 'guide' : null);
  const [done, setDone] = useState(false);
  const [, update] = useState(0);
  const refresh = () => update((n) => n + 1);
  const keys = useRef(new Set<string>());
  const blocked = useRef(!!panel);
  const open = (p: Panel) => {
    keys.current.clear();
    blocked.current = !!p;
    setPanel(p);
  };
  const stock = () => open('stock');
  const resume = () => {
    audio.unlock();
    open(null);
  };
  const mute = () => {
    audio.muted = !audio.muted;
    if (!audio.muted) {
      audio.unlock();
      audio.play('bell');
    }
    refresh();
  };
  const dispatch = (j: Task) => {
    if (blocked.current || g.busy) return;
    g.stop();
    if (j.kind === 'store' && g.map.near(g.me, j)) return stock();
    g.go(j);
    refresh();
  };
  const finish = () => {
    if (!g.result) return;
    blocked.current = true;
    setDone(true);
  };
  const closeEarly = () => {
    g.close();
    finish();
  };

  useEffect(() => {
    g.sound = audio.play;
    const unlock = () => audio.unlock();
    document.addEventListener('pointerdown', unlock);
    return () => {
      document.removeEventListener('pointerdown', unlock);
      audio.close();
    };
  }, [g, audio]);

  // 셀프 체크와 같은 600번의 tick. 대화상자에서는 카운트다운과 이동 모두 정지한다.
  useEffect(() => {
    if (panel || done) return;
    const timer = window.setInterval(() => {
      if (blocked.current) return;
      g.tick();
      if (g.result) return finish();
      if (speed === 1) audio.music(g.t);
      refresh();
    }, minuteMs);
    return () => clearInterval(timer);
  }, [panel, done, g, audio]);

  useEffect(() => {
    const k = keys.current;
    const down = (e: KeyboardEvent) => {
      if (done || e.ctrlKey || e.altKey || e.metaKey) return;
      audio.unlock();
      const c = e.code;
      if (c === 'Escape') {
        e.preventDefault();
        if (e.repeat) return;
        if (panel) resume();
        else open('pause');
        return;
      }
      if (panel) {
        if (panel !== 'stock' && (c === 'Space' || c === 'Enter') && !(e.target instanceof HTMLButtonElement)) {
          e.preventDefault();
          if (!e.repeat) resume();
        }
        return;
      }
      if (c.startsWith('Arrow') || c === 'Space') e.preventDefault();
      if (e.repeat) return;
      if (c === 'Space') {
        if (g.space()) stock();
      } else if (c === 'KeyR') stock();
      else if (c === 'KeyM') mute();
      else if (c === 'Enter' && g.soldOut && !(e.target instanceof HTMLButtonElement)) closeEarly();
      else if (c === 'KeyQ' || c === 'KeyE') g.priority(c === 'KeyQ' ? 'serve' : 'clean');
      else if (c === 'Digit2' || c === 'Digit3' || c === 'Digit4') g.assign(c === 'Digit2' ? 'serve' : c === 'Digit3' ? 'clean' : 'order');
      else if (c === 'KeyR') g.priority('order');
      else k.add(c);
      refresh();
    };
    const up = (e: KeyboardEvent) => k.delete(e.code);
    const blur = () => k.clear();
    const visibility = () => {
      if (document.hidden && !panel && !done) open('pause');
    };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, [g, panel, done, audio]);

  useEffect(() => {
    let id = 0,
      last = performance.now(),
      previous = '';
    const k = keys.current;
    const frame = (now: number) => {
      const dt = Math.min(50, Math.max(0, now - last));
      last = now;
      if (!blocked.current) {
        const x = g.me.x,
          y = g.me.y;
        const dx = Number(k.has('KeyD') || k.has('ArrowRight')) - Number(k.has('KeyA') || k.has('ArrowLeft'));
        const dy = Number(k.has('KeyS') || k.has('ArrowDown')) - Number(k.has('KeyW') || k.has('ArrowUp'));
        if (g.walk(dt * speed, dx, dy)) stock();
        animate(g, dt, now, g.me.x - x, g.me.y - y);
        const task = g.nearby();
        const next = [task?.kind, task && 'seat' in task ? task.seat : '', g.ticket?.task.kind, g.busy, g.duty].join(
          '/'
        );
        if (previous !== next) {
          previous = next;
          refresh();
        }
      }
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [g]);

  const hour = Math.floor(g.t / 60);
  const light = hour >= 8 ? 'night' : hour >= 7 ? 'sunset' : hour < 2 ? 'openingLight' : 'noon';
  const progress = (g.t / end) * 100;
  return (
    <div
      className={'service ' + light + (panel || done ? ' frozen' : '')}
      style={{ '--sign': color || '#ed6654' } as React.CSSProperties}
    >
      <div inert={!!panel || done}>
        <header className="svcHead">
          <div className="svcBrand">
            {ICON.basic}
            <strong>{name || '버거 타이쿤'}</strong>
          </div>
          <div className="svcDay">{state.day}일차</div>
          <div className="svcTime">
            {clock(g.t)} <span>{periods[hour]}</span>
          </div>
          <div className="svcSales">
            오늘 매출 <strong>{won(g.live.revenue)}</strong>
          </div>
          <button onClick={mute} aria-label={audio.muted ? '소리 켜기' : '소리 끄기'} title="소리 M">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
              <path d="M2 9H6L12 4V20L6 15H2Z" />
              <path
                d={audio.muted ? 'M16 9L22 15M22 9L16 15' : 'M16 8Q20 12 16 16M19 5Q26 12 19 19'}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
          <button onClick={() => open('pause')} aria-label="일시정지" title="일시정지 Esc">
            Ⅱ
          </button>
          <div className="dayTrack">
            <i style={{ width: progress + '%' }} />
          </div>
        </header>
        <Floor game={g} dispatch={dispatch} stock={stock} />
        <Toolbar game={g} target={g.nearby()} dispatch={dispatch} refresh={refresh} stock={stock} />
        {g.soldOut && !done && (
          <button className="soldClose" onClick={closeEarly}>
            버거 품절 · 영업 마치기 ↵
          </button>
        )}
      </div>
      {panel === 'stock' && <StockDialog game={g} close={resume} />}
      {(panel === 'pause' || panel === 'guide') && (
        <ServiceGuide game={g} start={resume} restart={restart} first={panel === 'guide'} />
      )}
      {done && (
        <div className="modal">
          <div className="endText">오늘 영업 끝!</div>
          <div className="bottom" style={{ position: 'absolute', left: 0, right: 0, bottom: 24, justifyContent: 'center' }}>
            {onRetry && <button className="btn sub" onClick={() => { if (window.confirm('오늘 결과를 지우고 영업 계획서부터 다시 해요.')) onRetry(); }}>↺ 다시하기</button>}
            <button className="btn teal" onClick={() => onFinish(g.result!, g.log)}>보고서 보기 →</button>
          </div>
        </div>
      )}
    </div>
  );
}
