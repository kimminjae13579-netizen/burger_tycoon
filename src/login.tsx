// 학생 로그인 화면: 학급 코드 + 번호 + 비밀번호. 처음 번호면 비밀번호를 정한다 (선생님 초기화 뒤에도 새로 정한다).
import { useState } from 'react';
import { Boss } from './art.tsx';
import { callJoin, signIn, TEACHER_EMAIL } from './server.ts';
import type { Session } from './server.ts';

type Step = 'code' | 'new' | 'login' | 'reset' | 'teacher';


// 선생님용 주소: 주소 끝에 ?teacher 를 붙이면 선생님 코드 입력 화면만 열린다 (학생 화면에는 선생님 입구가 없다)
const TEACHER_URL = /[?&]teacher(&|=|$)/.test(location.search);

export function Login({ onDone, onGuest }: { onDone: (s: Session) => void; onGuest: () => void }) {
  const [tCode, setTCode] = useState('');
  const [step, setStep] = useState<Step>(TEACHER_URL ? 'teacher' : 'code');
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
    if (!Number.isInteger(n) || n < 1) throw new Error('학번은 숫자로 넣어 주세요.');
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
        {step === 'teacher' && '선생님 코드를 넣으세요.'}
      </div>

      {step === 'code' && <>
        <input className="field" inputMode="numeric" placeholder="학급 코드 (6자리)" maxLength={6}
          value={joinCode} onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, ''))} />
        <input className="field" inputMode="numeric" placeholder="학번 (숫자)" maxLength={6}
          value={number} onChange={(e) => setNumber(e.target.value.replace(/\D/g, ''))} />
        <button className="btn" disabled={busy || !joinCode || !number} onClick={check}>다음</button>
        <button className="btn sub" disabled={busy} onClick={onGuest}>게스트로 하기 (서버 없이 혼자 연습)</button>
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

      {step === 'teacher' && <>
        <input className="field" type="password" placeholder="선생님 코드" value={tCode} onChange={(e) => setTCode(e.target.value.trim())} />
        <button className="btn" disabled={busy || !tCode} onClick={() => run(async () => { try { onDone(await signIn(TEACHER_EMAIL, tCode, true)); } catch { throw new Error('코드가 맞지 않아요.'); } })}>로그인</button>
        {!TEACHER_URL && <button className="btn sub" disabled={busy} onClick={back}>뒤로</button>}
      </>}

      {msg && <div className="feedback bad">{msg}</div>}
    </div>
  );
}
