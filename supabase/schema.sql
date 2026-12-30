-- 버거 타이쿤 데이터베이스 (docs/DB구조.md 와 같다). Supabase SQL Editor 에 통째로 붙여 넣고 Run.
-- 학생은 표에 직접 쓰지 못한다. 쓰기는 서버 함수(service_role)만 한다.
-- 이 파일은 여러 번 실행해도 되도록 만들었다 (이미 있으면 건너뜀).

-- ───────── 표 ─────────
create table if not exists public.classes (
  id          bigint generated always as identity primary key,
  teacher_id  uuid not null references auth.users(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 40),
  join_code   text not null unique default lpad((floor(random() * 1000000))::int::text, 6, '0'),
  size        int  not null default 30 check (size between 1 and 90),
  created_at  timestamptz not null default now()
);

create table if not exists public.students (
  id            uuid primary key references auth.users(id) on delete cascade,
  class_id      bigint not null references public.classes(id) on delete cascade,
  number        int    not null check (number between 1 and 999999),
  need_password boolean not null default false,
  shop_name     text,
  nickname      text check (char_length(nickname) between 1 and 12), -- 순위표·교사 화면에 보이는 이름(별명)
  sign_color    text,
  hair          text,
  name_hidden   boolean not null default false,
  day           int    not null default 1 check (day between 1 and 16),
  stage         text   not null default 'math' check (stage in ('math', 'plan', 'play', 'report')),
  cash          bigint not null default 0,      -- 보고서가 끝난 뒤의 확정 자산 (수학 지원금 포함)
  live_profit   bigint not null default 0,      -- 영업 중 서버가 계산한 오늘 손익 (수학 지원금 제외)
  live_min      int    not null default 0 check (live_min between 0 and 600),
  owned         text[] not null default '{}',
  tables        int    not null default 8,
  retries       int    not null default 0,
  last_seen_at  timestamptz,
  unique (class_id, number)
);
create index if not exists students_class_idx on public.students (class_id);

create table if not exists public.days (
  id           bigint generated always as identity primary key,
  student_id   uuid not null references public.students(id) on delete cascade,
  day          int  not null check (day between 1 and 15),
  active       boolean not null default true,   -- 다시하기로 밀려난 지난 시도는 false
  plan         jsonb,
  math_answers jsonb,
  math_result  jsonb,
  math_tries   jsonb,
  math_retry   jsonb,
  actions      jsonb,
  result       jsonb,
  profit       bigint,
  cash_after   bigint,
  created_at   timestamptz not null default now(),
  finished_at  timestamptz
);
-- 한 학생의 같은 날에 active 줄은 하나만
create unique index if not exists days_one_active on public.days (student_id, day) where active;

create table if not exists public.banned_words (
  word text primary key
);

-- ───────── 규칙(RLS): 표마다 켠다 ─────────
alter table public.classes      enable row level security;
alter table public.students     enable row level security;
alter table public.days         enable row level security;
alter table public.banned_words enable row level security;   -- 규칙을 하나도 안 만듦 = API 로는 아무도 못 봄

-- 규칙끼리 서로를 부르면 무한 반복이 되므로, 확인은 보안 함수로 한다
create or replace function public.my_class_id() returns bigint
language sql stable security definer set search_path = public as
$$ select class_id from public.students where id = auth.uid() $$;

create or replace function public.teaches(cid bigint) returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.classes where id = cid and teacher_id = auth.uid()) $$;

create or replace function public.teaches_student(sid uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select exists (
     select 1 from public.students s join public.classes c on c.id = s.class_id
     where s.id = sid and c.teacher_id = auth.uid()) $$;

-- classes: 교사는 내 학급, 학생은 내 학급 한 줄
drop policy if exists classes_read   on public.classes;
drop policy if exists classes_insert on public.classes;
drop policy if exists classes_update on public.classes;
create policy classes_read   on public.classes for select to authenticated
  using (teacher_id = auth.uid() or id = public.my_class_id());
create policy classes_insert on public.classes for insert to authenticated
  with check (teacher_id = auth.uid());
create policy classes_update on public.classes for update to authenticated
  using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());

-- students: 학생은 내 줄, 교사는 내 학급 학생 (교사는 need_password·name_hidden 만 고침)
drop policy if exists students_read   on public.students;
drop policy if exists students_update on public.students;
create policy students_read   on public.students for select to authenticated
  using (id = auth.uid() or public.teaches(class_id));
create policy students_update on public.students for update to authenticated
  using (public.teaches(class_id)) with check (public.teaches(class_id));

-- days: 학생은 내 active 줄, 교사는 내 학급 학생의 모든 줄
drop policy if exists days_read on public.days;
create policy days_read on public.days for select to authenticated
  using ((student_id = auth.uid() and active) or public.teaches_student(student_id));

-- ───────── 권한: 새 표는 바깥에 자동 공개되지 않으므로 필요한 것만 준다 ─────────
revoke all on public.classes, public.students, public.days, public.banned_words from anon, authenticated;
grant select on public.classes, public.students, public.days to authenticated;
grant insert (name, size, teacher_id) on public.classes to authenticated;
grant update (name, size) on public.classes to authenticated;
grant update (need_password, name_hidden, nickname) on public.students to authenticated;

-- ───────── 읽기 전용 함수 ─────────
-- 순위표: 같은 반의 (확정 자산 + 영업 중 손익) 상위 10명. 학생은 자기 반, 교사는 학급 번호를 넘기면 그 반.
create or replace function public.leaderboard(p_class bigint default null)
returns table (rank bigint, shop text, day int, stage text, total bigint)
language sql stable security definer set search_path = public as
$$
  with target as (
    select coalesce(public.my_class_id(),
                    case when p_class is not null and public.teaches(p_class) then p_class end) as cid
  )
  select row_number() over (order by (s.cash + s.live_profit) desc, s.day desc, s.number) as rank,
         case when s.name_hidden or s.nickname is null then '학번 ' || s.number else s.nickname || ' 가게' end as shop,
         s.day, s.stage, (s.cash + s.live_profit) as total
  from public.students s, target t
  where s.class_id = t.cid
  order by total desc, s.day desc, s.number
  limit 10
$$;

-- 접속 표시: 내 last_seen_at 만 고친다 (5초 안에 또 부르면 무시)
create or replace function public.touch_seen() returns void
language sql security definer set search_path = public as
$$ update public.students set last_seen_at = now()
   where id = auth.uid() and (last_seen_at is null or last_seen_at < now() - interval '5 seconds') $$;

revoke all on function public.leaderboard(bigint), public.touch_seen(),
  public.my_class_id(), public.teaches(bigint), public.teaches_student(uuid) from public, anon;
grant execute on function public.leaderboard(bigint), public.touch_seen(),
  public.my_class_id(), public.teaches(bigint), public.teaches_student(uuid) to authenticated;

-- ───────── 서버 함수(join 등)가 표를 쓸 수 있게 서버용 권한을 준다 ─────────
-- 학생·교사 화면(anon, authenticated)에는 위에서 준 권한만 남는다.
grant select, insert, update, delete on public.classes, public.students, public.days, public.banned_words to service_role;
grant usage, select on all sequences in schema public to service_role;

-- ───────── 학급 최대 인원 90명, 학번은 1~999999 아무 숫자 (이미 만든 표에 적용하는 줄) ─────────
alter table public.classes drop constraint if exists classes_size_check;
alter table public.classes add constraint classes_size_check check (size between 1 and 90);
alter table public.students drop constraint if exists students_number_check;
alter table public.students add constraint students_number_check check (number between 1 and 999999);

-- ───────── 학급 열기/닫기 (선생님 화면의 시작·종료 버튼) ─────────
alter table public.classes add column if not exists open boolean not null default true;
grant update (open) on public.classes to authenticated;

-- ───────── 이름(별명) 추가 (이미 만든 표에 적용하는 줄) ─────────
alter table public.students add column if not exists nickname text check (char_length(nickname) between 1 and 12);
grant update (need_password, name_hidden, nickname) on public.students to authenticated;
create or replace function public.leaderboard(p_class bigint default null)
returns table (rank bigint, shop text, day int, stage text, total bigint)
language sql stable security definer set search_path = public as
$$
  with target as (
    select coalesce(public.my_class_id(),
                    case when p_class is not null and public.teaches(p_class) then p_class end) as cid
  )
  select row_number() over (order by (s.cash + s.live_profit) desc, s.day desc, s.number) as rank,
         case when s.name_hidden or s.nickname is null then '학번 ' || s.number else s.nickname || ' 가게' end as shop,
         s.day, s.stage, (s.cash + s.live_profit) as total
  from public.students s, target t
  where s.class_id = t.cid
  order by total desc, s.day desc, s.number
  limit 10
$$;

-- ───────── 일별 최고 손익 순위표 (그 날 영업 순이익 상위 10명, 수학 지원금은 들어 있지 않다) ─────────
create or replace function public.daily_leaderboard(p_day int, p_class bigint default null)
returns table (rank bigint, shop text, profit bigint)
language sql stable security definer set search_path = public as
$$
  with target as (
    select coalesce(public.my_class_id(),
                    case when p_class is not null and public.teaches(p_class) then p_class end) as cid
  )
  select row_number() over (order by d.profit desc, s.number) as rank,
         case when s.name_hidden or s.nickname is null then '학번 ' || s.number else s.nickname || ' 가게' end as shop,
         d.profit
  from public.days d
  join public.students s on s.id = d.student_id, target t
  where s.class_id = t.cid and d.day = p_day and d.active and d.profit is not null
  order by d.profit desc, s.number
  limit 10
$$;
revoke all on function public.daily_leaderboard(int, bigint) from public, anon;
grant execute on function public.daily_leaderboard(int, bigint) to authenticated;

-- ───────── 회차 (15일을 마치고 다시 시작하면 2, 3, …). 교사 화면에 보인다 ─────────
alter table public.students add column if not exists round int not null default 1;

-- ───────── 최고 기록 (15일을 마친 회차의 최종 자산). 순위표는 지금 자산과 비교해 높은 쪽을 쓴다 ─────────
alter table public.students add column if not exists best_cash bigint not null default 0;
update public.students set best_cash = greatest(best_cash, cash) where day = 16; -- 이미 15일을 마친 학생
create or replace function public.leaderboard(p_class bigint default null)
returns table (rank bigint, shop text, day int, stage text, total bigint)
language sql stable security definer set search_path = public as
$$
  with target as (
    select coalesce(public.my_class_id(),
                    case when p_class is not null and public.teaches(p_class) then p_class end) as cid
  )
  select row_number() over (order by greatest(s.cash + s.live_profit, s.best_cash) desc, s.day desc, s.number) as rank,
         case when s.name_hidden or s.nickname is null then '학번 ' || s.number else s.nickname || ' 가게' end as shop,
         s.day, s.stage, greatest(s.cash + s.live_profit, s.best_cash) as total
  from public.students s, target t
  where s.class_id = t.cid
  order by total desc, s.day desc, s.number
  limit 10
$$;

-- ───────── 게임 기록 (비밀번호 초기화 뒤나 다른 기기에서도 이어서 하기). 여러 번 실행해도 된다 ─────────
create table if not exists public.saves (
  student_id uuid primary key references public.students(id) on delete cascade,
  rev        int not null,                 -- 저장할 때마다 커지는 번호. 큰 쪽이 새 기록
  save       jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.saves enable row level security;
drop policy if exists saves_read on public.saves;
create policy saves_read on public.saves for select to authenticated using (student_id = auth.uid());
revoke all on public.saves from anon, authenticated;
grant select on public.saves to authenticated;
grant select, insert, update, delete on public.saves to service_role;

-- 학생이 자기 기록만 저장한다. 서버 기록이 더 새것이면 덮지 않고 false
create or replace function public.put_save(p_rev int, p_save jsonb) returns boolean
language plpgsql security definer set search_path = public as
$$
begin
  if not exists (select 1 from public.students where id = auth.uid()) then return false; end if;
  if octet_length(p_save::text) > 3000000 then raise exception '기록이 너무 커요.'; end if;
  insert into public.saves as s (student_id, rev, save) values (auth.uid(), p_rev, p_save)
  on conflict (student_id) do update set rev = excluded.rev, save = excluded.save, updated_at = now()
    where s.rev <= excluded.rev;
  return found;
end
$$;
revoke all on function public.put_save(int, jsonb) from public, anon;
grant execute on function public.put_save(int, jsonb) to authenticated;
notify pgrst, 'reload schema';
