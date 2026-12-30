// 게임 기록을 서버(saves 표)에도 둔다. 비밀번호 초기화 뒤나 다른 기기에서 로그인해도 이어서 하기 위한 것.
import { PUBLISHABLE_KEY, SUPABASE_URL } from './server.ts';
import type { Save } from './save.ts';

const call = (path: string, token: string, body?: unknown) => fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
  method: body === undefined ? 'GET' : 'POST',
  headers: { apikey: PUBLISHABLE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  body: body === undefined ? undefined : JSON.stringify(body),
  signal: AbortSignal.timeout(10000),
});

// status 0 = 연결 실패, 401 = 로그인 만료. playedDay = 서버가 아는 진행한 날 (기록은 없는데 1보다 크면 다른 기기에서 하던 학생)
export async function fetchSave(token: string): Promise<{ status: number; save?: Save; playedDay: number; cash?: number }> {
  try {
    const res = await call('saves?select=save', token);
    if (!res.ok && res.status !== 404) return { status: res.status, playedDay: 1 }; // 404 = 아직 표를 안 만든 데이터베이스
    const save = res.ok ? ((await res.json())[0]?.save as Save | undefined) : undefined;
    if (save) return { status: 200, save, playedDay: save.student.day };
    const st = await call('students?select=day,cash', token);
    if (!st.ok) return { status: st.status, playedDay: 1 };
    const me = (await st.json())[0];
    return { status: 200, playedDay: me?.day ?? 1, cash: me?.cash };
  } catch { return { status: 0, playedDay: 1 }; }
}

// 서버에 저장. 서버 기록이 더 새것이면 서버가 덮지 않는다 (put_save).
export async function putSave(token: string, s: Save): Promise<number> {
  try { return (await call('rpc/put_save', token, { p_rev: s.rev ?? 0, p_save: slim(s) })).status; } catch { return 0; }
}

// 화면에 안 쓰이는 것(행동 기록, 날마다 마지막 것을 뺀 지난 시도)은 빼고 보낸다
export function slim(s: Save): Save {
  const days = s.days.filter((d, i) => d.active || !s.days.some((x, j) => j > i && !x.active && x.day === d.day));
  return { ...s, days: days.map(({ actions: _, ...d }) => d) };
}

// 이 기기 기록과 서버 기록 가운데 이어서 할 것. 저장할 때마다 rev가 1씩 커지므로 큰 쪽이 새것이다.
// rev가 없는 예전 기록은 더 많이 진행한 쪽 (회차 → 날).
export function pickSave(local: Save, server: Save): 'local' | 'server' {
  if (local.rev != null) return local.rev >= (server.rev ?? 0) ? 'local' : 'server';
  const far = (s: Save) => (s.history?.length ?? 0) * 100 + s.student.day;
  if (server.rescued && far(local) === far(server)) return 'local'; // 채워 넣은 기록보다 진짜 기록이 먼저
  return far(local) > far(server) ? 'local' : 'server';
}
