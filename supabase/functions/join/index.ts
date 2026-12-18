// 학생 로그인 (docs/DB구조.md 1번). 학급 코드 + 번호 + 숫자 비밀번호.
// 배포: Supabase 대시보드 → Edge Functions → 함수 이름 join → 이 코드 붙여 넣기 → "Verify JWT" 끄기.
// 서버 안에서만 service_role 키를 쓴다 (SUPABASE_SERVICE_ROLE_KEY 는 Supabase 가 자동으로 넣어 준다).
import { createClient } from 'jsr:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

// 학생 계정의 가짜 주소: 메일은 가지 않는다 (예약된 도메인 example.com)
const fakeEmail = (classId: number, number: number) => `c${classId}n${number}@example.com`;
const PASSWORD = /^\d{6,}$/; // 숫자 6자리 이상

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: '잘못된 요청이에요.' }, 405);

  let body: { action?: string; joinCode?: string; number?: number; password?: string };
  try { body = await req.json(); } catch { return json({ error: '잘못된 요청이에요.' }, 400); }
  const action = body.action; // 'check' | 'set' | 'login'
  const joinCode = String(body.joinCode ?? '').replace(/\s/g, '');
  const number = Number(body.number);
  const password = String(body.password ?? '');

  if (!/^\d{6}$/.test(joinCode)) return json({ error: '학급 코드는 숫자 6자리예요.' }, 400);
  if (!Number.isInteger(number) || number < 1) return json({ error: '번호를 다시 확인하세요.' }, 400);

  // 새 키 체계(SUPABASE_SECRET_KEY)와 예전 이름(SUPABASE_SERVICE_ROLE_KEY) 둘 다 확인한다
  const secretKey = Deno.env.get('SUPABASE_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: cls, error: clsErr } = await admin.from('classes').select('id, size').eq('join_code', joinCode).maybeSingle();
  if (clsErr) return json({ error: '서버 연결 오류', detail: clsErr.message, keySet: secretKey.length > 0 }, 500);
  if (!cls) return json({ error: '학급 코드가 맞지 않아요.' }, 404);
  if (number > cls.size) return json({ error: `이 학급 번호는 1~${cls.size}번이에요.` }, 400);

  const email = fakeEmail(cls.id, number);
  const { data: st } = await admin.from('students').select('id, need_password').eq('class_id', cls.id).eq('number', number).maybeSingle();

  // 1) 확인: 처음인지, 비밀번호가 있는지 알려 준다
  if (action === 'check') {
    if (!st) return json({ status: 'new', classId: cls.id, email });
    return json({ status: st.need_password ? 'reset' : 'login', classId: cls.id, email });
  }

  // 2) 비밀번호 정하기: 처음 번호이거나, 교사가 초기화한 번호만 가능
  if (action === 'set') {
    if (!PASSWORD.test(password)) return json({ error: '비밀번호는 숫자 6자리 이상이에요.' }, 400);

    if (!st) {
      const { data: created, error: cErr } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (cErr || !created.user) return json({ error: '계정을 만들지 못했어요. 다시 시도하세요.' }, 500);
      const { error: iErr } = await admin.from('students').insert({ id: created.user.id, class_id: cls.id, number });
      if (iErr) {
        await admin.auth.admin.deleteUser(created.user.id); // 줄을 못 만들면 계정도 지운다
        return json({ error: '학생 정보를 저장하지 못했어요. 다시 시도하세요.' }, 500);
      }
      return json({ status: 'created', email });
    }

    if (!st.need_password) return json({ error: '이미 비밀번호가 있어요. 비밀번호를 넣어 들어오세요.' }, 409);

    const { error: pErr } = await admin.auth.admin.updateUserById(st.id, { password });
    if (pErr) return json({ error: '비밀번호를 바꾸지 못했어요. 다시 시도하세요.' }, 500);
    await admin.from('students').update({ need_password: false }).eq('id', st.id);
    return json({ status: 'reset_done', email });
  }

  return json({ error: '알 수 없는 요청이에요.' }, 400);
});
