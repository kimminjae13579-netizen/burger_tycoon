// 학생 화면 순위표: 같은 반 1위~10위만 (서버 함수 leaderboard 가 10명만 돌려준다). 5초마다 새로 읽는다.
import { useEffect, useState } from 'react';
import { rest } from './server.ts';

type Row = { rank: number; shop: string; day: number; stage: string; total: number };

export function Board({ token }: { token: string }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r: Row[] = await rest('rpc/leaderboard', token, { method: 'POST', body: {} });
        if (alive) { setRows(r.slice(0, 10)); setErr(''); }
      } catch { if (alive) setErr('순위표를 못 불러왔어요. 다시 로그인하면 보여요.'); }
    };
    load();
    const t = setInterval(load, 5000);
    return () => { alive = false; clearInterval(t); };
  }, [token]);

  return (
    <div className="card" style={{ padding: 14, minWidth: 300 }}>
      <div className="jua big">🏆 순위표 (1~10위)</div>
      {err && <div style={{ fontSize: 16 }}>{err}</div>}
      {!err && rows && !rows.length && <div style={{ fontSize: 16 }}>아직 순위가 없어요.</div>}
      {rows?.map((r) => (
        <div className="rrow" key={r.rank} style={{ fontSize: 18 }}>
          <span>{r.rank}위 {r.shop} <small>({r.day > 15 ? '끝' : `${r.day}일`})</small></span>
          <span>{r.total.toLocaleString('ko-KR')}원</span>
        </div>
      ))}
    </div>
  );
}
