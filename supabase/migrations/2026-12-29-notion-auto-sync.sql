-- =====================================================================
-- 노션 「체크리스트」 ↔ Supabase tasks 자동 양방향 동기화
-- 서버 함수: supabase/functions/notion-sync (NOTION_TOKEN 시크릿 필요)
-- - 웹에서 할 일을 추가·수정·삭제하면 바로 함수를 호출 (pg_net)
-- - 5분마다 노션 변경을 가져옴 (pg_cron)
-- - tasks.notion_page_id 로 노션 페이지와 짝지음 → 제목을 어느 쪽에서 바꿔도 같은 할 일
-- 여러 번 실행해도 안전합니다.
-- =====================================================================
create extension if not exists pg_net;
create extension if not exists pg_cron;

alter table tasks add column if not exists notion_page_id  text;
alter table tasks add column if not exists notion_snapshot jsonb;   -- 마지막으로 맞춘 노션 값 (어느 쪽이 바뀌었는지 판단)
create unique index if not exists tasks_notion_page_idx on tasks (notion_page_id) where notion_page_id is not null;

-- 웹에서 지운 할 일 → 노션 페이지를 휴지통으로 보낼 목록
create table if not exists notion_trash (
  page_id    text primary key,
  created_at timestamptz not null default now()
);
-- 동기화 실행 상태 (동시에 두 번 돌지 않게 잠금)
create table if not exists notion_sync_state (
  id           int primary key default 1 check (id = 1),
  locked_until timestamptz,
  rerun        boolean not null default false,
  last_run_at  timestamptz,
  last_result  jsonb,
  last_error   text
);
insert into notion_sync_state (id) values (1) on conflict do nothing;
alter table notion_trash      enable row level security;   -- 정책 없음 = 웹(anon)에서 접근 불가
alter table notion_sync_state enable row level security;

create or replace function notion_sync_begin() returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'not allowed'; end if;
  update notion_sync_state set locked_until = now() + interval '120 seconds', rerun = false
   where id = 1 and (locked_until is null or locked_until < now());
  if found then return true; end if;
  update notion_sync_state set rerun = true where id = 1;   -- 실행 중이면 끝난 뒤 한 번 더
  return false;
end $$;

create or replace function notion_sync_end(result jsonb, err text) returns boolean
language plpgsql security definer set search_path = public as $$
declare again boolean;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'not allowed'; end if;
  select rerun into again from notion_sync_state where id = 1 for update;
  update notion_sync_state
     set locked_until = case when again then now() + interval '120 seconds' end,   -- 다시 돌 거면 잠금 유지
         rerun = false, last_run_at = now(), last_result = result, last_error = err
   where id = 1;
  return coalesce(again, false);
end $$;
revoke execute on function notion_sync_begin() from public, anon, authenticated;
revoke execute on function notion_sync_end(jsonb, text) from public, anon, authenticated;
grant execute on function notion_sync_begin(), notion_sync_end(jsonb, text) to service_role;

-- 웹(anon) 에서 바뀐 경우에만 함수 호출. 동기화 함수 자신(service_role)·SQL Editor 의 변경은 무시
create or replace function notion_sync_kick() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if coalesce(auth.role(), '') in ('anon', 'authenticated') then
    perform net.http_post(
      url := 'https://vfptrtomlnlrfhsduzsu.supabase.co/functions/v1/notion-sync',
      headers := jsonb_build_object('Content-Type', 'application/json',
                                    'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZmcHRydG9tbG5scmZoc2R1enN1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM4NzQ2MzIsImV4cCI6MjEwOTQ1MDYzMn0.mOfA3kkbnkSL6yapkn-GVLWUrB0fvQQn6iChJOZufWA'),
      body := '{"source":"web"}'::jsonb, timeout_milliseconds := 120000);
  end if;
  return null;
end $$;
drop trigger if exists trg_notion_sync_kick on tasks;
create trigger trg_notion_sync_kick after insert or update or delete on tasks
  for each statement execute function notion_sync_kick();

-- 웹에서 지운 할 일만 노션 휴지통으로 (setup-all.sql 재실행 같은 SQL Editor 삭제는 노션을 건드리지 않음)
create or replace function notion_trash_on_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.notion_page_id is not null and coalesce(auth.role(), '') in ('anon', 'authenticated') then
    insert into notion_trash (page_id) values (old.notion_page_id) on conflict do nothing;
  end if;
  return old;
end $$;
drop trigger if exists trg_notion_trash on tasks;
create trigger trg_notion_trash after delete on tasks
  for each row execute function notion_trash_on_delete();

-- 5분마다 노션 변경 가져오기
select cron.unschedule('notion-sync') where exists (select 1 from cron.job where jobname = 'notion-sync');
select cron.schedule('notion-sync', '*/5 * * * *', $cron$
  select net.http_post(
    url := 'https://vfptrtomlnlrfhsduzsu.supabase.co/functions/v1/notion-sync',
    headers := jsonb_build_object('Content-Type', 'application/json',
                                  'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZmcHRydG9tbG5scmZoc2R1enN1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM4NzQ2MzIsImV4cCI6MjEwOTQ1MDYzMn0.mOfA3kkbnkSL6yapkn-GVLWUrB0fvQQn6iChJOZufWA'),
    body := '{"source":"cron"}'::jsonb, timeout_milliseconds := 120000);
$cron$);
