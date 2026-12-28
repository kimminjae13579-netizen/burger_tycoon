// 교사 화면: 학급 만들기, 학생 현황표(10초마다 갱신), 비밀번호 초기화. 데이터는 서버 규칙이 내 학급만 보여 준다.
import { useEffect, useState } from 'react';
import { callManage, rest } from './server.ts';
import type { Session } from './server.ts';

type ClassRow = { id: number; name: string; size: number; join_code: string; open: boolean };
type StudentRow = { id: string; number: number; nickname: string | null; shop_name: string | null; name_hidden: boolean; day: number; round?: number; best_cash?: number; stage: string; cash: number; live_profit: number; last_seen_at: string | null; need_password: boolean };

const STAGE: Record<string, string> = { math: '수학', plan: '계획서', play: '영업', report: '보고서' };

export function Teacher({ session, onLogout }: { session: Session; onLogout: () => void }) {
  const token = session.access_token;
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [cid, setCid] = useState<number | null>(null);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [newName, setNewName] = useState('');
  const [newSize, setNewSize] = useState('30');
  const [msg, setMsg] = useState('');
  const [now, setNow] = useState(Date.now());

  const loadClasses = async () => {
    const rows = await rest('classes?select=id,name,size,join_code,open&order=id', token);
    setClasses(rows);
    if (cid === null && rows.length) setCid(rows[0].id);
  };
  const loadStudents = async () => {
    if (cid === null) return setStudents([]);
    const list = (extra: string) => rest(`students?select=id,number,nickname,shop_name,name_hidden,day,stage,cash,live_profit,last_seen_at,need_password${extra}&class_id=eq.${cid}&order=number`, token);
    // round 칸이 아직 없는 데이터베이스(schema.sql 미적용)에서도 현황표는 보이게 한다
    setStudents(await list(',round,best_cash').catch(() => list(',round')).catch(() => list('')));
  };

  const fail = (e: unknown) => setMsg((e as Error).message);
  useEffect(() => { loadClasses().catch(fail); }, []);
  useEffect(() => {
    loadStudents().catch(fail);
    const timer = setInterval(() => { setNow(Date.now()); loadStudents().catch(() => {}); }, 10000);
    return () => clearInterval(timer);
  }, [cid]);

  const createClass = async () => {
    setMsg('');
    const size = Number(newSize);
    if (!newName.trim()) return setMsg('학급 이름을 넣어 주세요.');
    if (!Number.isInteger(size) || size < 1 || size > 90) return setMsg('인원은 1~90명이에요.');
    try {
      const [row] = await rest('classes?select=id,name,size,join_code,open', token, {
        method: 'POST', body: { name: newName.trim(), size, teacher_id: session.userId }, prefer: 'return=representation',
      });
      setNewName('');
      setCid(row.id);
      await loadClasses();
      setMsg(`"${row.name}" 학급을 만들었어요. 참여 코드: ${row.join_code}`);
    } catch (e) { fail(e); }
  };

  const resetPassword = async (s: StudentRow) => {
    if (!confirm(`학번 ${s.number} 학생의 비밀번호를 초기화할까요? 게임 기록은 그대로예요.`)) return;
    try {
      await rest(`students?id=eq.${s.id}`, token, { method: 'PATCH', body: { need_password: true } });
      setMsg(`학번 ${s.number}: 다음 로그인 때 새 비밀번호를 정해요.`);
      loadStudents();
    } catch (e) { fail(e); }
  };

  const deleteStudent = async (s: StudentRow) => {
    if (!confirm(`학번 ${s.number} 학생을 삭제할까요?\n계정과 게임 기록이 모두 지워지고 되돌릴 수 없어요.`)) return;
    try {
      await callManage(token, { action: 'delete_student', studentId: s.id });
      setMsg(`학번 ${s.number} 학생을 삭제했어요.`);
      loadStudents();
    } catch (e) { fail(e); }
  };

  const renameStudent = async (s: StudentRow) => {
    const v = prompt(`학번 ${s.number} 학생의 이름을 바꿔요 (1~12글자)`, s.nickname ?? '');
    if (v === null) return;
    const name = v.trim();
    if (name.length < 1 || name.length > 12) return setMsg('이름은 1~12글자예요.');
    try {
      await rest(`students?id=eq.${s.id}`, token, { method: 'PATCH', body: { nickname: name } });
      setMsg(`학번 ${s.number}: 이름을 "${name}"(으)로 바꿨어요.`);
      loadStudents();
    } catch (e) { fail(e); }
  };

  const cur = classes.find((c) => c.id === cid);

  // 학급 열기/닫기: 닫으면 학생 화면이 10초 안에 막히고, 열면 다시 풀린다
  const toggleOpen = async () => {
    if (!cur) return;
    const next = !cur.open;
    if (!next && !confirm('학급을 닫을까요?\n학생들 화면이 10초 안에 막혀요. 하던 영업은 사라지고, 다시 열면 그 영업을 처음부터 해요.')) return;
    try {
      await rest(`classes?id=eq.${cur.id}`, token, { method: 'PATCH', body: { open: next } });
      setMsg(next ? `"${cur.name}" 학급을 열었어요. 학생 화면이 10초 안에 풀려요.` : `"${cur.name}" 학급을 닫았어요. 학생 화면이 10초 안에 막혀요.`);
      loadClasses();
    } catch (e) { fail(e); }
  };

  return (
    <div style={{ height: '100%', overflowY: 'auto', boxSizing: 'border-box', padding: '24px 24px 60px' }}>
    <div style={{ maxWidth: 1000, margin: '0 auto', fontSize: 18 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div className="jua big">선생님 화면</div>
        <button className="btn sub" onClick={onLogout}>로그아웃</button>
      </div>

      <div className="card" style={{ padding: 16, margin: '16px 0' }}>
        <b>학급 만들기</b>
        <div className="row" style={{ gap: 8, marginTop: 8 }}>
          <input className="field" style={{ width: 240 }} placeholder="학급 이름 (예: 1학년 3반)" value={newName} onChange={(e) => setNewName(e.target.value)} />
          <input className="field" style={{ width: 120 }} inputMode="numeric" placeholder="인원" value={newSize} onChange={(e) => setNewSize(e.target.value.replace(/\D/g, ''))} />
          <button className="btn" onClick={createClass}>만들기</button>
        </div>
      </div>

      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        {classes.map((c) => (
          <button key={c.id} className={c.id === cid ? 'btn' : 'btn sub'} onClick={() => setCid(c.id)}>{c.name} ({c.join_code})</button>
        ))}
        {!classes.length && <span>아직 학급이 없어요. 위에서 만들어 주세요.</span>}
      </div>

      {msg && <div className="feedback" style={{ margin: '12px 0' }}>{msg}</div>}

      {cur && <>
        <div className="row" style={{ gap: 12, margin: '16px 0 8px', alignItems: 'center' }}>
          <b>{cur.name}</b> · 참여 코드 <b>{cur.join_code}</b> · 10초마다 갱신
          <button className={cur.open ? 'btn sub' : 'btn'} onClick={toggleOpen}>{cur.open ? '■ 종료 (학생 게임 막기)' : '▶ 시작 (학생 게임 열기)'}</button>
          <span style={{ color: cur.open ? '#2e9e5b' : '#c0392b' }}>{cur.open ? '● 열림' : '● 닫힘'}</span>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', background: '#fff' }}>
          <thead>
            <tr style={{ background: '#f4efe6' }}>
              {['학번', '이름', '회차', '날', '단계', '자산(추정 포함)', '지난 최고', '접속', ''].map((h) => <th key={h} style={{ padding: 8, textAlign: 'left' }}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {students.map((s) => {
              const online = !!s.last_seen_at && now - new Date(s.last_seen_at).getTime() < 60000;
              return (
                <tr key={s.id} style={{ borderTop: '1px solid #e5dccd' }}>
                  <td style={{ padding: 8 }}>{s.number}</td>
                  <td style={{ padding: 8 }}>{s.nickname ?? '-'}{s.name_hidden ? ' (가림)' : ''}</td>
                  <td style={{ padding: 8, fontWeight: (s.round ?? 1) > 1 ? 700 : 400 }}>{s.round ?? '-'}</td>
                  <td style={{ padding: 8 }}>{s.day > 15 ? '끝' : `${s.day}일`}</td>
                  <td style={{ padding: 8 }}>{STAGE[s.stage] ?? s.stage}</td>
                  <td style={{ padding: 8 }}>{(s.cash + s.live_profit).toLocaleString('ko-KR')}원</td>
                  <td style={{ padding: 8 }}>{s.best_cash ? `${s.best_cash.toLocaleString('ko-KR')}원` : '-'}</td>
                  <td style={{ padding: 8 }}><span style={{ color: online ? '#2e9e5b' : '#aaa' }}>●</span> {online ? '접속 중' : '나감'}</td>
                  <td style={{ padding: 8 }}>
                    {s.need_password ? <span>초기화 대기</span> : <button className="btn sub" onClick={() => resetPassword(s)}>비밀번호 초기화</button>}
                    {' '}<button className="btn sub" onClick={() => renameStudent(s)}>이름 바꾸기</button>{' '}<button className="btn sub" onClick={() => deleteStudent(s)}>삭제</button>
                  </td>
                </tr>
              );
            })}
            {!students.length && <tr><td colSpan={9} style={{ padding: 16 }}>아직 로그인한 학생이 없어요.</td></tr>}
          </tbody>
        </table>
      </>}
    </div>
    </div>
  );
}
