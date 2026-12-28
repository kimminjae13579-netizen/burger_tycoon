// 학생 진행 보고 (선생님 화면용). 실패해도 게임은 그대로 돈다.
import { SUPABASE_URL, PUBLISHABLE_KEY } from './server.ts';

export type Progress = { day: number; stage: string; cash: number; round?: number; best?: number; days?: [number, number][] }; // best: 지난 회차 가운데 가장 높은 최종 자산, days: [날, 가장 높은 순이익]

// 돌려주는 값: 서버 응답 번호 (410 = 선생님이 계정을 지움, 0 = 연결 실패)와 학급이 열려 있는지 (open)
export async function sendReport(token: string, p: Progress): Promise<{ status: number; open?: boolean }> {
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/report`, {
      method: 'POST',
      headers: { apikey: PUBLISHABLE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(p),
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, open: typeof data.open === 'boolean' ? data.open : undefined };
  } catch { return { status: 0 }; }
}
