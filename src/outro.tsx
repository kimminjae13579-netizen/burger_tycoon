// 마무리 영상 (15일을 마쳤을 때): 저녁 가게 → 15일 영수증 → 버거·손님·수학·자산 요약 → 매니저에게 감사 인사.
// 모든 움직임은 지난 시간(초) t 하나로 계산한다 (CSS 애니메이션을 쓰지 않음). 숫자는 모두 학생의 기록에서 나온다.
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ART, ShopSign, Walker, stepOf, FRAME } from './art.tsx';
import type { Who } from './art.tsx';
import { START_CASH } from './engine/config.ts';
import { won } from './plan.tsx';
import type { DayRow } from './save.ts';
import { TabIcon } from './tabIcons.tsx';
import './outro.css';

// 날마다 배운 수학과 가게 일 (docs/수학.md, config NEWS)
const DAYS_INFO: { math: string; event: string; art: string }[] = [
  { math: '정수와 유리수', event: '두근두근 첫 장사', art: 'basic' },
  { math: '양수와 음수의 계산', event: '비 오는 날, 치즈 버거', art: 'cheese' },
  { math: '정비례', event: '테이블을 늘린 날', art: 'table' },
  { math: '그래프 읽기', event: '첫 알바가 온 날', art: 'alba' },
  { math: '일차방정식', event: '첫 광고를 한 날', art: '*ads' },
  { math: '방정식의 활용', event: '치킨 버거와 튀김기', art: 'chicken' },
  { math: '반비례', event: '직원이 생긴 날', art: 'staff' },
  { math: '부채꼴', event: '불고기 버거 시식 행사', art: 'bulgogi' },
  { math: '기둥의 겉넓이', event: '포장 상자를 고른 날', art: 'store' },
  { math: '구의 부피', event: '무더위와 아이스크림', art: 'icecream' },
  { math: '대푯값', event: '새우 버거 값 정하기', art: 'shrimp' },
  { math: '줄기와 잎 그림', event: 'SNS에서 소문난 날', art: 'mom' },
  { math: '상대도수', event: '바쁜 시간을 찾은 날', art: 'cook' },
  { math: '히스토그램', event: '축제와 프리미엄 버거', art: 'premium' },
  { math: '통계로 답 찾기', event: '마지막 큰 행사', art: 'boss_cheer' },
];
const BURGERS = ['basic', 'cheese', 'chicken', 'bulgogi', 'shrimp', 'premium'];

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x: number) => 1 - (1 - clamp(x)) ** 3;
const back = (x: number) => { const k = clamp(x) - 1; return 1 + 2.7 * k ** 3 + 1.7 * k ** 2; }; // 살짝 넘쳤다 돌아오기
const bounce = (x: number) => { const p = clamp(x); return p < 0.7 ? (p / 0.7) ** 2 : 1 - 0.16 * Math.sin(((p - 0.7) / 0.3) * Math.PI); };
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

// 장면 시작 시각 (초)
const DAY_S = 1.15, PAPER = 5.2, FIRST = PAPER + 0.9;
const BURGER = FIRST + DAY_S * 15 + 2.4, GUEST = BURGER + 5.4, MATH = GUEST + 5.4, CASH = MATH + 5.4, THANKS = CASH + 6;
const TALK: { who: 'me' | 'boss'; at: number; to: number; text: string }[] = [
  { who: 'me', at: 1, to: 5.4, text: '매니저님, 15일 동안 가르쳐 주셔서 정말 고맙습니다!' },
  { who: 'boss', at: 5.6, to: 10.4, text: '사장님이 날마다 직접 계산하고 결정하신 덕분이에요. 이제 혼자서도 잘하실 거예요.' },
  { who: 'me', at: 10.6, to: 14.8, text: '네! 앞으로도 열심히 해 보겠습니다!' },
];
const LEAVE = 15, CARD = 17.2, LETTER = 19.8;
export const OUTRO_SEC = THANKS + 26;

function Shop({ dusk, children }: { dusk: number; children: ReactNode }) {
  return (
    <div className="mainScene">
      <div className="shopDoor" style={{ pointerEvents: 'none' }}><span className="leaf l" /><span className="leaf r" /></div>
      <div className="oDusk" style={{ opacity: dusk }} />
      <div className="oGlow" style={{ opacity: dusk }} />
      <ShopSign name="버거 한입" />{/* 밤에도 밝은 간판: 어둠 위에 */}
      {children}
    </div>
  );
}
const At = ({ x, y, flip, children }: { x: number; y: number; flip?: boolean; children: ReactNode }) => (
  <div className="oAt" style={{ transform: `translate(${x}px, ${y}px)${flip ? ' scaleX(-1)' : ''}` }}>{children}</div>
);
const side = (t: number) => FRAME.side + stepOf(t * 1000);

type Props = { rows: DayRow[]; cash: number; onDone: () => void };
export function Outro({ rows: all, cash, onDone }: Props) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const t0 = performance.now();
    let id = 0;
    const f = () => {
      const s = (performance.now() - t0) / 1000;
      setT(Math.min(s, OUTRO_SEC));
      if (s < OUTRO_SEC) id = requestAnimationFrame(f);
    };
    id = requestAnimationFrame(f);
    return () => cancelAnimationFrame(id);
  }, []);

  const rows = all.filter((d) => d.active && d.result).sort((a, b) => a.day - b.day);
  const burgers = rows.reduce((s, d) => s + d.result!.burgersSold, 0);
  const guests = rows.reduce((s, d) => s + d.result!.arrived, 0);
  const marks = rows.flatMap((d) => (d.math_result ?? []).flatMap((ok, i) => (ok === null ? [] : [ok && !d.math_tries?.[i]])));
  const count = (n: number, s: number, len = 2.6) => Math.round(n * ease((t - s) / len)).toLocaleString('ko-KR');

  let scene: ReactNode;
  if (t < PAPER + 0.7) {
    scene = <Shop dusk={0.35 + 0.65 * clamp(t / 4)}>
      <At x={640 + t * 120} y={478}><Walker who={{ customer: 3 }} frame={side(t)} /></At>
      <At x={720 + t * 120} y={462}><Walker who={{ customer: 5 }} frame={side(t)} /></At>
      <At x={430 - t * 105} y={470} flip><Walker who={{ customer: 0 }} frame={side(t + 0.2)} /></At>
      <div className="hello oMe" style={{ left: 569, animation: 'none', backgroundImage: `url(${ART}hello/me.svg)`, backgroundPositionX: Math.floor(t / 0.4) % 2 ? '100%' : 0 }} />
      <div className="oCaption" style={{ opacity: clamp((t - 0.8) / 0.6) }}>15일째 저녁, 마지막 손님이 돌아갔어요</div>
    </Shop>;
  } else if (t < BURGER) scene = null;
  else if (t < GUEST) {
    const s = t - BURGER;
    scene = <div className="oFull" style={{ background: 'var(--mustard)' }}>
      {Array.from({ length: 44 }, (_, i) => { // 아래 줄부터 쌓이는 버거
        const row = i < 12 ? 0 : i < 23 ? 1 : i < 34 ? 2 : 3, col = i - [0, 12, 23, 34][row];
        const x = 118 * col - 40 + (row % 2) * 59 + (rnd(i) - 0.5) * 16, y = 598 - row * 74;
        return <img key={i} className="oBurger" alt="" src={`${ART}${BURGERS[Math.floor(rnd(i + 90) * 6)]}.svg`}
          style={{ zIndex: 10 - row, transform: `translate(${x}px, ${-160 + (y + 160) * bounce((s - 0.1 - i * 0.055) / 0.7)}px) rotate(${(rnd(i + 50) - 0.5) * 16}deg)` }} />;
      })}
      <Big top="15일 동안 만든 버거" n={count(burgers, BURGER)} unit="개" />
    </div>;
  } else if (t < MATH) {
    const s = t - GUEST;
    scene = <div className="oFull" style={{ background: '#A9DAD3' }}>
      <div className="oGround" />
      {Array.from({ length: 13 }, (_, i) => {
        const lane = i % 2;
        return <At key={i} x={-150 - i * 118 + s * 330} y={lane ? 480 : 432}><Walker who={{ customer: i * 5 + (i >> 2) }} frame={side(s + i * 0.09)} /></At>;
      }).sort((a, b) => a.props.y - b.props.y)}
      <Big top="우리 가게를 찾아온 손님" n={count(guests, GUEST)} unit="명" />
    </div>;
  } else if (t < CASH) {
    const s = t - MATH;
    const popAt = (i: number) => 0.3 + i * (2.4 / Math.max(1, marks.length));
    const shown = marks.filter((ok, i) => ok && s >= popAt(i) + 0.1).length; // 도장이 찍힌 만큼만 센다
    scene = <div className="oFull" style={{ background: 'var(--cream2)' }}>
      <Big top={`영업 계획서 ${marks.length}문제 가운데 한 번에 맞힌 문제`} n={String(shown)} unit="개" />
      <div className="oMarks">{marks.map((ok, i) => {
        const p = back((s - popAt(i)) / 0.35);
        return <span key={i} className={ok ? 'ok' : ''}><i style={{ transform: `scale(${Math.max(0, p)})` }}>{ok ? '✓' : ''}</i></span>;
      })}</div>
    </div>;
  } else if (t < THANKS) scene = <Cash s={t - CASH} values={[START_CASH, ...rows.map((d) => d.cash_after ?? 0)]} cash={cash} />;
  else {
    const s = t - THANKS;
    const line = TALK.find((l) => s >= l.at && s < l.to);
    const p = line ? back((s - line.at) / 0.3) : 0;
    const bob = (who: string) => (line?.who === who ? -Math.abs(Math.sin(s * 7)) * 5 : 0);
    // 첫 인사는 꾸벅: 고개 숙이듯 살짝 눌렀다 편다
    const bow = s > 1.2 && s < 2.2 ? Math.sin(((s - 1.2) / 1) * Math.PI) : 0;
    const gone = s > LEAVE;
    const card = ease((s - CARD) / 0.8), letter = ease((s - LETTER) / 0.8);
    scene = <Shop dusk={1}>
      <At x={472} y={455 + bob('me')}>
        {gone ? <div className="hello oMe" style={{ left: 0, top: 0, animation: 'none', backgroundImage: `url(${ART}hello/me.svg)`, backgroundPositionX: Math.floor(s / 0.35) % 2 ? '100%' : 0 }} />
          : <div style={{ transformOrigin: '50% 100%', transform: `scaleY(${1 - bow * 0.12}) rotate(${bow * 7}deg)` }}><Walker who="me" /></div>}
      </At>
      <At x={690 + (gone ? (s - LEAVE) * 190 : 0)} y={455 + bob('boss')}><Walker who="boss" frame={gone ? side(s) : 0} /></At>
      {line && <div key={line.at} className={'introSay ' + line.who} style={{ animation: 'none', opacity: clamp((s - line.at) / 0.15), transform: `scale(${0.6 + 0.4 * p})` }}>
        <b>{line.who === 'me' ? '나' : '본점 매니저'}</b>{line.text}</div>}
      <div className="oCaption" style={{ opacity: card, transform: `translateY(${(1 - card) * 24}px)` }}>15일 동안 수고했어요, 사장님!</div>
      <div className="oLetter" style={{ opacity: letter, transform: `translateY(${(1 - letter) * 24}px)` }}>그리고 1년 동안 행복했습니다. 고생했어요~<b>- 민재쌤 -</b></div>
    </Shop>;
  }

  return (
    <div className="outro">
      {scene}
      {t >= PAPER && t < BURGER + 0.6 && <Receipt t={t} rows={rows} cash={cash} />}
      {t > OUTRO_SEC - 1.2 && <div className="oFull" style={{ background: 'var(--brown)', opacity: clamp((t - OUTRO_SEC + 1.2) / 1.1) }} />}
      <button className="btn small introSkip" onClick={onDone}>{t >= OUTRO_SEC ? '가게로 →' : '건너뛰기 ▶▶'}</button>
    </div>
  );
}

function Big({ top, n, unit }: { top: string; n: string; unit: string }) {
  return <div className="oBig"><div className="oTop">{top}</div><div className="oNum">{n}<small>{unit}</small></div></div>;
}

// 15일 영수증: 왼쪽에 하루 한 줄씩 찍히고, 오른쪽에 그날 배운 것이 나온다
function Receipt({ t, rows, cash }: { t: number; rows: DayRow[]; cash: number }) {
  const k = Math.floor((t - FIRST) / DAY_S); // 지금 찍는 날 (0부터)
  const day = clamp(k, 0, 14), q = (t - FIRST - day * DAY_S);
  const total = rows.reduce((s, d) => s + d.profit!, 0);
  const bonus = cash - START_CASH - total; // 자산에서 순이익을 뺀 나머지 = 수학 지원금
  const inY = 1 - ease((t - PAPER) / 0.7), outY = t > BURGER ? ease((t - BURGER) / 0.6) : 0;
  const info = DAYS_INFO[day], end = k > 14;
  const pop = back(q / 0.3);
  return (
    <div className="oPaper" style={{ transform: `translateY(${inY * 720 - outY * 730}px)` }}>
      <div className="oSlip">
        <div className="oSlipHead">버거 한입 15일 영수증</div>
        {rows.map((d, i) => (
          <div key={d.day} className="oRow" style={{ opacity: i <= k ? 1 : 0, background: i === k ? '#F2C14E66' : 'none' }}>
            <span>{d.day}일</span><span>{DAYS_INFO[d.day - 1].math}</span><span className={d.profit! < 0 ? 'down' : ''}>{d.profit! >= 0 ? '+' : ''}{won(d.profit!)}</span>
          </div>
        ))}
        <div className="oRow oTotal" style={{ opacity: end ? 1 : 0 }}><span>순이익 합계</span><span className={total < 0 ? 'down' : ''}>{won(total)}</span></div>
        {bonus > 0 && <div className="oRow oBonus" style={{ opacity: end ? 1 : 0 }}><span>수학 지원금</span><span>+{won(bonus)}</span></div>}
      </div>
      {k >= 0 && <div className="oDay">
        <div className="oDayN">{day + 1}<small>일차</small></div>
        <div className="oArt" style={{ transform: `scale(${0.7 + 0.3 * pop})` }}>
          {info.art[0] === '*' ? <TabIcon id={info.art.slice(1)} /> : <img alt="" src={`${ART}${info.art}.svg`} />}
        </div>
        <div className="oMath">{info.math}</div>
        <div className="oEvent">{info.event}</div>
      </div>}
    </div>
  );
}

// 자산 그래프: 1일 아침부터 15일 밤까지 한 줄로 그려진다
function Cash({ s, values, cash }: { s: number; values: number[]; cash: number }) {
  const lo = Math.min(0, ...values), hi = Math.max(1, ...values);
  const X = (i: number) => 110 + (i * 1060) / Math.max(1, values.length - 1), Y = (v: number) => 640 - ((v - lo) / (hi - lo)) * 330;
  const pos = ease((s - 0.3) / 3.2) * (values.length - 1), i = Math.min(Math.floor(pos), values.length - 2);
  const v = i < 0 ? cash : values[i] + (values[i + 1] - values[i]) * (pos - i);
  const pts = [...values.slice(0, i + 1).map((y, j) => [X(j), Y(y)]), [X(pos), Y(v)]];
  const line = pts.map((p) => p.join(',')).join(' ');
  const last = pos >= values.length - 1.001;
  return (
    <div className="oFull" style={{ background: 'var(--teal)', color: '#fff' }}>
      <svg width="1280" height="720" style={{ position: 'absolute' }}>
        <polygon points={`${X(0)},${Y(lo)} ${line} ${X(pos)},${Y(lo)}`} fill="#fff" opacity="0.2" />
        <line x1={110} x2={1170} y1={Y(0)} y2={Y(0)} stroke="#fff" strokeWidth="3" />
        <polyline points={line} fill="none" stroke="#fff" strokeWidth="8" strokeLinejoin="round" strokeLinecap="round" />
        {[1, 5, 10, 15].map((d) => <text key={d} x={X(d)} y={Y(lo) + 36} textAnchor="middle" fontSize="22" fill="#fff">{d}일</text>)}
      </svg>
      <div className="hello oRun" style={{ animation: 'none', transform: `translate(${X(pos) - 40}px, ${Y(v) - 122}px)`, backgroundImage: `url(${ART}hello/me.svg)`, backgroundPositionX: Math.floor(s / 0.3) % 2 ? '100%' : 0 }} />
      <Big top={`${START_CASH === 0 ? '빈손' : won(START_CASH)}으로 시작한 우리 가게의 자산`} n={Math.round(last ? cash : v).toLocaleString('ko-KR')} unit="원" />
    </div>
  );
}
