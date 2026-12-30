import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ADS, ALBA, COOK, DAYS, MENUS, NEWS, SERVICE, SIDES, START_CASH, TABLES, UPGRADES } from './engine/config.ts';
import type { Action, DayResult, Plan } from './engine/day.ts';
import { rollAds } from './engine/day.ts';
import { applyMath, makeQuestions, mathBonus } from './math.ts';
import { MathSheet } from './mathSheet.tsx';
import { Play } from './play.tsx';
import { ART, Boss, ShopSign } from './art.tsx';
import { firstPlan, ICON, PlanSheet, won } from './plan.tsx';
import type { ReactNode } from 'react';
import type { ItemId } from './engine/config.ts';
import { gradeAll, PastReports, Report } from './report.tsx';
import { adoptSave, bestProfits, clearSave, forgetOwner, lastPlan, load, newSave, pastResults, restart, SHOP_NAME, SIGN_COLOR, stashSave, store, todayRow } from './save.ts';
import type { Ans, DayRow, Run, Save } from './save.ts';
import { MathAll } from './mathAll.tsx';
import { Sheet } from './sheet.tsx';
import { Intro } from './intro.tsx';
import { Outro } from './outro.tsx';
import { Login } from './login.tsx';
import { Teacher } from './teacher.tsx';
import { Board } from './board.tsx';
import { callManage, GUEST, loadSession, refreshSession, saveSession } from './server.ts';
import type { Session } from './server.ts';
import { jumpSave, rescueSave } from './dev.ts';
import { sendReport } from './report.ts';
import { fetchSave, pickSave, putSave } from './cloud.ts';
import { COACH, THINK_MATH, THINK_PLAN } from './story.ts';
import './style.css';


// 그날 새로 열리는 것 (아침 이야기에서 강조): 이름 + 그림
type Opened = { name: string; icon: ReactNode };
const unlocksOn = (d: number): Opened[] => [
  ...(Object.entries({ ...MENUS, ...SIDES }) as [ItemId, { name: string; unlock: number }][]).filter(([, m]) => m.unlock === d).map(([id, m]) => ({ name: m.name, icon: ICON[id] })),
  ...Object.values(ADS).filter((a) => a.unlock === d).map((a) => ({ name: `${a.name} 광고`, icon: '📣' })),
  ...(ALBA.unlock === d ? [{ name: '알바', icon: '🧹' }] : []),
  ...(SERVICE.assistDay === d ? [{name: '사장(auto) 지원', icon: '☝️'}] : []),
  ...(COOK.staffUnlock === d ? [{ name: '일반 직원', icon: '🧑‍🍳' }] : []),
  ...Object.values(UPGRADES).filter((u) => u.unlock === d).map((u) => ({ name: u.name, icon: '🔧' })),
  ...(TABLES.unlock === d ? [{ name: '테이블 사기', icon: '🪑' }] : []),
];

function useScale() {
  const [s, setS] = useState(1);
  useEffect(() => {
    const f = () => setS(Math.min(innerWidth / 1280, innerHeight / 720));
    f();
    addEventListener('resize', f);
    return () => removeEventListener('resize', f);
  }, []);
  return s;
}


// 맨 위 줄의 🏆(순위표 크게 보기)와 ⚙(선생님 코드)가 쓰는 값: 로그인 토큰, 선생님 로그인이 되면 부르는 함수
const TopCtx = createContext<{ token?: string }>({});

// 설문: 2026-12-30 0시(기기 시각)부터 맨 위 줄에 보인다. 새 창으로 열려 게임은 그대로 둔다
const SURVEY_URL = 'https://docs.google.com/forms/d/e/1FAIpQLScE5SeKVui_ynjEEbENr600eR4GQKGM2Lf79Pgmt7EzYDwxSA/viewform';
const SURVEY_FROM = new Date(2026, 11, 30); // 달은 0부터라 11 = 12월

function TopBar({ save, title, cash, onPast }: { save: Save; title?: string; cash?: number; onPast?: () => void }) {
  const st = save.student;
  const { token } = useContext(TopCtx);
  const [pop, setPop] = useState<'' | 'board'>('');
  return (
    <>
    <div className="top">
      <div className="shop"><span className="sign" style={{ background: st.sign_color }} />{st.shop_name}
        {st.day <= DAYS && <span className="day">{st.day}일차</span>}{title && <span className="jua title">{title}</span>}</div>
      <div className="topRight">
        {new Date() >= SURVEY_FROM && <a className="btn teal small" style={{ textDecoration: 'none' }} href={SURVEY_URL} target="_blank" rel="noreferrer">📝 설문하기</a>}
        {onPast && <button className="btn sub small" onClick={onPast}>지난 보고서</button>}
        {token && <button className="sq" onClick={() => setPop('board')} aria-label="순위표 크게 보기">🏆</button>}
        <div className="cash"><span className="coin" />{won(cash ?? st.cash)}</div>
      </div>
    </div>
      {pop === 'board' && token && <div className="modal" onClick={() => setPop('')}>
        <div onClick={(e) => e.stopPropagation()} style={{ position: 'relative' }}>
          <Board token={token} big />
          <button className="sq diaryX" onClick={() => setPop('')} aria-label="닫기">✕</button>
        </div>
      </div>}
    </>
  );
}

function Setup({ onDone, askName }: { onDone: (name: string, color: string, nick: string) => Promise<void> | void; askName: boolean }) {
  const [nick, setNick] = useState('');
  const [busy, setBusy] = useState(false);
  const ok = !askName || nick.trim().length >= 1;
  return (
    <div className="center col">
      <Boss size={140} />
      <div className="bubble big">{SHOP_NAME} 사장님, 오늘부터 가게를 열어요!</div>
      <ShopSign name={SHOP_NAME} />
      {askName && <input className="field" placeholder="내 이름 (순위표에 보여요, 12글자까지)" maxLength={12} value={nick} onChange={(e) => setNick(e.target.value)} />}
      <button className="btn" disabled={!ok || busy} onClick={async () => { setBusy(true); try { await onDone(SHOP_NAME, SIGN_COLOR, nick.trim()); } finally { setBusy(false); } }}>가게 열기!</button>
    </div>
  );
}

const START_LABEL = { math: '오늘 영업 시작', plan: '이어서: 영업 준비', play: '이어서: 영업', report: '보고서 보기' };

// 날짜 고르기 (영업 일지 영수증): 오늘은 이어서, 끝낸 날은 확인 뒤 그날부터 다시, 아직 안 연 날은 잠김. 위아래로 밀어 고른다
function DayPick({ save, onToday, onPick, onClose }: { save: Save; onToday: () => void; onPick: (day: number) => void; onClose: () => void }) {
  const st = save.student;
  const profit = new Map(save.days.filter((d) => d.active && d.result).map((d) => [d.day, d.result!.profit]));
  const [shake, setShake] = useState<number | null>(null);
  const today = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => { // 오늘 줄을 가운데로 (scrollIntoView는 바깥 화면까지 밀어서 안 씀)
    const l = list.current, t = today.current;
    if (l && t) l.scrollTop = t.offsetTop - l.clientHeight / 2 + t.offsetHeight / 2;
  }, []);
  return (
    <div className="modal pickBg" onClick={onClose}>
      <div className="diary" onClick={(e) => e.stopPropagation()}>
        <button className="sq diaryX" onClick={onClose} aria-label="닫기">✕</button>
        <div className="diaryShop">— {st.shop_name} —</div>
        <div className="jua diaryTitle">영업 일지</div>
        <div className="diaryList" ref={list}>
          {Array.from({ length: DAYS }, (_, i) => {
            const day = i + 1, p = profit.get(day), now = day === st.day, locked = !testMode && day > st.day;
            return (<div key={day}>
              {i % 3 === 0 && <div className="diaryCh">{i / 3 + 1}차시</div>}
              <button ref={now ? today : undefined} className={'diaryRow' + (now ? ' today' : '') + (locked ? ' locked' : '') + (shake === day ? ' shake' : '')}
                aria-disabled={!now && p == null} onClick={() => (now ? onToday() : day < st.day && p != null ? onPick(day) : testMode ? (location.href = location.pathname + '?test&day=' + day) : (setShake(day), setTimeout(() => setShake(null), 400)))}> {/* 지난 날을 누르면 확인 뒤 그날부터 다시 한다 (선생님 결정, 2026-12-23) */}
                <b>DAY {day}</b><span className="dots" />
                {locked ? <span className="lock" aria-label="잠김" /> : now ? <span>{START_LABEL[st.stage]} ▶</span> : <span className="won">{p != null && (p >= 0 ? '+' : '') + won(p)} ✔</span>}
              </button>
            </div>);
          })}
        </div>
      </div>
    </div>
  );
}

// 15일 끝 화면과 지난 회차 목록에 쓰는 요약
function RunSummary({ cash, days }: Run) {
  const rows = days.filter((d) => d.active && d.result);
  const best = rows.reduce<DayRow | undefined>((b, d) => (!b || d.result!.profit > b.result!.profit ? d : b), undefined);
  const marks = rows.flatMap((d) => (d.math_result ?? []).flatMap((ok, i) => (ok === null ? [] : [ok && !d.math_tries?.[i]]))); // 처음에 맞힌 문항 (채점 안 하는 문항 빼고)
  return (
    <>
      <div className="rrow total"><span>최종 자산</span><span>{won(cash)}</span></div>
      {best && <div className="rrow"><span>가장 많이 번 날</span><span>{best.day}일차 {won(best.result!.profit)}</span></div>}
      <div className="rrow"><span>영업 계획서</span><span>{marks.length}문제 중 {marks.filter(Boolean).length}문제 맞힘</span></div>
    </>
  );
}

function Main({ save, onStart, onPast, onRuns, onRedo, onOutro, onRestart }: { save: Save; onStart: () => void; onPast: () => void; onRuns: () => void; onRedo: (day: number) => void; onOutro: () => void; onRestart: () => void }) {
  const st = save.student;
  const done = st.day > DAYS;
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState(false);
  const [askRestart, setAskRestart] = useState(false);
  const [askDay, setAskDay] = useState<number | null>(null);
  const enter = () => { if (open) return; setOpen(true); setTimeout(() => setPick(true), 350); }; // 문이 열리는 동안 일지가 문에서 날아 나온다
  return (
    <>
      <div className="mainScene">
        <ShopSign name={st.shop_name} />
        <button className={'shopDoor' + (open ? ' open' : '')} onClick={enter} aria-label="영업 일지 열기">
          <span className="leaf l" /><span className="leaf r" />
        </button>
        <div className="hello mainBoss" style={{ backgroundImage: `url(${ART}hello/boss.svg)` }} />
        <div className="hello mainMe" style={{ backgroundImage: `url(${ART}hello/me.svg)` }} />
        <div className="mainSide">
          {done && <div className="card final">
            <div className="jua big">🎉 15일 영업 끝!</div>
            <RunSummary cash={st.cash} days={save.days} />
            <button className="btn teal" onClick={onOutro}>🎬 마무리 영상 보기</button>
            <button className="btn sub" onClick={() => setAskRestart(true)}>처음부터 다시하기</button>
          </div>}
          {!!save.history?.length && <button className="btn sub" onClick={onRuns}>📒 지난 회차 기록 ({save.history.length})</button>}
        </div>
      </div>
      <TopBar save={save} onPast={save.days.some((d) => d.active && d.result) ? onPast : undefined} />
      {pick && <DayPick save={save} onToday={onStart} onPick={setAskDay} onClose={() => { setPick(false); setOpen(false); }} />}
      {askDay != null && <Confirm text={`${askDay}일차부터 다시 할까요? ${askDay}일차와 그 뒤의 기록은 지워지고, ${askDay}일차부터 차례로 다시 해요.`} ok="다시하기" onCancel={() => setAskDay(null)} onOk={() => { setAskDay(null); onRedo(askDay); }} />}
      {askRestart && <Confirm text="1일차부터 새로 시작해요. 지금까지의 15일 기록은 [지난 회차 기록]에서 볼 수 있어요." ok="처음부터 시작" onCancel={() => setAskRestart(false)} onOk={() => { setAskRestart(false); onRestart(); }} />}
    </>
  );
}

// 본점 매니저 대화: 말풍선 하나에 한 말씩, 글자가 차례로 나온다. 누르거나 Space·Enter → 다 나오기 전이면 바로 다 보이고, 다 나왔으면 다음 말.
// 대화가 끝나면 그날 새로 열린 것(opened)을 알림창으로 보여 준다.
type Line = { text: string; kind?: 'news' };
const TYPE_MS = 35; // 한 글자 나오는 시간
function Talk({ save, title, lines, opened = [], next, onNext }: { save: Save; title: string; lines: Line[]; opened?: Opened[]; next: string; onNext: () => void }) {
  const [n, setN] = useState(0);
  const [chars, setChars] = useState(0);
  const [pop, setPop] = useState<'no' | 'open' | 'seen'>(opened.length ? 'no' : 'seen');
  const line = lines[n], typing = chars < line.text.length, last = n === lines.length - 1;
  const done = last && !typing && pop === 'seen';
  useEffect(() => {
    if (!typing) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setChars(line.text.length);
    const t = setTimeout(() => setChars((c) => c + 1), TYPE_MS);
    return () => clearTimeout(t);
  });
  const step = () => {
    if (pop === 'open') return setPop('seen');
    if (typing) return setChars(line.text.length);
    if (!last) { setN(n + 1); setChars(0); return; }
    if (pop === 'no') return setPop('open');
    onNext();
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.code !== 'Enter') return;
      e.preventDefault();
      step();
    };
    addEventListener('keydown', f);
    return () => removeEventListener('keydown', f);
  });
  return (
    <>
      <TopBar save={save} title={title} />
      <div className="morning" onClick={step}>
        <Boss size={200} />
        <div className="talks">
          <div key={n} className={'bubble big ' + (line.kind ?? '')}>{line.text.slice(0, chars)}<span className="rest">{line.text.slice(chars)}</span></div>
        </div>
      </div>
      <div className="bottom">
        {done ? <button className="btn" onClick={onNext}>{next}</button> : <button className="btn sub" onClick={step}>다음 ▶</button>}
      </div>
      {pop === 'open' && <div className="modal" onClick={() => setPop('seen')}>
        <div className="card openedPop" onClick={(e) => e.stopPropagation()}>
          <div className="openedHead"><span className="new">NEW</span> 오늘 새로 열렸어요!</div>
          <div className="openedRow">{opened.map((it) => <span key={it.name} className="openedChip">{it.icon}{it.name}</span>)}</div>
          <button className="btn" onClick={() => setPop('seen')}>확인</button>
        </div>
      </div>}
    </>
  );
}
const morningLines = (d: number): Line[] => [{ text: NEWS[d].title, kind: 'news' }, { text: NEWS[d].talk }];

const Confirm = ({ text, ok, onOk, onCancel }: { text: string; ok: string; onOk: () => void; onCancel: () => void }) => (
  <div className="modal"><div className="card dialog"><p className="jua big">{text}</p>
    <div className="row end"><button className="btn sub" onClick={onCancel}>취소</button><button className="btn" onClick={onOk}>{ok}</button></div></div></div>
);

type Screen = 'main' | 'intro' | 'morning' | 'math' | 'plan' | 'play' | 'report' | 'past' | { pastDay: number } | 'runs' | 'outro' | { run: number; day?: number };

// 개발용 ?day=N (1~16, 16 = 15일을 마친 끝 화면): 그 날 아침으로 바로 가기. 한 번 적용하고 주소에서 지워 새로고침해도 다시 덮지 않는다
// 시험용 ?test: 배포 사이트에서도 날짜 고르기 전체 열기 (나중에 지울 것)
const testMode = /[?&]test(&|$)/.test(location.search);
const jumpDay = import.meta.env.DEV || testMode ? Number(new URLSearchParams(location.search).get('day')) : 0;
// 개발용 ?new: 기록을 지우고 가게 이름 짓기부터 새로 시작
const fresh = import.meta.env.DEV && /[?&]new(&|$)/.test(location.search);
// 개발용 ?intro: 첫 영업 영상을 바로 다시 보기
const introNow = import.meta.env.DEV && /[?&]intro(&|$)/.test(location.search);
const dropParam = (re: RegExp) => history.replaceState(null, '', location.pathname + location.search.replace(re, '$1').replace(/[?&]$/, ''));
function startSave() {
  if (fresh) { clearSave(); dropParam(/([?&])new&?/); return null; }
  const s = load();
  if (!(jumpDay >= 1 && jumpDay <= DAYS + 1)) return s;
  const j = jumpSave(jumpDay, s?.student.shop_name, s?.student.sign_color);
  store(j);
  dropParam(/([?&])day=\d+&?/);
  return j;
}

function App() {
  const [save, setSave] = useState<Save | null>(startSave);
  const [screen, setScreen] = useState<Screen>(introNow ? 'intro' : 'main');
  const [introSeen, setIntroSeen] = useState(false); // 같은 접속에서는 한 번만
  const [askRetry, setAskRetry] = useState(false);
  // 선생님 주소(?teacher)에서는 이 컴퓨터에 남은 학생 로그인을 지운다 (학생 잠김 화면이 선생님을 막지 않게)
  const [session, setSession] = useState<Session | null>(() => {
    const s = loadSession();
    if (/[?&]teacher(&|=|$)/.test(location.search) && s && !s.teacher) { saveSession(null); return null; }
    return s;
  }); // 학생 로그인 (서버 계정)
  const scale = useScale();
  const update = (next: Save) => {
    const s = { ...save, ...next, rev: (save?.rev ?? 0) + 1 }; // ...save: 지난 회차 기록(history)이 빠지지 않게
    try { store(s); } catch { alert('저장하지 못했어요. 다시 시도해 주세요.'); return false; }
    setSave(s);
    return true;
  };

  // 로그인하면 먼저 서버 기록과 맞춘다: 비밀번호 초기화 뒤나 다른 기기에서도 이어서 한다 (선생님 요청, 2026-12-30)
  const account = session && !session.guest && !session.teacher ? session.userId ?? session.email : '';
  const [syncedFor, setSyncedFor] = useState('');
  const [syncStop, setSyncStop] = useState<'' | 'fail' | 'elsewhere'>('');
  const [syncTry, setSyncTry] = useState(0);
  const [played, setPlayed] = useState({ day: 1, cash: 0 }); // 서버에 남은 날과 돈
  const sentRev = useRef(''); // 서버에 올린 마지막 기록
  const needSync = !!account && syncedFor !== account;
  useEffect(() => {
    if (!needSync || !session) return;
    let off = false;
    (async () => {
      setSyncStop('');
      const fresh = await refreshSession(session);
      if (off) return;
      if (fresh && fresh !== session) { saveSession(fresh); setSession(fresh); }
      const r = await fetchSave((fresh ?? session).access_token);
      if (off) return;
      if (r.status === 401) { saveSession(null); setSession(null); return; } // 로그인 만료 (비밀번호 초기화 등) → 다시 로그인. 이 기기의 기록은 그대로
      if (r.status !== 200 && !save) return setSyncStop('fail'); // 기록이 있는지 모르는데 새로 시작하게 하지 않는다
      if (!save && !r.save && r.playedDay > 1) { setPlayed({ day: r.playedDay, cash: r.cash ?? 0 }); return setSyncStop('elsewhere'); }
      if (r.save && (!save || pickSave(save, r.save) === 'server')) {
        if (save) stashSave();
        store(r.save); setSave(load());
        sentRev.current = `${account}:${r.save.rev}`;
      } else if (save && (save.rev == null || r.save)) { // 이 기기 것이 새것: 서버보다 큰 번호로 올린다
        const mine = { ...save, rev: Math.max(save.rev ?? 0, (r.save?.rev ?? 0) + (save.rev == null ? 1 : 0)) };
        store(mine); setSave(mine);
      }
      setSyncedFor(account);
    })();
    return () => { off = true; };
  }, [needSync, account, syncTry]);

  // 학생 접속 표시·진행 보고: 10초마다 알리고, 날·단계·자산이 바뀌면 바로 알린다
  const reportRef = useRef<Save | null>(save);
  reportRef.current = save;
  const reportTok = session && account && !needSync ? session.access_token : '';
  const reportKey = save ? `${save.student.day}|${save.student.stage}|${save.student.cash}|${save.rev}` : '';
  const [closed, setClosed] = useState(false); // 선생님이 학급을 닫아 둔 상태 (학생 화면을 막는다)
  const sessionRef = useRef(session);
  sessionRef.current = session;
  useEffect(() => {
    if (!reportTok) return;
    const send = async () => {
      const st = reportRef.current?.student, cur = sessionRef.current;
      if (!st || !cur) return;
      const fresh = await refreshSession(cur);
      if (fresh && fresh !== cur) { saveSession(fresh); setSession(fresh); return; } // 새 로그인으로 다시 실행된다
      const now = reportRef.current!, key = `${account}:${now.rev}`;
      if (sentRev.current !== key) putSave(fresh?.access_token ?? reportTok, now).then((code) => { if ((code >= 200 && code < 300) || code === 404) sentRev.current = key; }); // 실패하면 10초 뒤 다시 (404 = 아직 표가 없음)
      const { status, open } = await sendReport(fresh?.access_token ?? reportTok, { day: st.day, stage: st.stage, cash: st.cash, round: (reportRef.current!.history?.length ?? 0) + 1, best: Math.max(0, ...(reportRef.current!.history ?? []).map((r) => r.cash)), days: bestProfits(reportRef.current!) });
      if (typeof open === 'boolean') setClosed(!open); // 선생님이 학급을 닫으면 게임을 막는다
      if (status === 410) { // 선생님이 이 학생을 지웠다 → 이 컴퓨터의 기록도 지우고 로그인 화면으로
        clearSave(); forgetOwner(); saveSession(null);
        setSave(null); setSession(null);
        alert('선생님이 계정을 지웠어요. 기록을 지우고 처음 화면으로 돌아가요.');
      }
    };
    send();
    const t = setInterval(send, 10000);
    return () => clearInterval(t);
  }, [reportTok, reportKey]);

  let body;
  if (session?.teacher) body = <Teacher session={session} onLogout={() => { saveSession(null); setSession(null); }} />;
  else if (!session) body = <Login onDone={(s) => { if (adoptSave(s.userId ?? s.email)) setSave(load()); saveSession(s); setSession(s); }} onGuest={() => { if (adoptSave('guest')) setSave(load()); setSession(GUEST); }} />;
  else if (needSync) body = <div className="center col"><Boss size={140} />
    <div className="bubble big">{syncStop === 'fail' ? '기록을 불러오지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.'
      : syncStop === 'elsewhere' ? `${syncTry ? '아직 불러올 기록이 없어요. ' : ''}전에 ${played.day > DAYS ? '15일을 모두 마쳤어요' : `${played.day}일차까지 했어요`}. 하던 기기가 있으면 거기서 게임을 한 번 열고 [다시 불러오기]를 누르세요.`
      : '기록을 불러오는 중이에요…'}</div>
    {syncStop && <button className="btn" onClick={() => setSyncTry(syncTry + 1)}>다시 불러오기</button>}
    {syncStop === 'elsewhere' && played.day <= DAYS && <button className="btn teal" onClick={() => { if (update(rescueSave(played.day, played.cash))) setSyncedFor(account); }}>{played.day}일차부터 이어서 하기 ({won(played.cash)})</button>}
    {syncStop === 'elsewhere' && <button className="btn sub" onClick={() => setSyncedFor(account)}>1일차부터 새로 하기</button>}
  </div>;
  else if (!save) body = <Setup askName={!session.guest} onDone={async (name, color, nick) => {
    if (!session.guest) { // 서버에 내 이름 저장 (순위표에 보임)
      try { await callManage(session.access_token, { action: 'set_nickname', nickname: nick }); } catch (e) { alert((e as Error).message); return; }
    }
    update(newSave(name, color));
  }} />;
  else {
    const st = save.student;
    const row = todayRow(save);
    const setRow = (f: (r: DayRow) => DayRow, stage = st.stage) =>
      update({ student: { ...st, stage }, days: save.days.map((d) => (d === row ? f(d) : d)) });
    // 이 날의 시작 자산·개선 = 전날이 끝난 상태
    const before = (day: number, days = save.days) => days.find((d) => d.active && d.day === day - 1);
    const go = (s: Screen) => setScreen(s);

    // 영업 계획서 숫자: 어제 낸 영업 계획 (1일은 본점 기본 계획). 오늘 계획보다 먼저 푼다.
    const mathPlan = (day: number, days = save.days) => days.find((d) => d.active && d.day === day - 1 && d.planned)?.plan ?? firstPlan();
    const questions = (day: number, days = save.days) => makeQuestions(day, mathPlan(day, days), pastResults({ ...save, days }, day), before(day, days)?.cash_after ?? START_CASH);
    const qs = questions(st.day);
    // 계획서 처음 값: 오늘 해 본 계획(다시하기) → 전날 계획 → 1일 기본
    const tried = save.days.filter((d) => d.day === st.day && d.planned).at(-1)?.plan;
    const prevPlan = lastPlan(save);
    const initial = tried ?? (prevPlan ? { ...structuredClone(prevPlan), buy: [] } : firstPlan());
    const toPlan = () => go('plan');
    // 영업 계획서 지원금: 계획서에서 바로 받은 몫은 오늘 돈에 보이고, 결정 문항 몫까지 모두 보고서에서 자산에 더한다
    const bonusOf = (d: DayRow | undefined, day: number, now = false, days = save.days) => (d?.math_tries && d.math_answers ? mathBonus(questions(day, days), d.math_answers, d.math_tries, now) : 0);

    // 오늘 다시하기 전 마지막으로 낸 영업 계획서 (맞힌 정답 문항은 다시 풀지 않는다)
    const carryOf = () => {
      const last = save.days.filter((d) => !d.active && d.day === st.day && d.math_answers).at(-1);
      return last ? { answers: last.math_answers!, tries: last.math_tries } : undefined;
    };
    const submitMath = (a: Ans[], wrong: number[]) => {
      const days = [...save.days.filter((d) => !(d.active && d.day === st.day)), { day: st.day, active: true, plan: applyMath(qs, a, initial).plan, math_answers: a, math_result: gradeAll(qs, a), math_tries: wrong }];
      if (update({ student: { ...st, stage: 'plan' }, days })) toPlan();
    };
    const submitPlan = (submitted: Plan) => {
      const plan = rollAds(submitted, st.day); // 오늘 광고 손님 수는 여기서 정해진다 (학생은 영업 뒤 보고서에서 안다)
      const days = [...save.days.filter((d) => d !== row), { ...(row ?? { day: st.day, active: true }), plan, planned: true }];
      if (update({ student: { ...st, stage: 'play' }, days })) go('play');
    };
    const finishPlay = (result: DayResult, actions: Action[]) => {
      const cash_after = st.cash + result.profit + bonusOf(row, st.day);
      if (setRow((r) => ({ ...r, result, actions: [...actions], profit: result.profit, cash_after }), 'report')) go('report');
    };
    const nextDay = () => {
      if (update({ ...save, student: { ...st, day: st.day + 1, stage: 'math', cash: row!.cash_after!, owned: row!.result!.owned, tables: row!.result!.tables } })) go(st.day < DAYS ? 'main' : 'outro'); // 15일을 끝내면 마무리 영상
    };
    // 고른 날부터 다시 한다. 그날과 뒤의 기록은 지난 시도로 남긴다 (선생님 결정, 2026-12-21)
    const retryFrom = (day: number, to: Screen = 'morning') => {
      if (day > st.day) return;
      const b = before(day);
      const days = save.days.map((d) => (d.active && d.day >= day ? { ...d, active: false } : d));
      const student = { ...st, day, stage: 'math' as const, cash: b?.cash_after ?? START_CASH, owned: b?.result?.owned ?? [], tables: b?.result?.tables ?? TABLES.start, retries: st.retries + 1 };
      if (update({ student, days })) go(to);
    };

    const firstDay = st.day === 1 && st.stage === 'math' && st.retries === 0 && !introSeen; // 1일차를 처음 시작할 때만 영상
    const start = () => go(firstDay ? 'intro' : st.stage === 'math' ? 'morning' : st.stage === 'plan' ? 'plan' : st.stage);
    if (screen === 'main') body = <Main save={save} onStart={start} onPast={() => go('past')} onRuns={() => go('runs')} onRedo={(day) => retryFrom(day)} onOutro={() => go('outro')} onRestart={() => { if (update(restart(save))) setIntroSeen(false); }} />;
    else if (screen === 'intro') body = <Intro name={st.shop_name} color={st.sign_color} onDone={() => { setIntroSeen(true); go('morning'); }} />;
    else if (screen === 'morning') body = <Talk key={st.day} save={save} title="매니저의 아침 이야기" lines={morningLines(st.day)} opened={unlocksOn(st.day)}
      next={qs.length ? '영업 계획서 쓰기 →' : '영업 준비하러 가기 →'} onNext={() => (qs.length ? go('math') : toPlan())} />;
    else if (screen === 'math') body = <MathSheet key={`${st.day}-${st.retries}`} calc={st.day === 15} qs={qs} carry={carryOf()} onSubmit={submitMath} tips={THINK_MATH[st.day]} top={(earned) => <TopBar save={save} title="영업 계획서" cash={st.cash + earned} />} />;
    else if (screen === 'plan') body = <><TopBar save={save} title="영업 준비" cash={st.cash + bonusOf(row, st.day, true)} /><PlanSheet cash={st.cash + bonusOf(row, st.day, true)} prev={before(st.day)?.result} key={`${st.day}-${st.retries}`} day={st.day} owned={st.owned} tables={st.tables ?? TABLES.start} initial={row?.plan ?? initial} locked={row?.math_answers ? applyMath(qs, row.math_answers, row.plan).locked : []} onSubmit={submitPlan} coach={[...(THINK_PLAN[st.day] ?? []), ...(tried ? [] : COACH[st.day] ?? [])]} /></>;
    else if (screen === 'play') body = <Play key={st.day} name={st.shop_name} color={st.sign_color} state={{ day: st.day, cash: st.cash, owned: st.owned, tables: st.tables ?? TABLES.start }} plan={row!.plan} tutorial={st.day === 1 && st.retries === 0} onFinish={finishPlay} onRetry={() => retryFrom(st.day)} />;
    else if (screen === 'report') body = <>
      <TopBar save={save} title="매니저의 보고서" cash={row!.cash_after} />
      <Report row={row!} qs={qs} cashBefore={st.cash} mathBonus={bonusOf(row, st.day)} />
      <div className="bottom">
        <button className="btn sub" onClick={() => setAskRetry(true)}>↺ 다시하기</button>
        <button className="btn teal" onClick={nextDay}>{st.day < DAYS ? '다음 날로 →' : '15일 끝내기 →'}</button>
      </div>
      {askRetry && <Confirm text="오늘 결과를 지우고 영업 계획서부터 다시 해요." ok="다시하기" onCancel={() => setAskRetry(false)} onOk={() => { setAskRetry(false); retryFrom(st.day); }} />}
    </>;
    else if (screen === 'past') body = <>
      <TopBar save={save} title="지난 보고서" />
      <PastReports rows={save.days} onOpen={(d) => go({ pastDay: d })} />
      <div className="bottom"><button className="btn sub" onClick={() => go('main')}>← 가게로</button></div>
    </>;
    else if (screen === 'outro') body = <Outro rows={save.days} cash={st.cash} onDone={() => go('main')} />;
    else if (screen === 'runs') body = <>
      <TopBar save={save} title="지난 회차 기록" />
      <div className="past"><div className="dayCards">{(save.history ?? []).map((run, i) => (
        <div key={i} className="card final">
          <div className="jua big">{i + 1}회차</div>
          <RunSummary {...run} />
          <button className="btn sub small" onClick={() => go({ run: i })}>보기</button>
        </div>
      ))}</div></div>
      <div className="bottom"><button className="btn sub" onClick={() => go('main')}>← 가게로</button></div>
    </>;
    else if ('run' in screen) {
      const { run, day } = screen, days = save.history![run].days;
      const d = days.find((x) => x.day === day && x.result);
      body = <>
        <TopBar save={save} title={`${run + 1}회차${d ? ` ${d.day}일차` : ''} 보고서`} />
        {d ? <Report row={d} qs={questions(d.day, days)} cashBefore={before(d.day, days)?.cash_after ?? START_CASH} mathBonus={bonusOf(d, d.day, false, days)} />
          : <PastReports rows={days} onOpen={(n) => go({ run, day: n })} />}
        <div className="bottom"><button className="btn sub" onClick={() => go(d ? { run } : 'runs')}>← 목록</button></div>
      </>;
    }
    else {
      const d = save.days.find((x) => x.active && x.day === screen.pastDay)!;
      body = <>
        <TopBar save={save} title={`${d.day}일차 보고서`} />
        <Report row={d} qs={questions(d.day)} cashBefore={before(d.day)?.cash_after ?? START_CASH} mathBonus={bonusOf(d, d.day)} />
        <div className="bottom">
          <button className="btn sub" onClick={() => go('past')}>← 목록</button>
          <button className="btn sub" onClick={() => setAskRetry(true)}>↺ 이 날 다시하기</button>
        </div>
        {askRetry && <Confirm text={d.day === st.day ? '오늘 결과를 지우고 영업 계획서부터 다시 해요.' : `${d.day}일차로 돌아가요. ${d.day}일차 이후의 기록은 모두 지워지고, ${d.day}일차 영업 계획서부터 다시 해요.`} ok="다시하기" onCancel={() => setAskRetry(false)} onOk={() => { setAskRetry(false); retryFrom(d.day); }} />}
      </>;
    }
  }

  // 선생님이 학급을 닫으면 게임 화면(영업 중 포함)을 치운다. 다시 열리면 하던 영업은 처음부터 다시 한다.
  if (closed && session && !session.teacher && !session.guest) body = <div className="stage"><div className="card" style={{ padding: 40, textAlign: 'center', fontSize: 26, maxWidth: 720 }}>
    <div className="jua big">선생님이 게임을 잠갔어요</div>
    <p style={{ marginTop: 16 }}>선생님이 시작하면 다시 할 수 있어요. 이 화면은 자동으로 바뀌어요.</p>
  </div></div>;

  return (
    <div className="stage">
      <TopCtx.Provider value={{ token: session && !session.guest && !session.teacher ? session.access_token : undefined }}>
        <div className="frame" style={{ transform: `scale(${scale})` }}>{body}</div>
      </TopCtx.Provider>
      <div className="portrait">가로로 돌려 주세요</div>
    </div>
  );
}

// 개발용 그림 모음: 주소에 ?design, 영업 계획서 모음: ?math
const design = import.meta.env.DEV && location.search.includes('design');
// 개발용 ?outro: 마무리 영상 미리 보기 (15일을 마친 시험 기록으로, 저장하지 않음)
function OutroDemo() {
  const [s] = useState(() => jumpSave(DAYS + 1));
  const [n, setN] = useState(0);
  const scale = useScale();
  return <div className="stage"><div className="frame" style={{ transform: `scale(${scale})` }}><Outro key={n} rows={s.days} cash={s.student.cash} onDone={() => setN(n + 1)} /></div></div>;
}
const outro = import.meta.env.DEV && /[?&]outro(&|$)/.test(location.search);
createRoot(document.getElementById('root')!).render(outro ? <OutroDemo /> : design ? <Sheet /> : import.meta.env.DEV && location.search.includes('math') ? <MathAll /> : <App />);
