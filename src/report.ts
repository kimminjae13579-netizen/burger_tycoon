// 학생 진행 보고 (선생님 화면용). 실패해도 게임은 그대로 돈다.
import { SUPABASE_URL, PUBLISHABLE_KEY } from './server.ts';

export type Progress = { day: number; stage: string; cash: number };

export function sendReport(token: string, p: Progress) {
  return fetch(`${SUPABASE_URL}/functions/v1/report`, {
    method: 'POST',
    headers: { apikey: PUBLISHABLE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(p),
  }).catch(() => {});
}
