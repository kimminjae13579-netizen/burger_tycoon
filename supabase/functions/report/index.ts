// 학생 진행 보고 함수: 학생이 10초마다 "지금 접속 중"을 알리고, 날·단계·자산이 바뀌면 함께 보낸다.
// 부른 사람이 학생 계정인지 서버가 확인하고, 그 학생 줄만 고친다. 자산은 학생 기기가 보낸 값이라 추정용이다.
// 배포: Supabase 대시보드 → Edge Functions → 새 함수 이름 report → 이 코드 붙여 넣기 → "Verify JWT" 끄기.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const STAGES = ['math', 'plan', 'play', 'report'];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: '잘못된 요청이에요.' }, 405);

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: '로그인이 필요해요.' }, 401);

  let body: { day?: number; stage?: string; cash?: number; round?: number; best?: number; days?: [number, number][] };
  try { body = await req.json(); } catch { return json({ error: '잘못된 요청이에요.' }, 400); }

  const secretKey = Deno.env.get('SUPABASE_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: u, error: uErr } = await admin.auth.getUser(token);
  if (uErr || !u.user) {
    // 선생님이 계정을 지웠는지, 로그인이 만료됐을 뿐인지 구분한다 (지웠으면 410 → 학생 기기가 기록을 지운다)
    let sub = '';
    try { sub = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub ?? ''; } catch { /* 잘못된 토큰 */ }
    if (/^[0-9a-f-]{36}$/i.test(sub)) {
      const { data: byId, error: idErr } = await admin.auth.admin.getUserById(sub);
      if (!byId?.user && (idErr?.status === 404 || /not.?found/i.test(idErr?.message ?? ''))) return json({ error: '선생님이 계정을 지웠어요.', deleted: true }, 410);
    }
    return json({ error: '로그인이 만료됐어요. 다시 로그인하세요.' }, 401);
  }

  const patch: Record<string, unknown> = { last_seen_at: new Date().toISOString() };
  if (Number.isInteger(body.day) && body.day! >= 1 && body.day! <= 16) patch.day = body.day;
  if (body.stage && STAGES.includes(body.stage)) patch.stage = body.stage;
  if (Number.isInteger(body.cash) && Math.abs(body.cash!) < 1e12) patch.cash = body.cash;

  // 회차: 15일을 마친(16일) 학생이 다시 앞 날짜를 보내면 다음 회차. 학생 기기가 보낸 회차가 더 크면 그 값을 쓴다.
  // (round·best_cash 칸이 아직 없는 데이터베이스면 그 칸만 건너뛴다)
  const { data: old } = await admin.from('students').select('*').eq('id', u.user.id).maybeSingle();
  // 최고 기록: 15일을 마친 회차의 최종 자산 가운데 가장 높은 값. 순위표가 지금 자산과 비교해 큰 쪽을 쓴다.
  if (old && old.best_cash != null) {
    const done = [Number(old.best_cash)];
    if (old.day === 16) done.push(Number(old.cash)); // 다시 시작하기 직전의 최종 자산
    if (patch.day === 16 && typeof patch.cash === 'number') done.push(patch.cash);
    if (Number.isInteger(body.best) && Math.abs(body.best!) < 1e12) done.push(body.best!);
    patch.best_cash = Math.max(...done);
  }
  if (old && old.round != null) {
    const next = old.day === 16 && typeof patch.day === 'number' && patch.day < 16 ? old.round + 1 : old.round;
    const sent = Number.isInteger(body.round) && body.round! >= 1 && body.round! <= 999 ? body.round! : 1;
    patch.round = Math.max(next, sent);
  }

  const { data: row, error: uptErr } = await admin.from('students').update(patch).eq('id', u.user.id).select('class_id').maybeSingle();
  if (uptErr) return json({ error: '저장하지 못했어요.' }, 500);
  if (!row) return json({ error: '선생님이 계정을 지웠어요.', deleted: true }, 410); // 학생 줄이 없음 = 지워진 학생
  // 일별 최고 손익 순위표: 날마다 한 줄, 더 높은 기록이 올 때만 바꾼다
  const sentDays = (Array.isArray(body.days) ? body.days.slice(0, 15) : []).filter((x) =>
    Array.isArray(x) && Number.isInteger(x[0]) && x[0] >= 1 && x[0] <= 15 && Number.isInteger(x[1]) && Math.abs(x[1]) < 1e12);
  if (sentDays.length) {
    const { data: have, error: hErr } = await admin.from('days').select('id, day, profit').eq('student_id', u.user.id).eq('active', true);
    if (!hErr) {
      for (const [day, profit] of sentDays) {
        const cur = have?.find((r) => r.day === day);
        if (!cur) await admin.from('days').insert({ student_id: u.user.id, day, profit });
        else if (cur.profit == null || profit > Number(cur.profit)) await admin.from('days').update({ profit }).eq('id', cur.id);
      }
    }
  }

  // 학급이 닫혀 있으면 open:false를 알려 준다 (접속 표시는 그대로 갱신)
  const { data: cls } = await admin.from('classes').select('open').eq('id', row.class_id).maybeSingle();
  return json({ status: 'ok', open: cls?.open !== false });
});
