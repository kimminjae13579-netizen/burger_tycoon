// 학생 화면 순위표: 같은 반 1위~10위만 (서버 함수가 10명만 돌려준다). 5초마다 새로 읽는다.
// 두 가지: 지금 자산 순위, 일별 최고 손익 (날을 골라 그 날 영업 순이익 순위)
import { useEffect, useState } from 'react';
import { rest } from './server.ts';

type Total = { rank: number; shop: string; day: number; stage: string; total: number };
type Daily = { rank: number; shop: string; profit: number };

export function Board({ token, big }: { token: string; big?: boolean }) {
  const k = big ? 1.5 : 1;
  const [mode, setMode] = useState<'total' | 'day'>('total');
  const [day, setDay] = useState(1);
  const [total, setTotal] = useState<Total[] | null>(null);
  const [daily, setDaily] = useState<Daily[] | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    let alive = true;
    setErr('');
    const load = async () => {
      try {
        if (mode === 'total') {
          const r: Total[] = await rest('rpc/leaderboard', token, { method: 'POST', body: {} });
          if (alive) setTotal(r.slice(0, 10));
        } else {
          const r: Daily[] = await rest('rpc/daily_leaderboard', token, { method: 'POST', body: { p_day: day } });
          if (alive) setDaily(r.slice(0, 10));
        }
        if (alive) setErr('');
      } catch { if (alive) setErr('순위표를 못 불러왔어요. 다시 로그인하면 보여요.'); }
    };
    load();
    const t = setInterval(load, 5000);
    return () => { alive = false; clearInterval(t); };
  }, [token, mode, day]);

  const tab = (m: 'total' | 'day', label: string) => (
    <button className={mode === m ? 'btn' : 'btn sub'} style={{ fontSize: 16 * k, padding: '4px 12px' }} onClick={() => setMode(m)}>{label}</button>
  );

  return (
    <div className="card" style={{ padding: 14 * k, minWidth: big ? 640 : 320 }}>
      <div className="jua big">🏆 순위표 (1~10위)</div>
      <div className="row" style={{ gap: 6, margin: '6px 0' }}>{tab('total', '자산')}{tab('day', '일별 최고 손익')}</div>

      {mode === 'day' && (
        <div className="row" style={{ gap: 4, flexWrap: 'wrap', margin: '4px 0' }}>
          {Array.from({ length: 15 }, (_, i) => i + 1).map((d) => (
            <button key={d} className={d === day ? 'btn' : 'btn sub'} style={{ fontSize: 14 * k, padding: '2px 8px', minWidth: 36 * k }} onClick={() => setDay(d)}>{d}</button>
          ))}
        </div>
      )}

      {err && <div style={{ fontSize: 16 * k }}>{err}</div>}

      {!err && mode === 'total' && (total && !total.length ? <div style={{ fontSize: 16 * k }}>아직 순위가 없어요.</div> : total?.map((r) => (
        <div className="rrow" key={r.rank} style={{ fontSize: 18 * k }}>
          <span>{r.rank}위 {r.shop} <small>({r.day > 15 ? '끝' : `${r.day}일`})</small></span>
          <span>{r.total.toLocaleString('ko-KR')}원</span>
        </div>
      )))}

      {!err && mode === 'day' && (daily && !daily.length ? <div style={{ fontSize: 16 * k }}>{day}일차를 마친 친구가 아직 없어요.</div> : daily?.map((r) => (
        <div className="rrow" key={r.rank} style={{ fontSize: 18 * k }}>
          <span>{r.rank}위 {r.shop}</span>
          <span>{r.profit.toLocaleString('ko-KR')}원</span>
        </div>
      )))}
    </div>
  );
}
