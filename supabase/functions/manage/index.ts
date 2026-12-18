// 관리 함수: 학생 삭제(교사만, 내 학급 학생), 학생이 자기 이름(별명) 정하기(본인만). 부른 사람이 누구인지 서버가 확인한다.
// 배포: Supabase 대시보드 → Edge Functions → 함수 이름 manage → 이 코드 붙여 넣기 → "Verify JWT" 끄기 (확인은 아래에서 직접 한다).
import { createClient } from 'jsr:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: '잘못된 요청이에요.' }, 405);

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: '로그인이 필요해요.' }, 401);

  let body: { action?: string; studentId?: string; nickname?: string };
  try { body = await req.json(); } catch { return json({ error: '잘못된 요청이에요.' }, 400); }

  const secretKey = Deno.env.get('SUPABASE_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 부른 사람 확인
  const { data: u, error: uErr } = await admin.auth.getUser(token);
  if (uErr || !u.user) return json({ error: '로그인이 만료됐어요. 다시 로그인하세요.' }, 401);

  if (body.action === 'set_nickname') {
    const nick = String(body.nickname ?? '').trim();
    if (nick.length < 1 || nick.length > 12) return json({ error: '이름은 1~12글자로 써 주세요.' }, 400);
    const { data: words } = await admin.from('banned_words').select('word');
    const lower = nick.toLowerCase();
    if ((words ?? []).some((w: { word: string }) => w.word && lower.includes(w.word.toLowerCase()))) return json({ error: '쓸 수 없는 말이 들어 있어요. 다른 이름을 써 주세요.' }, 400);
    const { data: me } = await admin.from('students').select('id').eq('id', u.user.id).maybeSingle();
    if (!me) return json({ error: '학생 계정으로 로그인해야 해요.' }, 403);
    const { error: nErr } = await admin.from('students').update({ nickname: nick }).eq('id', u.user.id);
    if (nErr) return json({ error: '저장하지 못했어요. 다시 시도하세요.' }, 500);
    return json({ status: 'ok' });
  }

  if (body.action === 'delete_student') {
    const sid = String(body.studentId ?? '');
    if (!/^[0-9a-f-]{36}$/i.test(sid)) return json({ error: '학생을 다시 선택하세요.' }, 400);

    const { data: st } = await admin.from('students').select('id, class_id').eq('id', sid).maybeSingle();
    if (!st) return json({ error: '이미 없는 학생이에요.' }, 404);
    const { data: cls } = await admin.from('classes').select('teacher_id').eq('id', st.class_id).maybeSingle();
    if (!cls || cls.teacher_id !== u.user.id) return json({ error: '내 학급의 학생만 지울 수 있어요.' }, 403);

    // 계정을 지우면 학생 줄과 기록(days)도 함께 지워진다
    const { error: dErr } = await admin.auth.admin.deleteUser(sid);
    if (dErr) return json({ error: '지우지 못했어요. 다시 시도하세요.' }, 500);
    return json({ status: 'deleted' });
  }

  return json({ error: '알 수 없는 요청이에요.' }, 400);
});
