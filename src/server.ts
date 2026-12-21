// 서버(Supabase) 연결: 학생 로그인 함수(join)와 로그인 주고받기. 공개용 키만 쓴다 (비밀 키는 여기 없다).
// 공개 주소와 공개 키는 학급 코드와 달리 누가 봐도 되는 값이다. 학생 기록은 서버 규칙(RLS)이 막는다.
export const SUPABASE_URL = 'https://xgcxtijegpaclqdipqao.supabase.co';
export const PUBLISHABLE_KEY = 'sb_publishable_UjFiziYzJA_45d5bazwVRw_AnU29VtJ';

// 선생님 계정의 가짜 이메일 (진짜 이메일이 아니다). 선생님은 코드(=비밀번호)만 넣는다. Supabase 에 이 이메일로 교사 계정을 만들어 둔다.
export const TEACHER_EMAIL = 'teacher@example.com';

const SESSION_KEY = 'burger_tycoon_session';
export type Session = { access_token: string; refresh_token: string; expires_at: number; email: string; classId: number; number: number; guest?: boolean; teacher?: boolean; userId?: string };

export const loadSession = (): Session | null => {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null'); } catch { return null; }
};
export const saveSession = (s: Session | null) => {
  if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
  else localStorage.removeItem(SESSION_KEY);
};

const headers = { apikey: PUBLISHABLE_KEY, Authorization: `Bearer ${PUBLISHABLE_KEY}`, 'Content-Type': 'application/json' };

// 학생 로그인 함수 호출. action: check (처음인지 확인) | set (비밀번호 정하기)
export async function callJoin(body: { action: 'check' | 'set'; joinCode: string; number: number; password?: string }) {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/join`, { method: 'POST', headers, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? '서버에 연결하지 못했어요. 잠시 뒤 다시 시도하세요.');
  return data as { status: string; classId?: number; email: string };
}

// 이메일과 비밀번호로 로그인 (학생 계정은 가짜 주소)
export async function signIn(email: string, password: string, teacher = false): Promise<Session> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, { method: 'POST', headers, body: JSON.stringify({ email, password }) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) throw new Error('비밀번호가 맞지 않아요.');
  const m = email.match(/^c(\d+)n(\d+)@/);
  return {
    access_token: data.access_token, refresh_token: data.refresh_token,
    expires_at: Math.floor(Date.now() / 1000) + (data.expires_in ?? 3600), email,
    classId: m ? Number(m[1]) : 0, number: m ? Number(m[2]) : 0,
    teacher, userId: data.user?.id,
  };
}

// 로그인은 1시간이면 만료된다. 만료 1분 전부터 새 로그인으로 바꾼다 (실패하면 null)
export async function refreshSession(s: Session): Promise<Session | null> {
  if (!s.refresh_token || s.expires_at - 60 > Date.now() / 1000) return s;
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, { method: 'POST', headers, body: JSON.stringify({ refresh_token: s.refresh_token }) }).catch(() => null);
  const data = res && (await res.json().catch(() => ({})));
  if (!res?.ok || !data?.access_token) return null;
  return { ...s, access_token: data.access_token, refresh_token: data.refresh_token, expires_at: Math.floor(Date.now() / 1000) + (data.expires_in ?? 3600) };
}

// 게스트: 서버 없이 이 브라우저 안에서만 연습한다 (순위·교사 현황에 나오지 않음). 저장하지 않으므로 새로고침하면 로그인 화면으로 돌아온다.
export const GUEST: Session = { access_token: '', refresh_token: '', expires_at: 0, email: 'guest', classId: 0, number: 0, guest: true };

// 데이터 읽기·쓰기 (로그인한 사람의 권한으로, 서버 규칙(RLS)이 막는다)
export async function rest(path: string, token: string, init: { method?: string; body?: unknown; prefer?: string } = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method: init.method ?? 'GET',
    headers: { apikey: PUBLISHABLE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.prefer ? { Prefer: init.prefer } : {}) },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.message ?? '서버 요청이 실패했어요.');
  return data;
}

// 교사 관리 함수(manage) 호출: 학생 삭제
export async function callManage(token: string, body: { action: 'delete_student'; studentId: string } | { action: 'set_nickname'; nickname: string }) {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/manage`, { method: 'POST', headers: { apikey: PUBLISHABLE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? '서버에 연결하지 못했어요.');
  return data as { status: string };
}
