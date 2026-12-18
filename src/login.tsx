// 학생 로그인 화면: 학급 코드 + 번호 + 비밀번호. 처음 번호면 비밀번호를 정한다 (선생님 초기화 뒤에도 새로 정한다).
import { useState } from 'react';
import { Boss } from './art.tsx';
import { callJoin, signIn } from './server.ts';
import type { Session } from './server.ts';

type Step = 'code' | 'new' | 'login' | 'reset';

// 시험용 안내: 시험반(학급 번호 1)의 계정이다. 실제 학생이 쓰기 전에 SHOW_TEST_HINT 를 false 로 바꾼다.
const SHOW_TEST_HINT = true;
const TEST = { code: '331835', number: '1', password: '123456' };

export function Login({ onDone }: { onDone: (s: Session) => void }) {
  const [step, setStep] = useState<Step>('code');
  const [joinCode, setJoinCode] = useState('');
  const [number, setNumber] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (f: () => Promise<void>) => {
    setBusy(true); setMsg('');
    try { await f(); } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };

  const check = () => run(async () => {
    if (!/^\d{6}$/.test(joinCode)) throw new Error('학급 코드는 숫자 6자리예요.');
    const n = Number(number);
    if (!Number.isInteger(n) || n < 1) throw new Error('번호를 다시 넣어 주세요.');
    const r = await callJoin({ action: 'check', joinCode, number: n });
    setEmail(r.email);
    setStep(r.status === 'login' ? 'login' : r.status === 'reset' ? 'reset' : 'new');
    setPw(''); setPw2('');
  });

  const finish = async (password: string) => {
    const s = await signIn(email, password);
    onDone(s);
  };

  const setPassword = () => run(async () => {
    if (!/^\d{6,}$/.test(pw)) throw new Error('비밀번호는 숫자 6자리 이상이에요.');
    if (pw !== pw2) throw new Error('두 번 넣은 비밀번호가 달라요.');
    await callJoin({ action: 'set', joinCode, number: Number(number), password: pw });
    await finish(pw);
  });

  const logIn = () => run(async () => {
    if (!pw) throw new Error('비밀번호를 넣어 주세요.');
    await finish(pw);
  });

  const back = () => { setStep('code'); setMsg(''); setPw(''); setPw2(''); };

  return (
    <div className="center col">
      <Boss size={120} />
      <div className="bubble big">
        {step === 'code' && '학급 코드와 번호를 넣어 들어오세요.'}
        {step === 'new' && '처음 오셨네요! 비밀번호를 정해 주세요. (숫자 6자리 이상)'}
        {step === 'reset' && '선생님이 비밀번호를 초기화했어요. 새 비밀번호를 정해 주세요.'}
        {step === 'login' && '비밀번호를 넣어 들어오세요.'}
      </div>

      {step === 'code' && <>
        <input className="field" inputMode="numeric" placeholder="학급 코드 (6자리)" maxLength={6}
          value={joinCode} onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, ''))} />
        <input className="field" inputMode="numeric" placeholder="번호" maxLength={2}
          value={number} onChange={(e) => setNumber(e.target.value.replace(/\D/g, ''))} />
        <button className="btn" disabled={busy || !joinCode || !number} onClick={check}>다음</button>
      </>}

      {(step === 'new' || step === 'reset') && <>
        <input className="field" type="password" inputMode="numeric" placeholder="비밀번호 (숫자 6자리 이상)"
          value={pw} onChange={(e) => setPw(e.target.value.replace(/\D/g, ''))} />
        <input className="field" type="password" inputMode="numeric" placeholder="비밀번호 한 번 더"
          value={pw2} onChange={(e) => setPw2(e.target.value.replace(/\D/g, ''))} />
        <button className="btn" disabled={busy} onClick={setPassword}>이걸로 정하기</button>
        <button className="btn sub" disabled={busy} onClick={back}>뒤로</button>
      </>}

      {step === 'login' && <>
        <input className="field" type="password" inputMode="numeric" placeholder="비밀번호"
          value={pw} onChange={(e) => setPw(e.target.value.replace(/\D/g, ''))} />
        <button className="btn" disabled={busy} onClick={logIn}>들어가기</button>
        <button className="btn sub" disabled={busy} onClick={back}>뒤로</button>
      </>}

      {msg && <div className="feedback bad">{msg}</div>}

      {SHOW_TEST_HINT && (
        <div className="feedback" style={{ fontSize: 18 }}>
          <b>시험용 계정</b> · 학급 코드 {TEST.code} · 번호 {TEST.number} · 비밀번호 {TEST.password}
          {step === 'code' && <> <button className="btn sub" onClick={() => { setJoinCode(TEST.code); setNumber(TEST.number); }}>채우기</button></>}
        </div>
      )}
    </div>
  );
}
