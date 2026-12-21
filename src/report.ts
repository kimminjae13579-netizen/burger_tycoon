// 학생 진행 보고 (선생님 화면용). 실패해도 게임은 그대로 돈다.
import { SUPABASE_URL, PUBLISHABLE_KEY } from './server.ts';

export type Progress = { day: number; stage: string; cash: number };

// 돌려주는 값: 서버 응답 번호 (410 = 선생님이 계정을 지움, 0 = 연결 실패)
export async function sendReport(token: string, p: Progress): Promise<number> {
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/report`, {
      method: 'POST',
      headers: { apikey: PUBLISHABLE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(p),
    });
    return res.status;
  } catch { return 0; }
}
